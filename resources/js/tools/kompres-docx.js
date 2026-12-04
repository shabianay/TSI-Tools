import JSZip from 'jszip';
import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, baseName, extOf, canvasToBlob, formatBytes, MIME, nextFrame, targetFields, targetBytes } from '../core/util.js';
import { bitmapToCanvas, hasAlpha } from '../core/image.js';

/*
 * Kompres gambar di dalam DOCX/PPTX/XLSX. Teks tidak disentuh.
 * Dalam mode target ukuran, PNG tanpa transparansi (mis. screenshot/scan) boleh diubah
 * ke JPEG; relasi & content type diperbarui agar dokumen tetap valid.
 */
const LADDER = [
    { max: 2400, q: 0.85 },
    { max: 2000, q: 0.8 },
    { max: 1600, q: 0.75 },
    { max: 1400, q: 0.7 },
    { max: 1200, q: 0.65 },
    // Batas bawah: ±150 dpi pada lebar halaman — teks dalam gambar tetap terbaca
    { max: 1000, q: 0.6 },
];
const LEVEL_START = { tinggi: 0, seimbang: 2, kecil: 4 };
const MEDIA_DIR = { docx: 'word/media/', pptx: 'ppt/media/', xlsx: 'xl/media/' };

export default function (root) {
    mountTool(root, {
        slug: 'kompres-docx',
        accept: '.docx,.pptx,.xlsx',
        exts: ['docx', 'pptx', 'xlsx'],
        acceptLabel: 'DOCX (juga PPTX, XLSX)',
        multiple: true,
        batch: true,
        runLabel: 'Kompres',
        memoryFactor: 8,
        notice: 'Hanya gambar di dalam dokumen yang diperkecil; teks dan format tidak berubah.',
        options: () =>
            el('div space-y-5',
                targetFields(),
                field('Mulai dari level', seg('level', [
                    ['tinggi', 'Kualitas tinggi (maks 2400 px, JPEG 85)'],
                    ['seimbang', 'Seimbang (maks 1600 px, JPEG 75)'],
                    ['kecil', 'Ukuran terkecil (maks 1200 px, JPEG 65)'],
                ], 'seimbang')),
            ),

        async run({ file, opts, progress }) {
            const ext = extOf(file.name);
            const original = await file.arrayBuffer();
            let probe;
            try {
                probe = await JSZip.loadAsync(original);
            } catch {
                throw new UserError('File rusak, berpassword, atau bukan format Office modern.', {
                    hint: 'File Office yang dilindungi password harus dibuka kuncinya dulu.',
                });
            }
            const dir = MEDIA_DIR[ext];
            const media = Object.keys(probe.files).filter((p) => p.startsWith(dir) && /\.(jpe?g|png)$/i.test(p));
            if (!media.length) {
                return [{
                    blob: file, name: file.name, sizeBefore: file.size, status: 'original',
                    note: 'Dokumen tidak berisi gambar JPG/PNG, jadi tidak ada yang bisa dikompres. File asli dikembalikan.' +
                        (targetBytes(opts) && file.size > targetBytes(opts) ? ' Ukurannya berasal dari teks/font/objek lain yang tidak bisa diperkecil tanpa mengubah isi.' : ''),
                    logMessage: 'Tanpa gambar; file asli dikembalikan.',
                }];
            }

            // Dekode setiap gambar sekali saja, dipakai ulang di setiap percobaan
            const decoded = new Map();
            for (let i = 0; i < media.length; i++) {
                progress((i / media.length) * 0.2, `Membaca gambar ${i + 1} dari ${media.length}…`);
                const bytes = await probe.file(media[i]).async('uint8array');
                const isPng = /\.png$/i.test(media[i]);
                try {
                    const bmp = await createImageBitmap(new Blob([bytes], { type: isPng ? 'image/png' : 'image/jpeg' }));
                    const small = bitmapToCanvas(bmp, { maxDim: 256 });
                    decoded.set(media[i], { bmp, size: bytes.length, isPng, alpha: isPng && hasAlpha(small) });
                    small.width = 0;
                } catch (e) {
                    console.warn('Lewati gambar', media[i], e);
                }
            }

            const target = targetBytes(opts);
            let attempt = 0;
            async function build(rung, pngToJpg) {
                attempt++;
                const zip = await JSZip.loadAsync(original);
                const renames = [];
                let changed = 0;
                let saved = 0;
                let i = 0;
                for (const [p, d] of decoded) {
                    progress(0.2 + Math.min(0.7, (attempt - 1) * 0.15 + (i++ / decoded.size) * 0.15),
                        `Percobaan ${attempt}: gambar maks ${rung.max} px, JPEG ${Math.round(rung.q * 100)}…`);
                    const c = bitmapToCanvas(d.bmp, { maxDim: rung.max, background: d.isPng && !d.alpha && pngToJpg ? '#fff' : undefined });
                    const resized = c.width !== d.bmp.width;
                    let blob = null;
                    let newPath = p;
                    if (!d.isPng) blob = await canvasToBlob(c, 'image/jpeg', rung.q);
                    else if (pngToJpg && !d.alpha) {
                        blob = await canvasToBlob(c, 'image/jpeg', Math.min(0.9, rung.q + 0.05));
                        newPath = p.replace(/\.png$/i, '.jpeg');
                        if (decoded.has(newPath) || zip.file(newPath)) newPath = p.replace(/\.png$/i, '-png.jpeg');
                    } else if (resized) blob = await canvasToBlob(c, 'image/png');
                    c.width = c.height = 0;
                    if (blob && blob.size < d.size * 0.95) {
                        if (newPath !== p) {
                            zip.remove(p);
                            renames.push([p.slice(p.lastIndexOf('/') + 1), newPath.slice(newPath.lastIndexOf('/') + 1)]);
                        }
                        zip.file(newPath, new Uint8Array(await blob.arrayBuffer()));
                        changed++;
                        saved += d.size - blob.size;
                    }
                    await nextFrame();
                }
                if (renames.length) await applyRenames(zip, renames);
                const out = await zip.generateAsync({
                    type: 'blob',
                    mimeType: MIME[ext],
                    compression: 'DEFLATE',
                    compressionOptions: { level: 9 },
                });
                return { out, changed, saved, rung, converted: renames.length };
            }

            const start = LEVEL_START[opts.level];
            let res = await build(LADDER[start], false);
            let reached = !target || res.out.size <= target;
            if (!reached) {
                // Turunkan bertahap; PNG buram-aman (tanpa transparansi) boleh jadi JPEG
                for (let k = start; k < LADDER.length && !reached; k++) {
                    res = await build(LADDER[k], true);
                    reached = res.out.size <= target;
                }
            }
            for (const d of decoded.values()) d.bmp.close?.();

            if (res.out.size >= file.size) {
                return [{
                    blob: file, name: file.name, sizeBefore: file.size, status: 'original',
                    note: `Gambar di dokumen sudah optimal (hasil ${formatBytes(res.out.size)}), jadi file asli dikembalikan.`,
                    logMessage: 'Hasil tidak lebih kecil; file asli dikembalikan.',
                }];
            }
            const parts = [];
            if (target) {
                parts.push(reached
                    ? el('p text-sm font-semibold text-ok', `Di bawah target ${opts.targetMb.toLocaleString("id-ID")} MB.`)
                    : el('p text-sm font-semibold text-warn',
                        `Target ${opts.targetMb.toLocaleString("id-ID")} MB belum tercapai tanpa membuat gambar kabur (batas: ${LADDER.at(-1).max} px). ` +
                        'Sisa ukuran berasal dari teks, font tertanam, atau objek lain. Coba hapus gambar yang tidak perlu, atau ubah ke PDF lalu kompres.'));
            }
            parts.push(el('p text-sm text-muted',
                `${res.changed} dari ${media.length} gambar diperkecil (hemat ${formatBytes(res.saved)}; maks ${res.rung.max} px, JPEG ${Math.round(res.rung.q * 100)})` +
                (res.converted ? `; ${res.converted} gambar PNG tanpa transparansi diubah ke JPEG.` : '.')));
            return [{
                blob: res.out,
                name: `${baseName(file.name)}-kompres.${ext}`,
                sizeBefore: file.size,
                note: el('div space-y-1', parts),
                logMessage: target ? (reached ? `Target ${opts.targetMb} MB tercapai.` : `Target ${opts.targetMb} MB tidak tercapai.`) : null,
            }];
        },
    });
}

/** Ganti nama file media di semua relasi & pastikan content type JPEG terdaftar. */
async function applyRenames(zip, renames) {
    const rels = Object.keys(zip.files).filter((p) => p.endsWith('.rels'));
    for (const r of rels) {
        let xml = await zip.file(r).async('string');
        let touched = false;
        for (const [from, to] of renames) {
            const re = new RegExp(`(Target="[^"]*/)${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g');
            if (re.test(xml)) {
                xml = xml.replace(re, `$1${to}"`);
                touched = true;
            }
        }
        if (touched) zip.file(r, xml);
    }
    const ctPath = '[Content_Types].xml';
    let ct = await zip.file(ctPath).async('string');
    if (!/Extension="jpeg"/i.test(ct)) {
        ct = ct.replace('</Types>', '<Default Extension="jpeg" ContentType="image/jpeg"/></Types>');
        zip.file(ctPath, ct);
    }
}
