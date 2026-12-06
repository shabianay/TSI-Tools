import Sortable from 'sortablejs';
import { el, readBytes, nextFrame } from './util.js';
import { openPdf, renderThumb } from './pdfjs.js';

/**
 * Grid thumbnail halaman PDF: pilih (klik), urutkan (seret), putar.
 * Thumbnail dirender bertahap agar halaman tetap responsif.
 *
 * mode: 'select' (klik = pilih/batal), 'toggle' (klik = sertakan/abaikan),
 *       'rotate' (klik = putar 90°)
 */
export async function pageGrid(container, files, { mode = 'select', sortable = false, initialSelected = 'all', onChange } = {}) {
    const sources = [];
    const pages = [];
    const grid = el('div grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6');
    const status = el('p text-xs text-muted', 'Memuat thumbnail…');
    container.append(status, grid);

    for (let f = 0; f < files.length; f++) {
        const bytes = await readBytes(files[f]);
        const doc = await openPdf(bytes);
        sources.push({ file: files[f], bytes, doc });
        for (let i = 0; i < doc.numPages; i++) {
            const item = {
                src: f,
                index: i,
                rotate: 0,
                selected: initialSelected === 'all',
                node: null,
            };
            const ph = el('div grid h-40 w-28 place-items-center rounded border border-line bg-canvas text-xs text-muted', '…');
            const label = files.length > 1 ? `${f + 1}·${i + 1}` : `${i + 1}`;
            item.node = el(
                'div thumb',
                {
                    tabindex: '0',
                    role: 'button',
                    title: files.length > 1 ? `${files[f].name} — halaman ${i + 1}` : `Halaman ${i + 1}`,
                    onclick: () => click(item),
                    onkeydown: (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            click(item);
                        }
                    },
                },
                el('div thumb-frame transition-transform', ph),
                el('span thumb-label', label),
            );
            item.node._item = item;
            pages.push(item);
            grid.append(item.node);
            paint(item);
        }
    }

    // Render thumbnail bertahap
    (async () => {
        let done = 0;
        for (const item of pages) {
            if (!item.node.isConnected) return;
            try {
                const page = await sources[item.src].doc.getPage(item.index + 1);
                const c = await renderThumb(page, 112);
                page.cleanup();
                item.node.querySelector('.thumb-frame').replaceChildren(c);
            } catch {
                item.node.querySelector('.thumb-frame').textContent = '⚠';
            }
            done++;
            if (done % 4 === 0) await nextFrame();
        }
        status.textContent = hint();
    })();

    if (sortable) {
        Sortable.create(grid, {
            animation: 150,
            ghostClass: 'sortable-ghost',
            onEnd: () => {
                const order = [...grid.children].map((n) => n._item);
                pages.splice(0, pages.length, ...order);
                onChange?.();
            },
        });
    }

    function hint() {
        const parts = [];
        if (mode === 'select') parts.push('Klik halaman untuk memilih.');
        if (mode === 'toggle') parts.push('Klik halaman untuk menyertakan/mengabaikan.');
        if (mode === 'rotate') parts.push('Klik halaman untuk memutar 90° searah jarum jam.');
        if (sortable) parts.push('Seret untuk mengubah urutan.');
        return parts.join(' ');
    }

    function click(item) {
        if (mode === 'rotate') item.rotate = (item.rotate + 90) % 360;
        else item.selected = !item.selected;
        paint(item);
        onChange?.();
    }

    function paint(item) {
        const n = item.node;
        n.classList.toggle('is-selected', mode === 'select' && item.selected);
        n.classList.toggle('is-off', mode === 'toggle' && !item.selected);
        {
            // Halaman tegak yang diputar 90°/270° jadi mendatar: perkecil agar tetap di dalam kotak thumbnail
            // Setelah diputar 90°/270°, lebar & tinggi bertukar: perkecil agar tetap muat di kotak (lebar kartu × 160px)
            const f = n.querySelector('.thumb-frame');
            const c = f.firstElementChild;
            const side = item.rotate % 180 !== 0;
            const k = side && c?.offsetWidth && c.offsetHeight ? Math.min(1, f.clientHeight / c.offsetWidth, f.clientWidth / c.offsetHeight) : 1;
            f.style.transform = item.rotate ? `rotate(${item.rotate}deg)${k < 1 ? ` scale(${k.toFixed(3)})` : ''}` : '';
        }
        n.setAttribute('aria-pressed', String(!!item.selected));
    }

    return {
        sources,
        pages,
        setSelected(indices) {
            const set = new Set(indices);
            pages.forEach((p) => {
                p.selected = set.has(p.index);
                paint(p);
            });
        },
        selectAll(v = true) {
            pages.forEach((p) => {
                p.selected = v;
                paint(p);
            });
        },
        rotateAll(deg) {
            pages.forEach((p) => {
                p.rotate = (((p.rotate + deg) % 360) + 360) % 360;
                paint(p);
            });
        },
        destroy() {
            for (const s of sources) s.doc.destroy();
        },
    };
}
