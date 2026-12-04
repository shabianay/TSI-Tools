import { mountTool } from '../core/shell.js';
import { el, field, readBytes, baseName, MIME } from '../core/util.js';
import { openPdf } from '../core/pdfjs.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'nomor-halaman',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Tambahkan nomor',
        memoryFactor: 4,
        options: () =>
            el('div grid gap-5 md:grid-cols-3',
                field('Posisi', el('select input', { name: 'position' },
                    el('option', { value: 'bottom-center' }, 'Bawah tengah'),
                    el('option', { value: 'bottom-right' }, 'Bawah kanan'),
                    el('option', { value: 'bottom-left' }, 'Bawah kiri'),
                    el('option', { value: 'top-center' }, 'Atas tengah'),
                    el('option', { value: 'top-right' }, 'Atas kanan'),
                    el('option', { value: 'top-left' }, 'Atas kiri'),
                )),
                field('Format', el('select input', { name: 'format' },
                    el('option', { value: 'n' }, '1, 2, 3'),
                    el('option', { value: 'n-of' }, '1 / 10'),
                    el('option', { value: 'halaman' }, 'Halaman 1 dari 10'),
                )),
                field('Mulai dari nomor', el('input input', { type: 'number', name: 'start', min: 0, value: 1 })),
                field('Ukuran huruf (pt)', el('input input', { type: 'number', name: 'size', min: 6, max: 36, value: 10 })),
                field('Jarak dari tepi (mm)', el('input input', { type: 'number', name: 'margin', min: 3, max: 50, value: 12 })),
                el('label check pt-6', el('input', { type: 'checkbox', name: 'skipFirst' }), el('span', 'Lewati halaman pertama (sampul)')),
            ),

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            (await openPdf(bytes)).destroy();
            const buf = toBuffer(bytes);
            progress(0.3, 'Menambahkan nomor halaman…');
            const out = await pdfTools().call('pageNumbers', {
                bytes: buf,
                format: opts.format,
                position: opts.position,
                start: opts.start ?? 1,
                size: opts.size || 10,
                margin: opts.margin || 12,
                skipFirst: opts.skipFirst,
            }, { transfer: [buf] });
            return [{ blob: new Blob([out], { type: MIME.pdf }), name: `${baseName(file.name)}-bernomor.pdf` }];
        },
    });
}
