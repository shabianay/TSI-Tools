import { mountTool, UserError } from '../core/shell.js';
import { el, baseName, MIME } from '../core/util.js';
import { pageGrid } from '../core/page-grid.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'gabung-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        ownFileList: true,
        runLabel: 'Gabungkan',
        memoryFactor: 6,
        notice: 'Pilih dua PDF atau lebih. Setelah itu Anda bisa mengurutkan dan memilih halaman lewat thumbnail.',

        async workspace(container, api) {
            api.state.grid?.destroy();
            const counter = el('span text-sm text-muted');
            const update = () => {
                const n = api.state.grid?.pages.filter((p) => p.selected).length ?? 0;
                counter.textContent = `${n} halaman akan digabung`;
            };
            container.append(
                el('div mb-3 flex flex-wrap items-center gap-2',
                    counter,
                    el('span flex-1'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => { api.state.grid.selectAll(true); update(); } }, 'Sertakan semua'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => sortByFile(api) }, 'Urut per file'),
                ),
                fileOrder(api),
            );
            api.state.grid = await pageGrid(container, api.files, { mode: 'toggle', sortable: true, onChange: update });
            update();
        },

        options: () =>
            el('p text-sm text-muted', 'Halaman yang redup tidak ikut digabung. Urutan hasil mengikuti urutan thumbnail.'),

        validate(files, opts, api) {
            const sel = api.state.grid?.pages.filter((p) => p.selected) || [];
            if (!sel.length) throw new UserError('Pilih minimal satu halaman.');
        },

        async run({ files, progress, api }) {
            const grid = api.state.grid;
            const pages = grid.pages.filter((p) => p.selected).map((p) => ({ src: p.src, index: p.index, rotate: p.rotate }));
            const used = [...new Set(pages.map((p) => p.src))];
            const remap = new Map(used.map((s, i) => [s, i]));
            const sources = used.map((s) => toBuffer(grid.sources[s].bytes));
            const out = await pdfTools().call(
                'assemble',
                { sources, pages: pages.map((p) => ({ ...p, src: remap.get(p.src) })) },
                { transfer: sources, onProgress: (f) => progress(f, 'Menggabungkan halaman…') },
            );
            const name = files.length > 1 ? `${baseName(files[0].name)}-gabungan.pdf` : `${baseName(files[0].name)}-baru.pdf`;
            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name,
                note: `${pages.length} halaman dari ${used.length} file.`,
            }];
        },
    });
}

/** Daftar file kecil untuk mengurutkan file secara keseluruhan. */
function fileOrder(api) {
    if (api.files.length < 2) return '';
    return el('ol mb-3 flex flex-wrap gap-2 text-xs',
        api.files.map((f, i) =>
            el('li flex items-center gap-0.5 rounded-full border border-line bg-white py-0.5 pl-3 pr-0.5',
                el('span font-semibold text-muted', `${i + 1}.`),
                el('span max-w-48 truncate', { title: f.name }, f.name),
                el('button grid size-8 place-items-center rounded-full text-sm text-muted hover:bg-canvas disabled:opacity-30', {
                    type: 'button', 'aria-label': 'Geser ke kiri', disabled: i === 0,
                    onclick: () => move(api, i, -1),
                }, '←'),
                el('button grid size-8 place-items-center rounded-full text-sm text-muted hover:bg-canvas disabled:opacity-30', {
                    type: 'button', 'aria-label': 'Geser ke kanan', disabled: i === api.files.length - 1,
                    onclick: () => move(api, i, 1),
                }, '→'),
            ),
        ),
    );
}

function move(api, i, d) {
    const files = [...api.files];
    [files[i], files[i + d]] = [files[i + d], files[i]];
    api.setFiles(files);
}

function sortByFile(api) {
    const grid = api.state.grid;
    grid.pages.sort((a, b) => a.src - b.src || a.index - b.index);
    const parent = grid.pages[0]?.node.parentElement;
    grid.pages.forEach((p) => parent.append(p.node));
}
