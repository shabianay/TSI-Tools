import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, baseName, formatBytes } from '../core/util.js';
import { decodeImage } from '../core/image.js';
import { cropper, renderCrop } from '../core/cropper.js';
import { encodeCanvas, withJpegDpi } from '../core/encode.js';
// segment.js kecil; mesin AI (onnxruntime + model) baru diunduh saat latar diganti
import { BG_COLORS, replaceBackground, segmenter } from '../core/segment.js';

const DPI = 300;
const CM = DPI / 2.54;
// Ukuran pas foto umum di Indonesia (lebar × tinggi, cm)
const SIZES = {
    '2x3': [2, 3],
    '3x4': [3, 4],
    '4x6': [4, 6],
    '3.5x4.5': [3.5, 4.5],
};
const SHEET = { w: 10.2, h: 15.2 }; // kertas foto 4R (cm)

function aspectOf(opts) {
    if (opts.mode === 'pas') {
        const [w, h] = SIZES[opts.size] || SIZES['3x4'];
        return w / h;
    }
    return null;
}

/** Lembar cetak 4R berisi pas foto sebanyak mungkin, dengan garis potong tipis. */
function printSheet(photo, [wcm, hcm]) {
    const gap = 0.2 * CM;
    const margin = 0.3 * CM;
    const W = Math.round(SHEET.w * CM);
    const H = Math.round(SHEET.h * CM);
    const pw = photo.width;
    const ph = photo.height;
    const cols = Math.max(1, Math.floor((W - 2 * margin + gap) / (pw + gap)));
    const rows = Math.max(1, Math.floor((H - 2 * margin + gap) / (ph + gap)));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    const ox = (W - (cols * pw + (cols - 1) * gap)) / 2;
    const oy = (H - (rows * ph + (rows - 1) * gap)) / 2;
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
            const x = Math.round(ox + k * (pw + gap));
            const y = Math.round(oy + r * (ph + gap));
            ctx.drawImage(photo, x, y);
            ctx.strokeRect(x - 0.5, y - 0.5, pw + 1, ph + 1);
        }
    }
    return { canvas: c, count: cols * rows, label: `${wcm}×${hcm} cm` };
}

