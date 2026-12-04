import { mountTool } from '../core/shell.js';
import { el, seg, field, baseName, extOf, canvasToBlob, formatBytes, targetFields, targetBytes } from '../core/util.js';
import { decodeImage, bitmapToCanvas, hasAlpha } from '../core/image.js';

const QUALITY = { tinggi: 0.85, seimbang: 0.75, kecil: 0.6 };
// Batas bawah agar isi tetap terbaca (mis. foto dokumen A4 ≈ 100 dpi pada 1200 px)
const MIN_LONG = 1200;
const MIN_Q = 0.5;
const GOOD_Q = 0.65;

export default function (root) {
    mountTool(root, {
        slug: 'kompres-gambar',
        accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
        exts: ['jpg', 'jpeg', 'png', 'webp'],
        acceptLabel: 'JPG, PNG, WebP',
        multiple: true,
        batch: true,
        runLabel: 'Kompres',
        memoryFactor: 10,
        options: () =>
            el('div space-y-5',
                targetFields(),
                el('div grid gap-5 md:grid-cols-3',
                    field('Level', seg('level', [['tinggi', 'Kualitas tinggi'], ['seimbang', 'Seimbang'], ['kecil', 'Ukuran terkecil']], 'seimbang'),
                        'Kualitas 85 / 75 / 60.'),
                    field('Ukuran maksimum (sisi terpanjang)', el('select input', { name: 'max' },
                        el('option', { value: '0' }, 'Tetap (tidak diperkecil)'),
                        el('option', { value: '3840' }, '3840 px (4K)'),
                        el('option', { value: '2560', selected: true }, '2560 px'),
                        el('option', { value: '1920' }, '1920 px (Full HD)'),
                        el('option', { value: '1280' }, '1280 px'),
                        el('option', { value: '800' }, '800 px'),
                    ), 'Gambar yang lebih kecil dari batas ini tidak diperbesar.'),
                    field('Format hasil', el('select input', { name: 'format' },
                        el('option', { value: 'same' }, 'Sama seperti asli'),
                        el('option', { value: 'jpg' }, 'JPG'),
                        el('option', { value: 'webp' }, 'WebP (paling kecil)'),
                    )),
                ),
            ),

        async run({ file, opts, progress }) {
            progress(0.05, 'Membaca gambar…');
            const bmp = await decodeImage(file);
            try {
                return [await compress(file, bmp, opts, progress)];
            } finally {
                bmp.close?.();
            }
        },
    });
}

