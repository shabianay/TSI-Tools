import { el, baseName, formatBytes } from './util.js';
import { decodeImage, bitmapToCanvas, hasAlpha } from './image.js';
import { encodeCanvas } from './encode.js';
import { UserError } from './errors.js';

const NAMES = { jpg: 'JPG', png: 'PNG', webp: 'WebP' };

/** Ubah satu gambar ke format lain. Transparansi → latar `background` bila hasilnya JPG. */
export async function convertImage(file, { format = 'jpg', quality = 0.9, background = '#ffffff' }, progress) {
    progress?.(0.1, 'Membaca gambar…');
    const bmp = await decodeImage(file);
    const notes = [];
    let canvas;
    try {
        canvas = bitmapToCanvas(bmp);
    } finally {
        bmp.close?.();
    }
    if (format === 'jpg' && hasAlpha(canvas)) {
        const flat = document.createElement('canvas');
        flat.width = canvas.width;
        flat.height = canvas.height;
        const ctx = flat.getContext('2d');
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, flat.width, flat.height);
        ctx.drawImage(canvas, 0, 0);
        canvas.width = 0;
        canvas = flat;
        notes.push('Bagian transparan diberi latar karena JPG tidak mendukung transparansi.');
    }
    progress?.(0.5, `Menyimpan sebagai ${NAMES[format]}…`);
    let { blob } = await encodeCanvas(canvas, format, { quality });
    if (format === 'webp' && blob.type !== 'image/webp') {
        throw new UserError('Browser ini belum bisa membuat WebP.', { hint: 'Pilih JPG atau PNG, atau pakai Chrome/Edge/Firefox terbaru.' });
    }
    const dims = `${canvas.width}×${canvas.height} px`;
    canvas.width = 0;
    notes.push(`${dims}. Data EXIF (mis. lokasi foto) tidak ikut disimpan.`);
    const url = URL.createObjectURL(blob);
    return {
        blob,
        name: `${baseName(file.name)}.${format}`,
        sizeBefore: file.size,
        note: el('p text-sm text-muted', notes.join(' ')),
        preview: el('img max-h-48 rounded border border-line', { src: url, alt: `Pratinjau ${NAMES[format]}` }),
        dispose: () => URL.revokeObjectURL(url),
        logMessage: `→ ${NAMES[format]} (${formatBytes(blob.size)})`,
    };
}
