/*
 * Praproses gambar untuk OCR (PRD): menaikkan kontras, membersihkan noise,
 * dan meluruskan halaman miring. Berjalan di Web Worker.
 */
import { serveRpc, withTransfer } from '../core/rpc.js';

function toGray(rgba, n) {
    const g = new Uint8ClampedArray(n);
    for (let i = 0, j = 0; j < n; i += 4, j++) {
        // piksel transparan dianggap putih
        const a = rgba[i + 3] / 255;
        const l = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
        g[j] = l * a + 255 * (1 - a);
    }
    return g;
}

/** Regangkan histogram: persentil 1% → 0, 99% → 255. */
function stretchContrast(g) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < g.length; i++) hist[g[i]]++;
    const lowN = g.length * 0.01;
    const highN = g.length * 0.99;
    let acc = 0;
    let lo = 0;
    let hi = 255;
    for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc <= lowN) lo = v;
        if (acc <= highN) hi = v;
    }
    if (hi - lo < 30) return; // gambar hampir polos; jangan dipaksa
    const scale = 255 / (hi - lo);
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = (v - lo) * scale;
    for (let i = 0; i < g.length; i++) g[i] = lut[g[i]];
}

/** Filter median 3x3 untuk menghapus noise bintik (salt & pepper). */
function median3(g, w, h) {
    const out = new Uint8ClampedArray(g.length);
    const a = new Uint8Array(9);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
                out[y * w + x] = g[y * w + x];
                continue;
            }
            let k = 0;
            for (let dy = -1; dy <= 1; dy++) {
                const row = (y + dy) * w + x;
                a[k++] = g[row - 1];
                a[k++] = g[row];
                a[k++] = g[row + 1];
            }
            // insertion sort 9 elemen
            for (let i = 1; i < 9; i++) {
                const v = a[i];
                let j = i - 1;
                while (j >= 0 && a[j] > v) {
                    a[j + 1] = a[j];
                    j--;
                }
                a[j + 1] = v;
            }
            out[y * w + x] = a[4];
        }
    }
    return out;
}

function otsu(g) {
    const hist = new Float64Array(256);
    for (let i = 0; i < g.length; i++) hist[g[i]]++;
    const total = g.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, th = 128;
    for (let t = 0; t < 256; t++) {
        wB += hist[t];
        if (!wB) continue;
        const wF = total - wB;
        if (!wF) break;
        sumB += t * hist[t];
        const mB = sumB / wB;
        const mF = (sum - sumB) / wF;
        const between = wB * wF * (mB - mF) ** 2;
        if (between > best) [best, th] = [between, t];
    }
    return th;
}

/**
 * Perkirakan sudut kemiringan (derajat) dengan profil proyeksi horizontal:
 * sudut yang membuat baris teks paling "tajam" (variansi terbesar) dipilih.
 */
function estimateSkew(g, w, h) {
    const f = Math.max(1, Math.ceil(Math.max(w, h) / 1200));
    const sw = Math.floor(w / f);
    const sh = Math.floor(h / f);
    const small = new Uint8ClampedArray(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) small[y * sw + x] = g[y * f * w + x * f];
    const th = otsu(small);
    const xs = [];
    const ys = [];
    for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
            if (small[y * sw + x] < th) {
                xs.push(x);
                ys.push(y);
            }
        }
    }
    const n = xs.length;
    if (n < 500 || n > sw * sh * 0.5) return 0; // terlalu sedikit teks atau gambar foto penuh
    const step = Math.max(1, Math.floor(n / 150000));
    const diag = Math.ceil(Math.hypot(sw, sh)) + 2;
    const bins = new Float64Array(diag * 2);

    const score = (deg) => {
        const t = (deg * Math.PI) / 180;
        const s = Math.sin(t);
        const c = Math.cos(t);
        bins.fill(0);
        for (let i = 0; i < n; i += step) {
            const r = Math.round(xs[i] * s + ys[i] * c) + diag;
            bins[r]++;
        }
        let acc = 0;
        for (let i = 0; i < bins.length; i++) acc += bins[i] * bins[i];
        return acc;
    };

    let bestDeg = 0;
    let best = -1;
    for (let d = -8; d <= 8; d += 0.5) {
        const s = score(d);
        if (s > best) [best, bestDeg] = [s, d];
    }
    const center = bestDeg;
    for (let d = center - 0.5; d <= center + 0.5; d += 0.1) {
        const s = score(d);
        if (s > best) [best, bestDeg] = [s, d];
    }
    return Math.abs(bestDeg) < 0.15 ? 0 : Math.round(bestDeg * 100) / 100;
}

serveRpc({
    async preprocess({ buffer, width, height, deskew = true, denoise = true, contrast = true }) {
        const n = width * height;
        let g = toGray(new Uint8ClampedArray(buffer), n);
        if (contrast) stretchContrast(g);
        if (denoise) g = median3(g, width, height);
        const angle = deskew ? estimateSkew(g, width, height) : 0;

        const rgba = new Uint8ClampedArray(n * 4);
        for (let i = 0, j = 0; j < n; i += 4, j++) {
            rgba[i] = rgba[i + 1] = rgba[i + 2] = g[j];
            rgba[i + 3] = 255;
        }
        let img = new ImageData(rgba, width, height);
        let applied = 0;

        if (angle && typeof OffscreenCanvas !== 'undefined') {
            const src = new OffscreenCanvas(width, height);
            src.getContext('2d').putImageData(img, 0, 0);
            const dst = new OffscreenCanvas(width, height);
            const ctx = dst.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, width, height);
            ctx.translate(width / 2, height / 2);
            ctx.rotate((angle * Math.PI) / 180);
            ctx.translate(-width / 2, -height / 2);
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(src, 0, 0);
            img = ctx.getImageData(0, 0, width, height);
            applied = angle;
        }
        return withTransfer({ buffer: img.data.buffer, width, height, angle: applied }, [img.data.buffer]);
    },
});
