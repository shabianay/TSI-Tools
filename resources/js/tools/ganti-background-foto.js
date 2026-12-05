import { mountTool } from '../core/shell.js';
import { el, seg, field, baseName } from '../core/util.js';
import { decodeImage, bitmapToCanvas } from '../core/image.js';
import { encodeCanvas, withJpegDpi } from '../core/encode.js';
import { replaceBackground, segmenter, BG_COLORS } from '../core/segment.js';

const MAX_DIM = 4000; // foto HP yang sangat besar diperkecil agar memori aman

export default function (root) {
    mountTool(root, {
        slug: 'ganti-background-foto',
        accept: 'image/*,.heic,.heif',
        exts: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'bmp', 'avif'],
        acceptLabel: 'Foto: JPG, PNG, WebP, HEIC',
        multiple: true,
        batch: true,
        runLabel: 'Ganti latar',
        memoryFactor: 14,
        notice: 'Latar dipisahkan oleh model AI yang berjalan <strong>di perangkat ini</strong>. Pemakaian pertama mengunduh model ±10 MB sekali saja. Hasil terbaik: foto setengah badan, wajah menghadap depan, latar tidak ramai.',

        options: () => {
            const node = el('div grid gap-5 md:grid-cols-2',
                field('Warna latar baru', seg('bg', [
                    ...Object.entries(BG_COLORS).map(([k, v]) => [k, v.label]),
                    ['lain', 'Warna lain'],
                    ['transparan', 'Transparan'],
                ], 'merah'), 'Merah dan biru untuk pas foto CPNS, sekolah, dan instansi. Transparan disimpan sebagai PNG.'),
                el('div hidden', { dataset: { custom: '' } },
                    field('Pilih warna', el('input h-9 w-20 cursor-pointer rounded border border-line', { type: 'color', name: 'color', value: '#c0392b' }))),
            );
            node.addEventListener('change', (e) => {
                if (e.target.name === 'bg') node.querySelector('[data-custom]').classList.toggle('hidden', e.target.value !== 'lain');
            });
            return node;
        },

        async run({ file, opts, progress }) {
            const color = opts.bg === 'transparan' ? null : opts.bg === 'lain' ? opts.color : BG_COLORS[opts.bg]?.hex || BG_COLORS.merah.hex;
            progress(0.05, 'Membaca foto…');
            const bmp = await decodeImage(file);
            let src;
            try {
                src = bitmapToCanvas(bmp, { maxDim: MAX_DIM });
            } finally {
                bmp.close?.();
            }
            progress(0.15, 'Memuat model AI…');
            await segmenter((f) => progress(0.15 + f * 0.4, `Mengunduh model AI (sekali saja)… ${Math.round(f * 100)}%`));
            progress(0.6, 'Memisahkan orang dari latar…');
            const out = await replaceBackground(src, color);
            src.width = 0;

            progress(0.9, 'Menyimpan…');
            const fmt = color ? 'jpg' : 'png';
            let { blob } = await encodeCanvas(out, fmt, { quality: 0.95 });
            if (fmt === 'jpg') blob = await withJpegDpi(blob, 300);
            const dims = `${out.width}×${out.height} px`;
            out.width = 0;
            const name = `${baseName(file.name)}-latar-${opts.bg === 'lain' ? 'warna' : opts.bg}.${fmt}`;
            const url = URL.createObjectURL(blob);
            const checker = 'background-image:linear-gradient(45deg,#e5e7eb 25%,transparent 25%,transparent 75%,#e5e7eb 75%),linear-gradient(45deg,#e5e7eb 25%,transparent 25%,transparent 75%,#e5e7eb 75%);background-size:16px 16px;background-position:0 0,8px 8px';
            return [{
                blob,
                name,
                sizeBefore: file.size,
                note: el('div space-y-1',
                    el('p text-sm text-muted', `${dims}. ${color ? 'Latar diganti' : 'Latar dihapus (PNG transparan)'}. Periksa tepi rambut sebelum dipakai; bila perlu ubah ukuran lewat `,
                        el('a font-medium text-brand hover:underline', { href: '/alat/ubah-ukuran-foto' }, 'Pas Foto & Ubah Ukuran'), '.'),
                ),
                preview: el('img max-h-72 rounded border border-line', { src: url, alt: 'Pratinjau foto dengan latar baru', style: color ? '' : checker }),
                dispose: () => URL.revokeObjectURL(url),
                logMessage: `Latar ${opts.bg}`,
            }];
        },
    });
}
