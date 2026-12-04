import { mountTool } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, canvasToBlob, parseRanges, nextFrame } from '../core/util.js';
import { openPdf, renderPage } from '../core/pdfjs.js';

export default function (root) {
    mountTool(root, {
        slug: 'pdf-ke-gambar',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Ubah ke gambar',
        memoryFactor: 6,
        options: () =>
            el('div grid gap-5 md:grid-cols-3',
                field('Format', seg('format', [['jpg', 'JPG'], ['png', 'PNG']], 'jpg')),
                field('Resolusi', seg('dpi', [['96', '96 dpi'], ['150', '150 dpi'], ['200', '200 dpi'], ['300', '300 dpi']], '150'),
                    '150 dpi cukup untuk layar; 300 dpi untuk cetak.'),
                field('Halaman', el('input input', { name: 'ranges', placeholder: 'Semua (atau mis. 1-3, 5)' })),
            ),

        async run({ file, opts, progress }) {
            const doc = await openPdf(await readBytes(file));
            const pages = opts.ranges?.trim() ? parseRanges(opts.ranges, doc.numPages) : [...Array(doc.numPages).keys()];
            const type = opts.format === 'png' ? 'image/png' : 'image/jpeg';
            const scale = Number(opts.dpi) / 72;
            const base = baseName(file.name);
            const pad = String(doc.numPages).length;
            const out = [];
            for (let k = 0; k < pages.length; k++) {
                const i = pages[k];
                progress(k / pages.length, `Merender halaman ${i + 1}…`);
                const page = await doc.getPage(i + 1);
                const { canvas } = await renderPage(page, scale);
                const blob = await canvasToBlob(canvas, type, 0.9);
                canvas.width = canvas.height = 0; // bebaskan memori
                page.cleanup();
                out.push({
                    blob,
                    name: `${base}-hal-${String(i + 1).padStart(pad, '0')}.${opts.format}`,
                });
                await nextFrame();
            }
            await doc.destroy();
            return out;
        },
    });
}
