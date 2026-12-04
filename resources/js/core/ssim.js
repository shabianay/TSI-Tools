import { openPdf, renderPage } from './pdfjs.js';

/**
 * Uji mutu kompresi dengan SSIM (Structural Similarity) pada luminans.
 * Halaman asli dan hasil dirender pada resolusi yang sama lalu dibandingkan
 * dengan jendela 8x8. Mengembalikan rata-rata & nilai terendah per halaman.
 */
export async function pdfSsim(originalBytes, compressedBytes, { maxPages = 3, dpi = 100 } = {}) {
    const [a, b] = await Promise.all([openPdf(originalBytes), openPdf(compressedBytes)]);
    const n = Math.min(a.numPages, b.numPages);
    // Ambil sampel halaman tersebar: awal, tengah, akhir
    const picks = [...new Set([1, Math.ceil(n / 2), n].slice(0, maxPages))].filter((p) => p >= 1 && p <= n);
    const scores = [];
    for (const p of picks) {
        const [pa, pb] = await Promise.all([a.getPage(p), b.getPage(p)]);
        const scale = dpi / 72;
        const ra = await renderPage(pa, scale, { maxPixels: 4e6 });
        const rb = await renderPage(pb, scale, { maxPixels: 4e6 });
        const w = Math.min(ra.canvas.width, rb.canvas.width);
        const h = Math.min(ra.canvas.height, rb.canvas.height);
        const la = luminance(ra.canvas.getContext('2d').getImageData(0, 0, w, h).data);
        const lb = luminance(rb.canvas.getContext('2d').getImageData(0, 0, w, h).data);
        scores.push(ssim(la, lb, w, h));
        pa.cleanup();
        pb.cleanup();
    }
    await a.destroy();
    await b.destroy();
    const mean = scores.reduce((s, v) => s + v, 0) / (scores.length || 1);
    return { mean, min: Math.min(...scores), pages: picks, scores };
}

function luminance(rgba) {
    const out = new Float32Array(rgba.length / 4);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
        out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    }
    return out;
}

/** SSIM rata-rata dengan jendela 8x8 non-overlap (Wang dkk., 2004). */
export function ssim(x, y, w, h, win = 8) {
    const C1 = (0.01 * 255) ** 2;
    const C2 = (0.03 * 255) ** 2;
    let total = 0;
    let count = 0;
    for (let by = 0; by + win <= h; by += win) {
        for (let bx = 0; bx + win <= w; bx += win) {
            let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
            for (let j = 0; j < win; j++) {
                let idx = (by + j) * w + bx;
                for (let i = 0; i < win; i++, idx++) {
                    const a = x[idx];
                    const b = y[idx];
                    sx += a;
                    sy += b;
                    sxx += a * a;
                    syy += b * b;
                    sxy += a * b;
                }
            }
            const N = win * win;
            const mx = sx / N;
            const my = sy / N;
            const vx = sxx / N - mx * mx;
            const vy = syy / N - my * my;
            const cxy = sxy / N - mx * my;
            total += ((2 * mx * my + C1) * (2 * cxy + C2)) / ((mx * mx + my * my + C1) * (vx + vy + C2));
            count++;
        }
    }
    return count ? total / count : 1;
}
