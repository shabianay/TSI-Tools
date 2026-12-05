/**
 * Pisahkan orang dari latar foto (MODNet, portrait matting, Apache-2.0) lewat onnxruntime-web.
 * Semua berjalan di browser; model (±6,6 MB) dan mesin WebAssembly (±4 MB terkompresi)
 * diunduh sekali dari server sendiri saat pertama dipakai, lalu disimpan cache browser.
 */
import { UserError } from './errors.js';

const MODEL_URL = '/vendor/modnet/modnet.bin';
const ORT_DIR = '/vendor/ort/'; // ort-wasm-simd-threaded.mjs + .wasm
const REF = 512; // sisi pendek input model

let sessionPromise = null;

async function loadSession(progress) {
    const ort = await import('ort-wasm-extern');
    ort.env.wasm.wasmPaths = ORT_DIR;
    ort.env.wasm.numThreads = 1; // tanpa cross-origin isolation, thread tidak tersedia
    ort.env.wasm.proxy = false;

    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`Model gagal dimuat (${res.status})`);
    const total = Number(res.headers.get('content-length')) || 6632188;
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        progress?.(Math.min(1, got / total));
    }
    const model = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) {
        model.set(c, o);
        o += c.length;
    }
    const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    return { ort, session };
}

/** Muat model sekali; kegagalan tidak disimpan agar bisa dicoba lagi. */
export function segmenter(progress) {
    sessionPromise ??= loadSession(progress).catch((err) => {
        sessionPromise = null;
        if (/fetch|network|Failed to load|404|gagal dimuat/i.test(String(err?.message))) {
            throw new UserError('Model AI pemisah latar gagal diunduh.', { hint: 'Periksa koneksi internet lalu coba lagi. Model hanya diunduh sekali (±10 MB).' });
        }
        throw err;
    });
    return sessionPromise;
}

function modelSize(w, h) {
    // Sisi pendek 512, kedua sisi kelipatan 32 (syarat arsitektur MODNet)
    const s = REF / Math.min(w, h);
    const r32 = (v) => Math.max(32, Math.round((v * s) / 32) * 32);
    return [r32(w), r32(h)];
}

/**
 * Hitung matte (0–255) seukuran sumber. source: ImageBitmap atau canvas.
 * Mengembalikan canvas berisi alpha orang (putih = orang).
 */
export async function personMatte(source, { onLoad } = {}) {
    const { ort, session } = await segmenter(onLoad);
    const W = source.width;
    const H = source.height;
    const [mw, mh] = modelSize(W, H);

    const c = document.createElement('canvas');
    c.width = mw;
    c.height = mh;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, mw, mh);
    const px = ctx.getImageData(0, 0, mw, mh).data;
    const n = mw * mh;
    const input = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
        input[i] = px[i * 4] / 127.5 - 1;
        input[n + i] = px[i * 4 + 1] / 127.5 - 1;
        input[2 * n + i] = px[i * 4 + 2] / 127.5 - 1;
    }
    const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, mh, mw]) };
    const out = await session.run(feeds);
    const matte = out[session.outputNames[0]].data;

    // Pertegas sedikit: sisa latar tipis dibuang, inti orang dibuat penuh
    const a8 = new Float32Array(n);
    for (let i = 0; i < n; i++) a8[i] = Math.min(1, Math.max(0, (matte[i] - 0.08) / 0.84));
    dropSmallIslands(a8, mw, mh);

    // Matte → kanvas kecil (alpha), lalu diperbesar halus ke ukuran sumber
    const img = ctx.createImageData(mw, mh);
    for (let i = 0; i < n; i++) img.data[i * 4 + 3] = Math.round(a8[i] * 255);
    ctx.putImageData(img, 0, 0);
    const full = document.createElement('canvas');
    full.width = W;
    full.height = H;
    const fctx = full.getContext('2d');
    fctx.imageSmoothingQuality = 'high';
    fctx.drawImage(c, 0, 0, W, H);
    c.width = 0;
    return full;
}

/**
 * Bagian matte yang terpisah dari tubuh utama dan kecil (benda/bayangan di latar) dihapus.
 * Bagian dengan luas ≥ 15% bagian terbesar dipertahankan (mis. tangan yang terpisah oleh lengan baju).
 */
function dropSmallIslands(a, w, h) {
    const label = new Int32Array(w * h);
    const sizes = [0];
    const stack = new Int32Array(w * h);
    for (let start = 0; start < w * h; start++) {
        if (a[start] < 0.5 || label[start]) continue;
        const id = sizes.length;
        let top = 0;
        let size = 0;
        stack[top++] = start;
        label[start] = id;
        while (top) {
            const i = stack[--top];
            size++;
            const x = i % w;
            const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
            for (const j of nb) {
                if (j >= 0 && j < w * h && !label[j] && a[j] >= 0.5) {
                    label[j] = id;
                    stack[top++] = j;
                }
            }
        }
        sizes.push(size);
    }
    const biggest = Math.max(...sizes);
    if (!biggest) return;
    // Piksel setengah transparan ikut bagian inti terdekat: cukup hapus inti pulau kecil beserta sekitarnya
    const small = sizes.map((s) => s > 0 && s < biggest * 0.15);
    for (let i = 0; i < w * h; i++) if (small[label[i]]) a[i] = 0;
    for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < w * h; i++) {
            if (a[i] <= 0 || a[i] >= 0.5) continue;
            // sisa halo pulau yang dihapus: piksel samar tanpa tetangga kuat
            const x = i % w;
            const strong = (x > 0 && a[i - 1] >= 0.5) || (x < w - 1 && a[i + 1] >= 0.5) || (i >= w && a[i - w] >= 0.5) || (i + w < w * h && a[i + w] >= 0.5);
            if (!strong && !((x > 0 && a[i - 1] > 0) && (x < w - 1 && a[i + 1] > 0))) a[i] = 0;
        }
    }
}