export default function (root) {
    mountTool(root, {
        slug: 'ubah-ukuran-foto',
        accept: 'image/*,.heic,.heif',
        exts: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'bmp', 'gif', 'avif'],
        acceptLabel: 'JPG, PNG, WebP, HEIC',
        runLabel: 'Buat foto',
        memoryFactor: 12,

        async workspace(container, api) {
            api.state.crop?.destroy();
            container.append(el('p mb-2 text-sm text-muted', 'Geser kotak ke wajah/bagian yang dipakai. Tarik titik di sudut kanan bawah untuk memperbesar atau memperkecil.'));
            const bmp = await decodeImage(api.files[0]);
            const holder = el('div');
            container.append(holder,
                el('div mt-2 flex flex-wrap gap-2',
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.crop.rotate(-90) }, '↺ Putar kiri'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.crop.rotate(90) }, '↻ Putar kanan'),
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => api.state.crop.reset() }, 'Atur ulang kotak'),
                ));
            // Pakai pilihan ukuran saat ini (bisa sudah diubah selagi foto dimuat)
            const aspect = 'aspect' in api.state ? api.state.aspect : aspectOf({ mode: 'pas', size: '3x4' });
            api.state.crop = cropper(holder, bmp, { aspect, label: 'Area foto' });
            api.state.src = { w: bmp.width, h: bmp.height };
            bmp.close?.();
        },

        options(api) {
            delete api.state.aspect; // form baru = kembali ke pilihan bawaan (pas foto 3 × 4)
            const syncAspect = (form) => {
                const mode = form.querySelector('input[name=mode]:checked')?.value;
                const size = form.querySelector('select[name=size]')?.value;
                form.querySelector('[data-pas]').classList.toggle('hidden', mode !== 'pas');
                form.querySelector('[data-bebas]').classList.toggle('hidden', mode !== 'bebas');
                api.state.aspect = aspectOf({ mode, size });
                api.state.crop?.setAspect(api.state.aspect);
            };
            const node = el('div space-y-5',
                field('Jenis', seg('mode', [['pas', 'Pas foto'], ['bebas', 'Ukuran bebas']], 'pas')),
                el('div grid gap-5 md:grid-cols-2', { dataset: { pas: '' } },
                    field('Ukuran pas foto', el('select input', { name: 'size' },
                        el('option', { value: '2x3' }, '2 × 3 cm'),
                        el('option', { value: '3x4', selected: true }, '3 × 4 cm'),
                        el('option', { value: '4x6' }, '4 × 6 cm'),
                        el('option', { value: '3.5x4.5' }, '3,5 × 4,5 cm (paspor/visa)'),
                    ), 'Dicetak pada 300 dpi, mis. 3 × 4 cm = 354 × 472 piksel.'),
                    field('Warna latar', seg('bg', [['asli', 'Asli'], ...Object.entries(BG_COLORS).map(([k, v]) => [k, v.label])], 'asli'),
                        'Ganti latar dengan AI di perangkat ini (unduh model ±10 MB sekali).'),
                    el('label check self-end pb-2', el('input', { type: 'checkbox', name: 'sheet', checked: true }),
                        el('span', 'Juga buat lembar cetak 4R (10,2 × 15,2 cm) berisi beberapa foto')),
                ),
                el('div hidden grid gap-5 md:grid-cols-3', { dataset: { bebas: '' } },
                    field('Lebar (piksel)', el('input input', { type: 'number', name: 'width', min: 16, max: 10000, placeholder: 'mis. 800' })),
                    field('Tinggi (piksel)', el('input input', { type: 'number', name: 'height', min: 16, max: 10000, placeholder: 'otomatis' }),
                        'Isi salah satu saja agar perbandingan tetap.'),
                    field('Format', seg('format', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']], 'jpg')),
                ),
                field('Ukuran file maksimal (opsional)', el('div flex items-center gap-2',
                    el('input input w-28', { type: 'number', name: 'maxKb', min: 10, step: 10, placeholder: 'mis. 200' }),
                    el('span text-sm text-muted', 'KB')), 'Untuk portal yang membatasi ukuran file, mis. CPNS, PPDB, beasiswa.'),
            );
            node.addEventListener('change', (e) => {
                if (e.target.name === 'mode' || e.target.name === 'size') syncAspect(node);
            });
            return node;
        },

        validate(files, opts) {
            if (opts.mode === 'bebas' && !opts.width && !opts.height) throw new UserError('Isi lebar atau tinggi foto (piksel).');
        },

        async run({ file, opts, api, progress }) {
            const crop = api.state.crop;
            const r = crop.getCrop();
            const maxBytes = opts.maxKb ? Math.floor(opts.maxKb * 1000) : null;
            const results = [];
            progress(0.2, 'Membuat foto…');

            let canvas, fmt, name, desc;
            if (opts.mode === 'pas') {
                const [wcm, hcm] = SIZES[opts.size] || SIZES['3x4'];
                canvas = renderCrop(crop, wcm * CM, hcm * CM);
                if (opts.bg && opts.bg !== 'asli' && BG_COLORS[opts.bg]) {
                    await segmenter((f) => progress(0.2 + f * 0.3, `Mengunduh model AI (sekali saja)… ${Math.round(f * 100)}%`));
                    progress(0.5, 'Mengganti latar…');
                    const replaced = await replaceBackground(canvas, BG_COLORS[opts.bg].hex);
                    canvas.width = 0;
                    canvas = replaced;
                }
                fmt = 'jpg';
                name = `${baseName(file.name)}-pasfoto-${opts.size}.jpg`;
                desc = `${String(wcm).replace('.', ',')} × ${String(hcm).replace('.', ',')} cm · ${canvas.width}×${canvas.height} px · 300 dpi${opts.bg && opts.bg !== 'asli' ? ` · latar ${BG_COLORS[opts.bg]?.label.toLowerCase()}` : ''}.`;
            } else {
                const ar = r.w / r.h;
                let w = opts.width || Math.round(opts.height * ar);
                let h = opts.height || Math.round(opts.width / ar);
                fmt = opts.format || 'jpg';
                canvas = renderCrop(crop, w, h, { background: fmt === 'jpg' ? '#ffffff' : null });
                name = `${baseName(file.name)}-${canvas.width}x${canvas.height}.${fmt}`;
                desc = `${canvas.width}×${canvas.height} px.`;
                if (w > r.w * 1.05 || h > r.h * 1.05) desc += ' Foto diperbesar dari ukuran aslinya, jadi bisa terlihat kurang tajam.';
            }

            progress(0.5, 'Menyimpan…');
            const enc = await encodeCanvas(canvas, fmt, { quality: 0.92, maxBytes });
            if (opts.mode === 'pas') enc.blob = await withJpegDpi(enc.blob, DPI);
            const notes = [el('p text-sm text-muted', desc + ' Data EXIF (mis. lokasi) tidak ikut disimpan.')];
            if (maxBytes) {
                notes.push(enc.reached
                    ? el('p text-sm font-semibold text-ok', `Di bawah ${opts.maxKb} KB (${formatBytes(enc.blob.size)}).`)
                    : el('p text-sm font-semibold text-warn', fmt === 'png'
                        ? `PNG tidak bisa dikecilkan sampai ${opts.maxKb} KB. Pilih format JPG.`
                        : `Belum bisa di bawah ${opts.maxKb} KB tanpa membuat foto buram. Coba perkecil ukuran piksel.`));
            }
            const url = URL.createObjectURL(enc.blob);
            results.push({
                blob: enc.blob, name,
                note: el('div space-y-1', notes),
                preview: el('img max-h-56 rounded border border-line', { src: url, alt: 'Pratinjau foto' }),
                dispose: () => URL.revokeObjectURL(url),
                logMessage: opts.mode === 'pas' ? `Pas foto ${opts.size}` : desc,
            });

            if (opts.mode === 'pas' && opts.sheet) {
                progress(0.8, 'Membuat lembar cetak…');
                const sheet = printSheet(canvas, SIZES[opts.size] || SIZES['3x4']);
                const sb = await encodeCanvas(sheet.canvas, 'jpg', { quality: 0.92 });
                sb.blob = await withJpegDpi(sb.blob, DPI);
                sheet.canvas.width = 0;
                const su = URL.createObjectURL(sb.blob);
                results.push({
                    blob: sb.blob,
                    name: `${baseName(file.name)}-lembar-4R-${opts.size}.jpg`,
                    note: `${sheet.count} foto ${sheet.label} pada kertas 4R (10,2 × 15,2 cm). Cetak di studio foto dengan ukuran asli (tanpa "fit/crop").`,
                    preview: el('img max-h-56 rounded border border-line', { src: su, alt: 'Pratinjau lembar cetak' }),
                    dispose: () => URL.revokeObjectURL(su),
                });
            }
            canvas.width = 0;
            return results;
        },
    });
}
