import Sortable from 'sortablejs';
import { mountTool } from '../core/shell.js';
import { el, seg, field, baseName, MIME } from '../core/util.js';
import { imageForPdf } from '../core/image.js';
import { pdfTools } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'gambar-ke-pdf',
        accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.gif,.bmp',
        exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'],
        acceptLabel: 'JPG, PNG, WebP',
        multiple: true,
        ownFileList: true,
        runLabel: 'Buat PDF',
        memoryFactor: 10,

        workspace(container, api) {
            const urls = [];
            const grid = el('div grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6');
            api.files.forEach((f, i) => {
                const url = URL.createObjectURL(f);
                urls.push(url);
                const node = el('div thumb',
                    el('img', { src: url, alt: f.name, loading: 'lazy' }),
                    el('span thumb-label max-w-full truncate', { title: f.name }, `${i + 1}. ${f.name}`),
                    el('button absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-xs text-muted shadow hover:text-bad', {
                        type: 'button', 'aria-label': 'Hapus gambar',
                        onclick: (e) => {
                            e.stopPropagation();
                            api.setFiles(api.files.filter((x) => x !== f));
                        },
                        html: '<svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
                    }),
                );
                node._file = f;
                grid.append(node);
            });
            Sortable.create(grid, {
                animation: 150,
                ghostClass: 'sortable-ghost',
                onEnd: () => {
                    api.files = [...grid.children].map((n) => n._file);
                    [...grid.children].forEach((n, i) => {
                        n.querySelector('.thumb-label').textContent = `${i + 1}. ${n._file.name}`;
                    });
                },
            });
            container.append(el('p mb-2 text-xs text-muted', 'Seret gambar untuk mengubah urutan halaman.'), grid);
            api.state.cleanup = () => urls.forEach((u) => URL.revokeObjectURL(u));
        },

        options: () =>
            el('div grid gap-5 md:grid-cols-3',
                field('Ukuran kertas', el('select input', { name: 'size' },
                    el('option', { value: 'a4' }, 'A4'),
                    el('option', { value: 'f4' }, 'F4 / Folio (215×330 mm)'),
                    el('option', { value: 'letter' }, 'Letter'),
                    el('option', { value: 'legal' }, 'Legal'),
                    el('option', { value: 'fit' }, 'Sesuai ukuran gambar'),
                )),
                field('Orientasi', seg('orientation', [['auto', 'Otomatis'], ['portrait', 'Potret'], ['landscape', 'Lanskap']], 'auto')),
                field('Margin', seg('margin', [['0', 'Tanpa'], ['10', '10 mm'], ['20', '20 mm']], '10')),
            ),

        async run({ files, opts, progress }) {
            const images = [];
            for (let i = 0; i < files.length; i++) {
                progress((i / files.length) * 0.6, `Membaca gambar ${i + 1} dari ${files.length}…`);
                images.push(await imageForPdf(files[i]));
            }
            const transfer = images.map((im) => im.bytes.buffer);
            const out = await pdfTools().call(
                'imagesToPdf',
                { images, size: opts.size, orientation: opts.orientation, margin: Number(opts.margin) },
                { transfer, onProgress: (f) => progress(0.6 + f * 0.4, 'Menyusun PDF…') },
            );
            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name: `${baseName(files[0].name)}${files.length > 1 ? '-dan-lainnya' : ''}.pdf`,
                note: `${files.length} halaman.`,
            }];
        },
    });
}
