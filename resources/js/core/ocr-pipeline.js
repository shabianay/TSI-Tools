import { createOcr, ocrCanvas, imageFileToCanvas, upscaleForOcr } from './ocr.js';
import { renderPage } from './pdfjs.js';
import { canvasToBlob, nextFrame } from './util.js';

const OCR_DPI = 300;

/**
 * OCR berurutan per halaman (hemat memori, PRD: "proses per halaman").
 *
 * items: [{ kind:'pdf', doc, index } | { kind:'image', file }]
 * Mengembalikan per halaman: { text, paragraphs, words, imgW, imgH, srcIndex?, image? }
 */
export async function ocrPages(items, { langs, preprocess = true, keepImage = false, progress }) {
    const total = items.length;
    let current = 0;
    progress?.(0.01, 'Memuat mesin OCR & data bahasa (sekali unduh, lalu tersimpan di cache)…');
    const worker = await createOcr(langs, (m) => {
        if (m.status === 'recognizing text') {
            progress?.((current + 0.25 + 0.75 * m.progress) / total, `Mengenali teks halaman ${current + 1} dari ${total}… ${Math.round(m.progress * 100)}%`);
        } else if (/loading|initializ/i.test(m.status) && current === 0) {
            progress?.(0.02 + 0.03 * (m.progress || 0), 'Memuat mesin OCR & data bahasa…');
        }
    });

    const out = [];
    try {
        for (let i = 0; i < total; i++) {
            current = i;
            const it = items[i];
            progress?.(i / total, `Menyiapkan halaman ${i + 1} dari ${total}…`);
            let canvas;
            let original = null;
            if (it.kind === 'pdf') {
                const page = await it.doc.getPage(it.index + 1);
                ({ canvas } = await renderPage(page, OCR_DPI / 72, { maxPixels: 12e6 }));
                page.cleanup();
            } else {
                original = await imageFileToCanvas(it.file);
                ({ canvas } = upscaleForOcr(original));
            }
            progress?.((i + 0.1) / total, `Praproses halaman ${i + 1} (lurus, bersih, kontras)…`);
            const res = await ocrCanvas(worker, canvas, { doPreprocess: preprocess });

            const pageOut = {
                text: res.text,
                paragraphs: res.paragraphs,
                words: res.words,
                imgW: res.width,
                imgH: res.height,
                angle: res.angle,
                confidence: res.confidence,
            };
            if (it.kind === 'pdf') pageOut.srcIndex = it.index;
            if (keepImage && original) {
                const blob = await canvasToBlob(original, 'image/jpeg', 0.88);
                pageOut.image = { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpg' };
            }
            out.push(pageOut);
            if (canvas !== original) canvas.width = canvas.height = 0;
            if (original) original.width = original.height = 0;
            await nextFrame();
        }
    } finally {
        await worker.terminate();
    }
    return out;
}
