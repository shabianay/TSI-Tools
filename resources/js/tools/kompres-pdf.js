import { mountTool } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, formatBytes, MIME, percent, targetFields, targetBytes } from '../core/util.js';
import { ghostscript, compressArgs, LEVELS, LADDER, LEVEL_START } from '../core/gs.js';
import { openPdf, renderThumb } from '../core/pdfjs.js';
import { pdfSsim } from '../core/ssim.js';

const SSIM_MIN = { tinggi: 0.97, seimbang: 0.95, kecil: 0.9 };

export default function (root) {
    mountTool(root, {
        slug: 'kompres-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        memoryFactor: 12,
        runLabel: 'Kompres',
        notice:
            'Teks dan vektor tidak pernah diubah menjadi gambar. Penghematan diambil dari gambar, font, dan data berlebih — ' +
            'PDF yang isinya teks saja biasanya sulit diperkecil jauh.',
        options: () =>
            el('div space-y-5',
                targetFields({
                    extra: [
                        el('label check', el('input', { type: 'checkbox', name: 'allowGray' }),
                            el('span', 'Boleh ubah gambar jadi hitam-putih/abu-abu bila perlu (stempel & tanda tangan berwarna ikut abu-abu)')),
                        el('label check', el('input', { type: 'checkbox', name: 'allowLow' }),
                            el('span', 'Boleh turun di bawah 100 dpi bila tetap tidak muat (tulisan kecil di hasil scan bisa kurang jelas)')),
                    ],
                }),
                field(
                    'Mulai dari level',
                    seg('level', Object.entries(LEVELS).map(([k, L]) => [k, `${L.label}${k === 'seimbang' ? ' (default)' : ''}`]), 'seimbang'),
                    'Dengan target ukuran aktif, level diturunkan otomatis hanya jika hasil masih di atas target.',
                ),
                el('div overflow-x-auto',
                    el('table text-xs text-muted',
                        el('tbody',
                            Object.entries(LEVELS).map(([, L]) =>
                                el('tr',
                                    el('td pr-4 py-0.5 font-medium text-ink', L.label),
                                    el('td pr-4', `gambar maks. ${L.dpi} dpi`),
                                    el('td pr-4', `JPEG ${L.jpeg}`),
                                    el('td', L.use)),
                            ),
                        ),
                    ),
                ),
                el('label check', el('input', { type: 'checkbox', name: 'quality', checked: true }),
                    el('span', 'Uji mutu dengan SSIM setelah kompres (sedikit lebih lama)')),
            ),

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            progress(0.02, 'Membaca PDF…');
            // Validasi lebih dulu dengan PDF.js: pesan jelas untuk file rusak/berpassword
            const doc = await openPdf(bytes);
            const pages = doc.numPages;
            const thumbBefore = await renderThumb(await doc.getPage(1), 280);
            await doc.destroy();

            const target = targetBytes(opts);
            const ladder = LADDER.filter((s) => (opts.allowGray || !s.gray) && (opts.allowLow || !s.rendah));
            const startIdx = Math.max(0, ladder.findIndex((s) => LADDER.indexOf(s) >= LEVEL_START[opts.level]));

            // Setiap percobaan menjalankan Ghostscript dari file asli (tidak dikompres berulang)
            const cache = new Map();
            let attempt = 0;
            async function tryAt(i) {
                if (cache.has(i)) return cache.get(i);
                attempt++;
                const s = i === startIdx ? opts.level : ladder[i];
                const label = typeof s === 'string' ? LEVELS[s].label : `${s.dpi} dpi, JPEG ${s.jpeg}${s.gray ? ', abu-abu' : ''}`;
                const base = Math.min(0.75, 0.05 + (attempt - 1) * 0.08);
                progress(base, attempt === 1 ? 'Memuat mesin kompresi (sekali unduh ±16 MB, lalu tersimpan di cache)…' : `Percobaan ${attempt}: ${label}…`);
                const out = await ghostscript(bytes, compressArgs(s), {
                    onPage: (p) => progress(base + 0.18 * Math.min(1, p / pages), `Percobaan ${attempt} (${label}): halaman ${p} dari ${pages}…`),
                });
                const r = { out, label, setting: s, idx: i };
                cache.set(i, r);
                return r;
            }

            let chosen = await tryAt(startIdx);
            if (target && chosen.out.length > target && bytes.length > target) {
                // Turun satu anak tangga demi satu anak tangga dan berhenti di yang pertama muat
                // (= paling jelas). Ukuran tidak selalu turun monoton (mis. konversi abu-abu),
                // jadi bila tidak ada yang muat, pilih hasil terkecil.
                for (let i = startIdx + 1; i < ladder.length; i++) {
                    const r = await tryAt(i);
                    if (r.out.length <= target) {
                        chosen = r;
                        break;
                    }
                    if (r.out.length < chosen.out.length) chosen = r;
                }
            }
            const out = chosen.out;
            const name = `${baseName(file.name)}-kompres.pdf`;

            // Jika hasil lebih besar dari aslinya, kembalikan file asli beserta penjelasan (PRD)
            if (out.length >= bytes.length) {
                return [{
                    blob: new Blob([bytes], { type: MIME.pdf }),
                    name: file.name,
                    sizeBefore: file.size,
                    status: 'original',
                    note:
                        `Hasil kompresi (${formatBytes(out.length)}) tidak lebih kecil dari file asli, jadi file asli yang dikembalikan. ` +
                        'Biasanya karena PDF sudah optimal atau isinya hampir semua teks/vektor.' +
                        (target && bytes.length > target ? ' ' + notReachedHint(opts) : ''),
                    logMessage: 'Hasil tidak lebih kecil; file asli dikembalikan.',
                }];
            }

            const notes = [];
            let logMessage = `Pengaturan: ${chosen.label}.`;
            if (target) {
                if (out.length <= target) {
                    notes.push(el('p text-sm font-semibold text-ok',
                        `Di bawah target ${opts.targetMb.toLocaleString("id-ID")} MB — dipakai pengaturan paling jelas yang muat: ${chosen.label}.`));
                    logMessage += ` Target ${opts.targetMb} MB tercapai.`;
                } else {
                    notes.push(el('p text-sm font-semibold text-warn',
                        `Target ${opts.targetMb.toLocaleString("id-ID")} MB belum tercapai tanpa membuat isi kabur. Hasil terkecil yang masih jelas: ${formatBytes(out.length)}.`),
                    el('p text-sm text-muted', notReachedHint(opts)));
                    logMessage += ` Target ${opts.targetMb} MB tidak tercapai.`;
                }
            }

            if (opts.quality) {
                progress(0.85, 'Menguji mutu (SSIM)…');
                try {
                    const q = await pdfSsim(bytes, out);
                    const min = chosen.idx === startIdx ? SSIM_MIN[opts.level] : 0.9;
                    const ok = q.min >= min;
                    logMessage += ` SSIM ${q.min.toFixed(3)}.`;
                    notes.push(el('p', { class: `text-sm ${ok ? 'text-ok' : 'text-warn'}` },
                        `SSIM ${q.min.toLocaleString('id-ID', { maximumFractionDigits: 3 })} ` +
                        `(halaman ${q.pages.join(', ')}; ambang ≥ ${min.toLocaleString('id-ID')}). ` +
                        (ok ? 'Tampilan tetap tajam.' : 'Ada penurunan mutu yang terlihat — periksa pratinjau di bawah sebelum dipakai.')));
                } catch (e) {
                    console.warn('SSIM gagal', e);
                }
            }

            progress(0.95, 'Membuat pratinjau…');
            const after = await openPdf(out);
            const thumbAfter = await renderThumb(await after.getPage(1), 280);
            await after.destroy();

            const saved = (1 - out.length / bytes.length) * 100;
            const preview = el('div flex flex-wrap items-end gap-6',
                el('figure text-center', thumbBefore, el('figcaption mt-1 text-xs text-muted', `Sebelum · ${formatBytes(bytes.length)}`)),
                el('figure text-center', thumbAfter, el('figcaption mt-1 text-xs text-muted', `Sesudah · ${formatBytes(out.length)} (−${percent(saved)})`)),
            );

            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name,
                sizeBefore: file.size,
                note: notes.length ? el('div space-y-1', notes) : undefined,
                preview,
                logMessage,
            }];
        },
    });
}

function notReachedHint(opts) {
    const tips = [];
    if (!opts.allowGray) tips.push('centang "boleh ubah jadi abu-abu"');
    if (!opts.allowLow) tips.push('centang "boleh turun di bawah 100 dpi"');
    tips.push('pisahkan PDF menjadi beberapa file lewat alat Pisah PDF');
    return `Jika tetap butuh lebih kecil: ${tips.join(', atau ')}. PDF yang sebagian besar teks/vektor memang sulit diperkecil lagi.`;
}