async function compress(file, bmp, opts, progress) {
    const target = targetBytes(opts);
    const long = Math.max(bmp.width, bmp.height);
    const maxOpt = Number(opts.max) || Infinity;
    const notes = [];

    // Tentukan format
    const probe = bitmapToCanvas(bmp, { maxDim: 64 });
    const alpha = hasAlpha(probe);
    probe.width = 0;
    const ext = extOf(file.name);
    let fmt = opts.format === 'same' ? (ext === 'jpeg' ? 'jpg' : ext) : opts.format;
    if (fmt === 'jpg' && alpha) {
        fmt = 'png';
        notes.push('Gambar memiliki transparansi, jadi tidak disimpan sebagai JPG.');
    }
    if (fmt === 'png' && target && file.size > target) {
        // PNG lossless sulit kecil: pakai JPG (atau WebP bila transparan) agar target tercapai
        fmt = alpha ? 'webp' : 'jpg';
        notes.push(`PNG diubah ke ${fmt.toUpperCase()} agar bisa mencapai target ukuran.`);
    }

    const mimeOf = (f) => ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' })[f];
    let tries = 0;
    async function encode(dim, q) {
        tries++;
        progress(Math.min(0.9, 0.1 + tries * 0.06), `Percobaan ${tries}: ${Math.round(dim)} px, kualitas ${Math.round(q * 100)}…`);
        const c = bitmapToCanvas(bmp, { maxDim: dim, background: fmt === 'jpg' ? '#fff' : undefined });
        let blob = await canvasToBlob(c, mimeOf(fmt), q);
        if (fmt === 'webp' && blob.type !== 'image/webp') {
            // Browser tanpa encoder WebP
            fmt = alpha ? 'png' : 'jpg';
            notes.push(`Browser ini tidak bisa membuat WebP; disimpan sebagai ${fmt.toUpperCase()}.`);
            blob = await canvasToBlob(c, mimeOf(fmt), q);
        }
        const out = { blob, dim, q, w: c.width, h: c.height };
        c.width = c.height = 0;
        return out;
    }

    const startDim = Math.min(long, maxOpt);
    const startQ = QUALITY[opts.level];
    let chosen = await encode(startDim, startQ);
    let reached = !target || chosen.blob.size <= target;

    if (!reached) {
        const lossy = fmt !== 'png';
        // Turunkan dimensi bertahap (bukan sekadar kualitas) agar tidak muncul kotak-kotak JPEG
        const dims = [];
        for (let d = startDim; d >= Math.min(MIN_LONG, startDim); d *= 0.85) dims.push(Math.round(d));
        if (dims[dims.length - 1] > MIN_LONG && startDim > MIN_LONG) dims.push(MIN_LONG);
        let fallback = null;
        for (const d of dims) {
            if (!lossy) {
                const r = await encode(d, 1);
                if (r.blob.size <= target) {
                    chosen = r;
                    reached = true;
                    break;
                }
                fallback = r;
                continue;
            }
            // Kualitas tertinggi yang muat pada dimensi ini (pencarian biner)
            let lo = MIN_Q;
            let hi = startQ;
            let best = null;
            const atHi = d === startDim ? chosen : await encode(d, hi);
            if (atHi.blob.size <= target) best = atHi;
            else {
                const atLo = await encode(d, lo);
                if (atLo.blob.size > target) {
                    fallback = atLo;
                    continue;
                }
                best = atLo;
                for (let k = 0; k < 4; k++) {
                    const mid = (lo + hi) / 2;
                    const r = await encode(d, mid);
                    if (r.blob.size <= target) {
                        best = r;
                        lo = mid;
                    } else hi = mid;
                }
            }
            if (best.q >= GOOD_Q) {
                chosen = best;
                reached = true;
                break;
            }
            if (!fallback || fallback.blob.size > target) fallback = best;
        }
        if (!reached && fallback) {
            chosen = fallback;
            reached = fallback.blob.size <= target;
        }
    }

    const { blob } = chosen;
    const dims = `${chosen.w}×${chosen.h}`;
    const resized = chosen.w !== bmp.width;

    if (blob.size >= file.size && (!target || file.size <= target)) {
        return {
            blob: file,
            name: file.name,
            sizeBefore: file.size,
            status: 'original',
            note: `Hasil (${formatBytes(blob.size)}) tidak lebih kecil, jadi file asli dikembalikan. Gambar ini sudah terkompres dengan baik.`,
            logMessage: 'Hasil tidak lebih kecil; file asli dikembalikan.',
        };
    }

    const info = `${resized ? `Diperkecil ${bmp.width}×${bmp.height} → ${dims}` : dims}, kualitas ${Math.round(chosen.q * 100)}.`;
    const parts = [];
    if (target) {
        parts.push(reached
            ? el('p text-sm font-semibold text-ok', `Di bawah target ${opts.targetMb.toLocaleString("id-ID")} MB.`)
            : el('p text-sm font-semibold text-warn',
                `Target ${opts.targetMb.toLocaleString("id-ID")} MB belum tercapai tanpa membuat isi kabur (batas: sisi ${MIN_LONG} px, kualitas ${MIN_Q * 100}). ` +
                'Coba format WebP atau potong bagian yang tidak perlu.'));
    }
    parts.push(el('p text-sm text-muted', [...notes, info].join(' ')));
    const url = URL.createObjectURL(blob);
    return {
        blob,
        name: `${baseName(file.name)}-kompres.${fmt}`,
        sizeBefore: file.size,
        note: el('div space-y-1', parts),
        preview: el('a block', { href: url, target: '_blank', rel: 'noopener', title: 'Buka ukuran penuh untuk memeriksa kejelasan' },
            el('img max-h-72 rounded border border-line', { src: url, alt: 'Pratinjau hasil' })),
        dispose: () => URL.revokeObjectURL(url),
        logMessage: target ? (reached ? `Target ${opts.targetMb} MB tercapai.` : `Target ${opts.targetMb} MB tidak tercapai.`) : null,
    };
}
