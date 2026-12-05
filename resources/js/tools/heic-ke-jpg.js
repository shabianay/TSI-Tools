import { mountTool } from '../core/shell.js';
import { el, seg, field } from '../core/util.js';
import { convertImage } from '../core/convert-image.js';

export default function (root) {
    mountTool(root, {
        slug: 'heic-ke-jpg',
        accept: '.heic,.heif,image/heic,image/heif',
        exts: ['heic', 'heif'],
        acceptLabel: 'Foto HEIC / HEIF (iPhone)',
        multiple: true,
        batch: true,
        runLabel: 'Ubah ke JPG',
        memoryFactor: 10,
        notice: 'Foto iPhone tersimpan sebagai HEIC dan sering ditolak saat diunggah ke formulir. Mesin pembaca HEIC (±3 MB) diunduh sekali saat pertama dipakai.',
        options: () =>
            el('div grid gap-5 md:grid-cols-2',
                field('Ubah ke', seg('format', [['jpg', 'JPG'], ['png', 'PNG']], 'jpg'), 'JPG paling kecil dan diterima di mana saja.'),
                field('Kualitas JPG', el('input w-full', { type: 'range', name: 'quality', min: 0.5, max: 1, step: 0.05, value: 0.9 }), 'Bawaan 90%.'),
            ),
        run: async ({ file, opts, progress }) => [await convertImage(file, opts, progress)],
    });
}
