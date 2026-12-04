import { createRpc } from './rpc.js';
import { assetUrl } from './assets.js';

let pre = null;
function preRpc() {
    if (!pre) pre = createRpc(() => new Worker(new URL('../workers/preprocess.worker.js', import.meta.url), { type: 'module' }));
    return pre;
}

export const OCR_LANGS = [
    ['ind', 'Indonesia'],
    ['eng', 'Inggris'],
];

/**
 * Buat worker Tesseract. Semua berkas (worker, core WASM, data bahasa) disajikan
 * dari server sendiri; isi file tidak pernah dikirim ke mana pun.
 */
export async function createOcr(langs, onStatus) {
    const list = (langs && langs.length ? langs : ['ind', 'eng']).join('+');
    // tesseract.js baru diunduh saat OCR benar-benar dijalankan
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker(list, 1, {
        workerPath: assetUrl('vendor/tesseract/worker.min.js'),
        corePath: assetUrl('vendor/tesseract/core'),
        langPath: assetUrl('vendor/tesseract/lang'),
        gzip: true,
        workerBlobURL: false,
        logger: (m) => onStatus?.(m),
    });
    await worker.setParameters({
        user_defined_dpi: '300',
        preserve_interword_spaces: '1',
    });
    return worker;
}

/** Muat File gambar ke canvas (orientasi EXIF diterapkan oleh browser). */
export async function imageFileToCanvas(file, { maxPixels = 24e6 } = {}) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    let { width, height } = bmp;
    const s = Math.min(1, Math.sqrt(maxPixels / (width * height)));
    width = Math.round(width * s);
    height = Math.round(height * s);
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bmp, 0, 0, width, height);
    bmp.close?.();
    return c;
}

/** Perbesar gambar kecil agar huruf cukup tinggi untuk OCR (~300 dpi). */
export function upscaleForOcr(canvas, minLong = 2200, maxPixels = 16e6) {
    const long = Math.max(canvas.width, canvas.height);
    if (long >= minLong) return { canvas, scale: 1 };
    let s = Math.min(3, minLong / long);
    s = Math.min(s, Math.sqrt(maxPixels / (canvas.width * canvas.height)));
    if (s <= 1.05) return { canvas, scale: 1 };
    const c = document.createElement('canvas');
    c.width = Math.round(canvas.width * s);
    c.height = Math.round(canvas.height * s);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, c.width, c.height);
    return { canvas: c, scale: s };
}

/** Praproses di worker: kontras, noise, kemiringan. */
export async function preprocess(canvas, opts = {}) {
    const { width, height } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height);
    const res = await preRpc().call(
        'preprocess',
        { buffer: data.data.buffer, width, height, ...opts },
        { transfer: [data.data.buffer] },
    );
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    out.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(res.buffer), width, height), 0, 0);
    return { canvas: out, angle: res.angle };
}

/**
 * OCR satu canvas. Mengembalikan teks, paragraf (untuk DOCX) dan kata beserta
 * posisinya pada canvas ASLI (sebelum diluruskan) untuk lapisan teks PDF.
 */
export async function ocrCanvas(worker, canvas, { doPreprocess = true } = {}) {
    let work = canvas;
    let angle = 0;
    if (doPreprocess) {
        const p = await preprocess(canvas);
        work = p.canvas;
        angle = p.angle;
    }
    const { data } = await worker.recognize(work, {}, { text: true, blocks: true });

    const W = canvas.width;
    const H = canvas.height;
    const t = (-angle * Math.PI) / 180;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const back = (x, y) => {
        const dx = x - W / 2;
        const dy = y - H / 2;
        return [dx * cos - dy * sin + W / 2, dx * sin + dy * cos + H / 2];
    };

    const words = [];
    const paragraphs = [];
    for (const block of data.blocks || []) {
        for (const para of block.paragraphs || []) {
            const lines = (para.lines || []).map((l) => l.text.replace(/\s+$/, ''));
            let text = '';
            for (const ln of lines) {
                const s = ln.trim();
                if (!s) continue;
                if (!text) text = s;
                else if (/[a-z]-$/i.test(text) && /^[a-z]/.test(s)) text = text.slice(0, -1) + s;
                else text += ' ' + s;
            }
            const heights = (para.lines || []).map((l) => l.bbox.y1 - l.bbox.y0);
            if (text) {
                paragraphs.push({
                    text,
                    lineHeight: heights.length ? heights.reduce((a, b) => a + b, 0) / heights.length : 0,
                    x0: para.bbox.x0,
                    lines: lines.length,
                    confidence: para.confidence,
                });
            }
            for (const line of para.lines || []) {
                for (const w of line.words || []) {
                    const txt = (w.text || '').trim();
                    if (!txt) continue;
                    const [x, y] = back(w.bbox.x0, w.bbox.y1);
                    words.push({ t: txt, x, y, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0, a: angle });
                }
            }
        }
    }
    return { text: data.text || '', paragraphs, words, angle, confidence: data.confidence, width: W, height: H };
}

/** Tandai paragraf yang kemungkinan judul (tinggi baris jauh di atas median). */
export function markHeadings(paragraphs) {
    const hs = paragraphs.map((p) => p.lineHeight).filter(Boolean).sort((a, b) => a - b);
    const med = hs.length ? hs[Math.floor(hs.length / 2)] : 0;
    return paragraphs.map((p) => ({
        ...p,
        kind: med && p.lineHeight > med * 1.5 && p.lines <= 2 && p.text.length < 120 ? 'h2' : 'p',
    }));
}
