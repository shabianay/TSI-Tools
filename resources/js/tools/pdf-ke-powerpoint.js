import { mountTool } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, canvasToBlob, MIME } from '../core/util.js';
import { openPdf, renderPage } from '../core/pdfjs.js';
import { pageFragments, toLines } from '../core/pdf-text.js';

export default function (root) {
    mountTool(root, {
        slug: 'pdf-ke-powerpoint',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Ubah ke PowerPoint',
        memoryFactor: 8,
        notice: 'Setiap halaman menjadi satu slide dengan tampilan persis seperti PDF.',
        options: () =>
            el('div grid gap-5 md:grid-cols-2',
                field('Resolusi gambar slide', seg('dpi', [['110', 'Ringan'], ['150', 'Standar'], ['220', 'Tajam']], '150')),
                el('label check pt-6', el('input', { type: 'checkbox', name: 'notes', checked: true }),
                    el('span', 'Salin teks halaman ke catatan pembicara (bisa disalin/diedit)')),
            ),

        async run({ file, opts, progress }) {
            const { default: PptxGenJS } = await import('pptxgenjs');
            const doc = await openPdf(await readBytes(file));
            const first = (await doc.getPage(1)).getViewport({ scale: 1 });
            const pptx = new PptxGenJS();
            const W = first.width / 72;
            const H = first.height / 72;
            pptx.defineLayout({ name: 'PDF', width: W, height: H });
            pptx.layout = 'PDF';
            pptx.title = baseName(file.name);

            for (let i = 1; i <= doc.numPages; i++) {
                progress(((i - 1) / doc.numPages) * 0.9, `Halaman ${i} dari ${doc.numPages}…`);
                const page = await doc.getPage(i);
                const vp = page.getViewport({ scale: 1 });
                const { canvas } = await renderPage(page, Number(opts.dpi) / 72);
                const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
                canvas.width = canvas.height = 0;
                const data = await new Promise((r) => {
                    const fr = new FileReader();
                    fr.onload = () => r(fr.result);
                    fr.readAsDataURL(blob);
                });
                const slide = pptx.addSlide();
                // Pertahankan rasio halaman yang berbeda ukuran
                const s = Math.min(W / (vp.width / 72), H / (vp.height / 72));
                const w = (vp.width / 72) * s;
                const h = (vp.height / 72) * s;
                slide.addImage({ data, x: (W - w) / 2, y: (H - h) / 2, w, h });
                if (opts.notes) {
                    const { frags } = await pageFragments(page);
                    const text = toLines(frags).map((l) => l.text).join('\n');
                    if (text.trim()) slide.addNotes(text);
                }
                page.cleanup();
            }
            await doc.destroy();
            progress(0.95, 'Menyusun PPTX…');
            const out = await pptx.write({ outputType: 'blob' });
            return [{
                blob: new Blob([out], { type: MIME.pptx }),
                name: `${baseName(file.name)}.pptx`,
                note: 'Slide berisi gambar halaman; teks tersedia di catatan pembicara.',
            }];
        },
    });
}
