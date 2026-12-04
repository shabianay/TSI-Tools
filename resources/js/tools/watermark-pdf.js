import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, MIME } from '../core/util.js';
import { openPdf } from '../core/pdfjs.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'watermark-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Tambahkan watermark',
        memoryFactor: 4,
        options: () =>
            el('div grid gap-5 md:grid-cols-2',
                field('Teks watermark', el('input input', { name: 'text', value: 'HANYA UNTUK KEPERLUAN …', maxlength: 80 }),
                    'Contoh: "Hanya untuk pendaftaran PT X". Mempersulit penyalahgunaan salinan dokumen pribadi.'),
                field('Posisi', seg('position', [['center', 'Tengah (diagonal)'], ['top', 'Atas'], ['bottom', 'Bawah']], 'center')),
                field('Transparansi', el('input w-full', { type: 'range', name: 'opacity', min: 0.05, max: 0.8, step: 0.05, value: 0.2 })),
                field('Warna', el('input h-9 w-20 cursor-pointer rounded border border-line', { type: 'color', name: 'color', value: '#c0392b' })),
                field('Ukuran huruf', el('select input', { name: 'size' },
                    el('option', { value: 'auto' }, 'Otomatis'),
                    ...[18, 24, 36, 48, 64, 80].map((s) => el('option', { value: s }, `${s} pt`)),
                )),
            ),

        validate(files, opts) {
            if (!opts.text?.trim()) throw new UserError('Isi teks watermark.');
        },

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            (await openPdf(bytes)).destroy(); // validasi & pesan error yang jelas
            const buf = toBuffer(bytes);
            progress(0.3, 'Menambahkan watermark…');
            const out = await pdfTools().call('watermark', {
                bytes: buf, text: opts.text.trim(), size: opts.size, opacity: opts.opacity,
                angle: 45, color: opts.color, position: opts.position,
            }, { transfer: [buf] });
            return [{ blob: new Blob([out], { type: MIME.pdf }), name: `${baseName(file.name)}-watermark.pdf` }];
        },
    });
}