/**
 * Warna latar lama di sekitar setiap titik: rata-rata piksel latar (alpha rendah) dalam kisi kasar,
 * lalu disebar ke sel yang tertutup orang. Dipakai untuk membersihkan tepi dari warna latar lama.
 */
function localBackground(src, alpha, W, H) {
    const cell = Math.max(4, Math.round(Math.max(W, H) / 96));
    const gw = Math.ceil(W / cell);
    const gh = Math.ceil(H / cell);
    const n = gw * gh;
    let R = new Float32Array(n);
    let G = new Float32Array(n);
    let B = new Float32Array(n);
    let K = new Float32Array(n);
    for (let y = 0; y < H; y += 2) {
        for (let x = 0; x < W; x += 2) {
            const i = (y * W + x) * 4;
            const wgt = (1 - alpha[i + 3] / 255) ** 4;
            if (wgt < 0.05) continue;
            const c = Math.floor(y / cell) * gw + Math.floor(x / cell);
            R[c] += src[i] * wgt;
            G[c] += src[i + 1] * wgt;
            B[c] += src[i + 2] * wgt;
            K[c] += wgt;
        }
    }
    // Sebarkan (blur 3×3 berulang) agar sel di balik rambut/bahu mendapat warna latar tetangganya
    for (let pass = 0; pass < 6; pass++) {
        const r2 = new Float32Array(n);
        const g2 = new Float32Array(n);
        const b2 = new Float32Array(n);
        const k2 = new Float32Array(n);
        for (let gy = 0; gy < gh; gy++) {
            for (let gx = 0; gx < gw; gx++) {
                const c = gy * gw + gx;
                for (let dy = -1; dy <= 1; dy++) {
                    const yy = gy + dy;
                    if (yy < 0 || yy >= gh) continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        const xx = gx + dx;
                        if (xx < 0 || xx >= gw) continue;
                        const o = yy * gw + xx;
                        const f = dx === 0 && dy === 0 ? 4 : 1;
                        r2[c] += R[o] * f;
                        g2[c] += G[o] * f;
                        b2[c] += B[o] * f;
                        k2[c] += K[o] * f;
                    }
                }
            }
        }
        // sel yang sudah punya cukup data latar sendiri tidak dikaburkan berlebihan
        for (let c = 0; c < n; c++) {
            if (K[c] > 4) continue;
            R[c] = r2[c];
            G[c] = g2[c];
            B[c] = b2[c];
            K[c] = k2[c];
        }
    }
    return (x, y) => {
        const c = Math.min(gh - 1, Math.floor(y / cell)) * gw + Math.min(gw - 1, Math.floor(x / cell));
        const k = K[c];
        return k > 1e-6 ? [R[c] / k, G[c] / k, B[c] / k] : null;
    };
}

/**
 * Ganti latar: color '#rrggbb' atau null (transparan). Mengembalikan canvas baru seukuran sumber.
 * Tepi (rambut) dibersihkan dari warna latar lama agar tidak berbayang (mis. merah di atas biru).
 */
export async function replaceBackground(source, color, opts = {}) {
    const W = source.width;
    const H = source.height;
    const matteCanvas = await personMatte(source, opts);
    const alpha = matteCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    matteCanvas.width = 0;

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const im = ctx.getImageData(0, 0, W, H);
    const d = im.data;
    const bgAt = localBackground(d, alpha, W, H);
    const bg = color ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : null;

    for (let i = 0; i < d.length; i += 4) {
        const a = alpha[i + 3] / 255;
        if (a >= 0.999) continue;
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];
        const old = a > 0.02 ? bgAt((i >> 2) % W, Math.floor((i >> 2) / W)) : null;
        if (old) {
            // Piksel tepi = a·orang + (1−a)·latar lama → ambil kembali warna orang (dibatasi agar tidak meledak)
            const inv = 1 / Math.max(a, 0.25);
            r = Math.min(255, Math.max(0, (r - (1 - a) * old[0]) * inv));
            g = Math.min(255, Math.max(0, (g - (1 - a) * old[1]) * inv));
            b = Math.min(255, Math.max(0, (b - (1 - a) * old[2]) * inv));
        }
        if (bg) {
            d[i] = Math.round(r * a + bg[0] * (1 - a));
            d[i + 1] = Math.round(g * a + bg[1] * (1 - a));
            d[i + 2] = Math.round(b * a + bg[2] * (1 - a));
            d[i + 3] = 255;
        } else {
            d[i] = r;
            d[i + 1] = g;
            d[i + 2] = b;
            d[i + 3] = Math.round(a * 255);
        }
    }
    ctx.putImageData(im, 0, 0);
    return out;
}

/** Warna latar pas foto yang umum diminta. */
export const BG_COLORS = {
    merah: { label: 'Merah', hex: '#d71920' },
    biru: { label: 'Biru', hex: '#1f5fbf' },
    putih: { label: 'Putih', hex: '#ffffff' },
};
