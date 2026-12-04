import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { UserError } from './errors.js';

/**
 * PDF.js (±450 KB) baru diunduh saat PDF pertama dibuka, bukan saat halaman alat dimuat,
 * sehingga halaman langsung bisa dipakai di HP/koneksi lambat.
 */
let libPromise;
export function loadPdfjs() {
    libPromise ??= import('pdfjs-dist').then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = workerUrl;
        return lib;
    }).catch((err) => {
        libPromise = null; // izinkan coba lagi bila unduhan gagal
        throw err;
    });
    return libPromise;
}

/** Mulai mengunduh PDF.js di latar belakang (mis. saat pengguna memilih file). */
export function preloadPdfjs() {
    loadPdfjs().catch(() => {});
}

/**
 * Buka PDF dengan PDF.js. Data disalin karena PDF.js memindahkan buffer ke worker-nya.
 */
export async function openPdf(bytes, { password } = {}) {
    const pdfjsLib = await loadPdfjs();
    const task = pdfjsLib.getDocument({
        data: bytes.slice(),
        password,
        isEvalSupported: false,
        disableFontFace: false,
        useSystemFonts: true,
    });
    try {
        const doc = await task.promise;
        // pdf.js v6: dokumen dibebaskan lewat loading task
        if (typeof doc.destroy !== 'function') doc.destroy = () => task.destroy();
        return doc;
    } catch (err) {
        task.destroy?.();
        if (err?.name === 'PasswordException') {
            throw new UserError('PDF ini dilindungi password.', {
                hint: 'Buka kunci PDF terlebih dahulu (mis. dengan pembaca PDF yang Anda punya), lalu coba lagi.',
            });
        }
        if (err?.name === 'InvalidPDFException' || err?.name === 'FormatError') {
            throw new UserError('PDF rusak atau bukan file PDF yang valid.', {
                hint: 'Coba buka file di pembaca PDF lain untuk memastikan file tidak rusak.',
            });
        }
        throw err;
    }
}

/** Render satu halaman ke canvas. scale 1 = 72 dpi. */
export async function renderPage(page, scale, { canvas, background = '#ffffff', maxPixels = 40e6 } = {}) {
    let viewport = page.getViewport({ scale });
    // Batasi ukuran canvas agar tidak kehabisan memori
    const px = viewport.width * viewport.height;
    if (px > maxPixels) {
        viewport = page.getViewport({ scale: scale * Math.sqrt(maxPixels / px) });
    }
    const c = canvas || document.createElement('canvas');
    c.width = Math.max(1, Math.floor(viewport.width));
    c.height = Math.max(1, Math.floor(viewport.height));
    const ctx = c.getContext('2d', { willReadFrequently: false });
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, canvas: c, viewport, background }).promise;
    return { canvas: c, viewport };
}

/** Thumbnail kecil (lebar ~width px) untuk pemilihan halaman. */
export async function renderThumb(page, width = 140) {
    const vp = page.getViewport({ scale: 1 });
    const { canvas } = await renderPage(page, (width * (window.devicePixelRatio || 1)) / vp.width);
    canvas.style.width = `${width}px`;
    return canvas;
}

/** Apakah PDF punya lapisan teks? Mengambil sampel beberapa halaman. */
export async function hasTextLayer(doc, sample = 3) {
    const n = Math.min(doc.numPages, sample);
    let chars = 0;
    for (let i = 1; i <= n; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        chars += tc.items.reduce((s, it) => s + (it.str ? it.str.trim().length : 0), 0);
        page.cleanup();
    }
    return chars / n > 20;
}
