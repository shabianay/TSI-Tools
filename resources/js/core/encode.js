import { canvasToBlob } from './util.js';

export const MIME_OF = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/**
 * Simpan kanvas; bila maxBytes diisi, cari kualitas tertinggi yang masih di bawah batas
 * (pencarian biner, kualitas minimum 0,4 agar wajah/tulisan tetap jelas).
 * Mengembalikan { blob, quality, reached }.
 */
export async function encodeCanvas(canvas, fmt, { quality = 0.92, maxBytes = null } = {}) {
    const mime = MIME_OF[fmt] || 'image/jpeg';
    const first = await canvasToBlob(canvas, mime, quality);
    if (!maxBytes || first.size <= maxBytes || fmt === 'png') {
        return { blob: first, quality, reached: !maxBytes || first.size <= maxBytes };
    }
    let lo = 0.4;
    let hi = quality;
    let best = null;
    const low = await canvasToBlob(canvas, mime, lo);
    if (low.size > maxBytes) return { blob: low, quality: lo, reached: false };
    best = { blob: low, quality: lo };
    for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        const b = await canvasToBlob(canvas, mime, mid);
        if (b.size <= maxBytes) {
            best = { blob: b, quality: mid };
            lo = mid;
        } else hi = mid;
    }
    return { ...best, reached: true };
}

/** Tandai JPEG dengan resolusi cetak (header JFIF) agar ukuran fisiknya terbaca benar, mis. 300 dpi. */
export async function withJpegDpi(blob, dpi = 300) {
    const b = new Uint8Array(await blob.arrayBuffer());
    const jfif = b[2] === 0xff && b[3] === 0xe0 && String.fromCharCode(b[6], b[7], b[8], b[9]) === 'JFIF';
    if (!jfif) return blob;
    b[13] = 1; // satuan: titik per inci
    b[14] = dpi >> 8;
    b[15] = dpi & 255;
    b[16] = dpi >> 8;
    b[17] = dpi & 255;
    return new Blob([b], { type: 'image/jpeg' });
}
