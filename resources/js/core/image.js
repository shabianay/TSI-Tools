import { canvasToBlob, extOf } from './util.js';

/** Baca orientasi EXIF JPEG (1 = normal). */
export function jpegOrientation(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (v.getUint16(0) !== 0xffd8) return 1;
    let off = 2;
    while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off);
        const len = v.getUint16(off + 2);
        if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) {
            const tiff = off + 10;
            const le = v.getUint16(tiff) === 0x4949;
            const ifd = tiff + v.getUint32(tiff + 4, le);
            const n = v.getUint16(ifd, le);
            for (let i = 0; i < n; i++) {
                const e = ifd + 2 + i * 12;
                if (e + 10 > v.byteLength) break;
                if (v.getUint16(e, le) === 0x0112) return v.getUint16(e + 8, le);
            }
            return 1;
        }
        if ((marker & 0xff00) !== 0xff00) break;
        off += 2 + len;
    }
    return 1;
}

/** Foto iPhone (HEIC/HEIF): dikenali dari ekstensi, tipe, atau tanda 'ftyp' di awal file. */
export async function isHeic(file) {
    if (/\.(heic|heif)$/i.test(file.name || '') || /image\/hei[cf]/i.test(file.type || '')) return true;
    const head = new Uint8Array(await file.slice(4, 12).arrayBuffer());
    const tag = String.fromCharCode(...head);
    return /^ftyp(heic|heix|hevc|hevx|mif1|msf1)$/.test(tag);
}

/**
 * HEIC: pakai dekoder bawaan browser bila ada (Safari), selain itu mesin libheif (±3 MB)
 * yang baru diunduh saat dibutuhkan. Varian "csp" tidak memakai eval.
 */
async function decodeHeic(file) {
    try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
        const { heicTo } = await import('heic-to/csp');
        try {
            return await heicTo({ blob: file, type: 'bitmap', options: { imageOrientation: 'from-image' } });
        } catch (err) {
            const e = new Error('Foto HEIC ini tidak bisa dibaca: ' + (err?.message || err));
            e.name = 'InvalidImage';
            throw e;
        }
    }
}

export async function decodeImage(file) {
    if (await isHeic(file)) return decodeHeic(file);
    try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
        // Beberapa browser butuh <img> untuk format tertentu
        const url = URL.createObjectURL(file);
        try {
            const img = new Image();
            img.src = url;
            await img.decode();
            return await createImageBitmap(img);
        } finally {
            URL.revokeObjectURL(url);
        }
    }
}

export function bitmapToCanvas(bmp, { maxDim = Infinity, background } = {}) {
    const s = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * s));
    c.height = Math.max(1, Math.round(bmp.height * s));
    const ctx = c.getContext('2d');
    if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
}

export function hasAlpha(canvas) {
    const { width, height } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    for (let i = 3; i < data.length; i += 16) if (data[i] < 250) return true;
    return false;
}

/**
 * Siapkan gambar untuk pdf-lib (hanya JPG/PNG). Byte asli dipakai bila memungkinkan
 * agar tidak ada penurunan mutu; selain itu gambar dikodekan ulang.
 */
export async function imageForPdf(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ext = extOf(file.name);
    const bmp = await decodeImage(file);
    const { width, height } = bmp;
    try {
        if ((ext === 'jpg' || ext === 'jpeg' || file.type === 'image/jpeg') && jpegOrientation(bytes) === 1) {
            return { bytes, type: 'jpg', width, height };
        }
        if ((ext === 'png' || file.type === 'image/png') && bytes[25] !== undefined && bytes[28] === 0) {
            // byte 28 = metode interlace; PNG interlaced tidak didukung pdf-lib
            return { bytes, type: 'png', width, height };
        }
        const c = bitmapToCanvas(bmp);
        const alpha = hasAlpha(c);
        const blob = await canvasToBlob(c, alpha ? 'image/png' : 'image/jpeg', 0.92);
        return { bytes: new Uint8Array(await blob.arrayBuffer()), type: alpha ? 'png' : 'jpg', width, height };
    } finally {
        bmp.close?.();
    }
}
