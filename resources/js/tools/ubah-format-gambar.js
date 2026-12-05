import { mountTool } from '../core/shell.js';
import { el, seg, field } from '../core/util.js';
import { convertImage } from '../core/convert-image.js';

export default function (root) {
    mountTool(root, {
        slug: 'ubah-format-gambar',
        accept: 'image/*,.heic,.heif',
        exts: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp', 'avif'],
        acceptLabel: 'JPG, PNG, WebP, HEIC, GIF, BMP, AVIF',
        multiple: true,
        batch: true,
        runLabel: 'Ubah format',
        memoryFactor: 8,
        options: () => {
            const node = el('div grid gap-5 md:grid-cols-3',
                field('Ubah ke', seg('format', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpg'),
                    'JPG: paling umum. PNG: tanpa penurunan mutu, mendukung transparan. WebP: paling kecil.'),
                el('div', { dataset: { lossy: '' } },
                    field('Kualitas', el('input w-full', { type: 'range', name: 'quality', min: 0.5, max: 1, step: 0.05, value: 0.9 }),
                        'Bawaan 90%. Tidak berlaku untuk PNG.')),
                field('Latar untuk bagian transparan (JPG)', el('input h-9 w-20 cursor-pointer rounded border border-line', { type: 'color', name: 'background', value: '#ffffff' })),
            );
            node.addEventListener('change', (e) => {
                if (e.target.name === 'format') node.querySelector('[data-lossy]').classList.toggle('opacity-50', e.target.value === 'png');
            });
            return node;
        },
        run: async ({ file, opts, progress }) => [await convertImage(file, opts, progress)],
    });
}
