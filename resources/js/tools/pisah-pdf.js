import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, baseName, MIME, parseRanges, rangesToText } from '../core/util.js';
import { pageGrid } from '../core/page-grid.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

export default function (root) {
    mountTool(root, {
        slug: 'pisah-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        ownFileList: true,
        runLabel: 'Pisahkan',
        memoryFactor: 6,

        async workspace(container, api) {
            api.state.grid?.destroy();
            const sync = () => {
                const sel = api.state.grid.pages.filter((p) => p.selected).map((p) => p.index);
                const input = root.querySelector('input[name="ranges"]');
                if (input && document.activeElement !== input) input.value = rangesToText(sel);
                const c = root.querySelector('[data-count]');
                if (c) c.textContent = `${sel.length} dari ${api.state.grid.pages.length} halaman dipilih`;
            };
            api.state.sync = sync;
            container.append(
                el('div mb-3 flex flex-wrap items-center gap-2',
                    el('span text-sm text-muted', { dataset: { count: '' } }),
                    el('span flex-1'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => { api.state.grid.selectAll(true); sync(); } }, 'Pilih semua'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => { api.state.grid.selectAll(false); sync(); } }, 'Kosongkan'),
                ),
            );
            api.state.grid = await pageGrid(container, api.files, { mode: 'select', initialSelected: 'none', onChange: sync });
            sync();
        },

        options: (api) => {
            const ranges = el('input input', {
                name: 'ranges',
                placeholder: 'mis. 1-3, 5, 8-10',
                oninput: (e) => {
                    try {
                        const n = api.state.grid?.pages.length || 0;
                        api.state.grid?.setSelected(parseRanges(e.target.value, n));
                        api.state.sync?.();
                    } catch {
                        /* tunggu sampai format benar */
                    }
                },
            });
            return el('div space-y-5',
                field('Halaman', ranges, 'Klik thumbnail atau ketik rentang halaman.'),
                field('Hasil', seg('mode', [
                    ['extract', 'Satu PDF berisi halaman terpilih'],
                    ['each', 'Setiap halaman terpilih jadi file terpisah'],
                    ['every', 'Pecah tiap N halaman'],
                ], 'extract')),
                field('N (untuk "Pecah tiap N halaman")', el('input input w-32', { type: 'number', name: 'n', min: 1, value: 1 })),
            );
        },

        validate(files, opts, api) {
            const total = api.state.grid?.pages.length || 0;
            if (opts.mode !== 'every') {
                const sel = opts.ranges ? parseRanges(opts.ranges, total) : [];
                if (!sel.length) throw new UserError('Pilih minimal satu halaman (klik thumbnail atau isi rentang).');
            } else if (!opts.n || opts.n < 1) throw new UserError('Isi N minimal 1.');
        },

        async run({ file, opts, progress, api }) {
            const grid = api.state.grid;
            const total = grid.pages.length;
            const bytes = grid.sources[0].bytes;
            const sel = opts.ranges ? parseRanges(opts.ranges, total) : [];
            const base = baseName(file.name);

            let groups;
            if (opts.mode === 'extract') groups = [sel];
            else if (opts.mode === 'each') groups = sel.map((i) => [i]);
            else {
                groups = [];
                for (let i = 0; i < total; i += opts.n) groups.push([...Array(Math.min(opts.n, total - i)).keys()].map((k) => i + k));
            }

            const buf = toBuffer(bytes);
            const outs = await pdfTools().call('split', { bytes: buf, groups }, {
                transfer: [buf],
                onProgress: (f) => progress(f, 'Memisahkan halaman…'),
            });
            return outs.map((o, i) => {
                const g = groups[i];
                const label = g.length === 1 ? `hal-${g[0] + 1}` : `hal-${rangesToText(g).replace(/[ ,]+/g, '_')}`;
                return {
                    blob: new Blob([o], { type: MIME.pdf }),
                    name: `${base}-${label}.pdf`,
                    note: `${g.length} halaman`,
                };
            });
        },
    });
}
