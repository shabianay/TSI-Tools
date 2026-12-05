import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, MIME, canvasToBlob } from '../core/util.js';
import { decodeImage } from '../core/image.js';
import { cropper } from '../core/cropper.js';
import { pdfTools } from '../core/pdf-worker-client.js';
import { withJpegDpi } from '../core/encode.js';

const DPI = 300;
const MM = DPI / 25.4;
const CARD = { w: 85.6, h: 53.98 }; // ukuran kartu ID-1 (KTP, SIM, NPWP, kartu ATM)
const PAPER = { a4: [210, 297], f4: [215, 330] };
const LABELS = ['Depan', 'Belakang'];

/** Susun kartu-kartu di kertas (300 dpi): kolom/baris otomatis, rata tengah. */
function layoutPages(cards, { paper, scale, landscape }) {
    let [PW, PH] = PAPER[paper] || PAPER.a4;
    if (landscape) [PW, PH] = [PH, PW];
    const cw = CARD.w * scale;
    const ch = CARD.h * scale;
    const gap = 10;
    const margin = 15;
    const cols = Math.max(1, Math.floor((PW - 2 * margin + gap) / (cw + gap)));
    const rows = Math.max(1, Math.floor((PH - 2 * margin + gap) / (ch + gap)));
    const per = cols * rows;
    const pages = [];
    for (let i = 0; i < cards.length; i += per) {
        const chunk = cards.slice(i, i + per);
        const usedCols = Math.min(cols, chunk.length);
        const usedRows = Math.ceil(chunk.length / cols);
        const c = document.createElement('canvas');
        c.width = Math.round(PW * MM);
        c.height = Math.round(PH * MM);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.imageSmoothingQuality = 'high';
        const blockW = usedCols * cw + (usedCols - 1) * gap;
        const blockH = usedRows * ch + (usedRows - 1) * gap;
        // Sedikit di atas tengah, seperti fotokopi KTP pada umumnya
        const ox = (PW - blockW) / 2;
        const oy = Math.max(margin, (PH - blockH) / 2 - (usedRows === 1 ? PH * 0.15 : 0));
        chunk.forEach((card, k) => {
            const x = (ox + (k % cols) * (cw + gap)) * MM;
            const y = (oy + Math.floor(k / cols) * (ch + gap)) * MM;
            const r = card.getCrop();
            ctx.drawImage(card.image, r.x, r.y, r.w, r.h, x, y, cw * MM, ch * MM);
        });
        pages.push(c);
    }
    return pages;
}

export default function (root) {
    mountTool(root, {
        slug: 'ktp-satu-halaman',
        accept: 'image/*,.heic,.heif',
        exts: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'bmp', 'avif'],
        acceptLabel: 'Foto kartu: JPG, PNG, WebP, HEIC',
        multiple: true,
        ownFileList: true,
        runLabel: 'Susun di satu halaman',
        memoryFactor: 12,
        notice: 'Pilih foto <strong>depan dan belakang</strong> kartu (KTP, SIM, NPWP, KK ukuran kartu, kartu pelajar). Kartu dicetak pada <strong>ukuran asli 85,6 × 54 mm</strong>, sama seperti fotokopi.',

        async workspace(container, api) {
            for (const c of api.state.crops || []) c.destroy();
            api.state.crops = [];
            container.append(el('p mb-3 text-sm text-muted', 'Paskan kotak ke tepi kartu di setiap foto. Putar bila foto miring 90°.'));
            const grid = el('div grid gap-5 md:grid-cols-2');
            container.append(grid);
            for (let i = 0; i < api.files.length; i++) {
                const f = api.files[i];
                const holder = el('div');
                const card = el('div card p-3',
                    el('div mb-2 flex items-center gap-2',
                        el('span text-sm font-semibold', `Kartu ${Math.floor(i / 2) + 1} · ${LABELS[i % 2]}`),
                        el('span min-w-0 flex-1 truncate text-xs text-muted', { title: f.name }, f.name),
                        el('button btn-ghost btn-sm', { type: 'button', 'aria-label': `Putar ${f.name}`, onclick: () => api.state.crops[i].rotate(90) }, '↻'),
                        el('button btn-ghost btn-sm', {
                            type: 'button',
                            'aria-label': `Hapus ${f.name}`,
                            onclick: () => api.setFiles(api.files.filter((_, k) => k !== i)),
                        }, '✕'),
                    ),
                    holder,
                );
                grid.append(card);
                const bmp = await decodeImage(f);
                api.state.crops[i] = cropper(holder, bmp, { aspect: CARD.w / CARD.h, maxW: 420, maxH: 320, label: `Kartu ${f.name}` });
                bmp.close?.();
            }
        },

        options: () =>
            el('div grid gap-5 md:grid-cols-3',
                field('Kertas', seg('paper', [['a4', 'A4'], ['f4', 'F4 / Folio']], 'a4')),
                field('Ukuran kartu', seg('scale', [['1', 'Asli (100%)'], ['1.5', '150%'], ['2', '200%']], '1'),
                    'Asli = seperti fotokopi. Perbesar bila diminta lebih jelas.'),
                field('Hasil', seg('output', [['pdf', 'PDF'], ['both', 'PDF + JPG']], 'pdf')),
            ),

        validate(files) {
            if (!files.length) throw new UserError('Pilih foto kartu terlebih dahulu.');
        },

        async run({ opts, api, progress }) {
            const scale = Number(opts.scale) || 1;
            // 200%: kartu terlalu lebar untuk dua kolom, tetap tegak; kertas tidak diputar
            const pages = layoutPages(api.state.crops, { paper: opts.paper, scale, landscape: false });
            progress(0.4, 'Menyusun halaman…');
            const images = [];
            const jpgs = [];
            for (const c of pages) {
                const blob = await canvasToBlob(c, 'image/jpeg', 0.9);
                const bytes = new Uint8Array(await blob.arrayBuffer());
                images.push({ bytes, type: 'jpg', width: c.width, height: c.height });
                jpgs.push(await withJpegDpi(blob, DPI));
                c.width = 0;
            }
            progress(0.7, 'Membuat PDF…');
            const out = await pdfTools().call('imagesToPdf', { images, size: opts.paper, orientation: 'portrait', margin: 0 });
            const label = opts.paper === 'f4' ? 'F4' : 'A4';
            const results = [{
                blob: new Blob([out], { type: MIME.pdf }),
                name: `kartu-${label.toLowerCase()}.pdf`,
                note: `${api.files.length} foto kartu di ${pages.length} halaman ${label}, ukuran ${scale === 1 ? 'asli 85,6 × 54 mm' : `${scale * 100}%`}. Cetak dengan skala 100% / "Ukuran sebenarnya", bukan "Sesuaikan halaman".`,
            }];
            if (opts.output === 'both') {
                jpgs.forEach((b, i) => results.push({ blob: b, name: `kartu-${label.toLowerCase()}${pages.length > 1 ? `-${i + 1}` : ''}.jpg` }));
            }
            return results;
        },
    });
}
