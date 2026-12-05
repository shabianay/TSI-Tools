import { mountTool, UserError } from '../core/shell.js';
import { el, baseName, MIME } from '../core/util.js';
import { pageGrid } from '../core/page-grid.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'putar-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        ownFileList: true,
        runLabel: 'Simpan putaran',
        memoryFactor: 6,

        async workspace(container, api) {
            api.state.grid?.destroy();
            container.append(
                el('div mb-3 flex flex-wrap items-center gap-2',
                    el('span text-sm text-muted', 'Putar semua:'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.grid.rotateAll(-90) }, '↺ 90° kiri'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.grid.rotateAll(90) }, '↻ 90° kanan'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.grid.rotateAll(180) }, '180°'),
                ),
            );
            api.state.grid = await pageGrid(container, api.files, { mode: 'rotate' });
        },

        options: () => el('p text-sm text-muted', 'Putaran disimpan sebagai atribut halaman — isi halaman tidak dirender ulang, jadi kualitas tetap.'),

        validate(files, opts, api) {
            const turned = (api.state.grid?.pages || []).some((p) => ((p.rotate || 0) % 360 + 360) % 360 !== 0);
            if (!turned) {
                throw new UserError('Belum ada halaman yang diputar. Klik tombol putar di thumbnail halaman, atau pakai "Putar semua", lalu simpan.');
            }
        },

        async run({ file, progress, api }) {
            const grid = api.state.grid;
            const pages = grid.pages.map((p) => ({ src: 0, index: p.index, rotate: p.rotate }));
            const buf = toBuffer(grid.sources[0].bytes);
            const out = await pdfTools().call('assemble', { sources: [buf], pages }, {
                transfer: [buf],
                onProgress: (f) => progress(f, 'Memutar halaman…'),
            });
            const n = pages.filter((p) => ((p.rotate || 0) % 360 + 360) % 360 !== 0).length;
            return [{ blob: new Blob([out], { type: MIME.pdf }), name: `${baseName(file.name)}-diputar.pdf`, note: `${n} halaman diputar.` }];
        },
    });
}
