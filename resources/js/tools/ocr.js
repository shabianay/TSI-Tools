import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, extOf, MIME, parseRanges } from '../core/util.js';
import { openPdf, hasTextLayer } from '../core/pdfjs.js';
import { OCR_LANGS, markHeadings } from '../core/ocr.js';
import { ocrPages } from '../core/ocr-pipeline.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

// Pembuat DOCX (±190 KB) baru diunduh saat hasil dibuat
const buildDocx = async (...args) => (await import('../core/docx-build.js')).buildDocx(...args);

export default function (root) {
    mountTool(root, {
        slug: 'ocr',
        accept: '.pdf,application/pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp,.bmp',
        exts: ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'bmp'],
        acceptLabel: 'PDF hasil scan, JPG, PNG, WebP',
        multiple: true,
        runLabel: 'Jalankan OCR',
        memoryFactor: 20,
        notice:
            'Untuk teks cetak berbahasa Indonesia dan Inggris. Tulisan tangan belum didukung. ' +
            'Hasil terbaik: scan 300 dpi yang lurus dan bersih.',

        options: (api) => {
            const hasPdf = api.files.some((f) => extOf(f.name) === 'pdf');
            const images = api.files.filter((f) => extOf(f.name) !== 'pdf').length;
            return el('div space-y-5',
                field('Bahasa dokumen',
                    el('div flex flex-wrap gap-4',
                        OCR_LANGS.map(([code, label]) =>
                            el('label check', el('input', { type: 'checkbox', name: 'langs[]', value: code, checked: true }), el('span', label)),
                        ),
                    ),
                    'Bisa dipilih bersamaan untuk dokumen campuran.'),
                field('Hasil', seg('output', [
                    ['pdf', 'PDF searchable (tampilan asli tetap)'],
                    ['docx', 'Word (DOCX)'],
                    ['txt', 'Teks (TXT)'],
                ], 'pdf')),
                el('label check', el('input', { type: 'checkbox', name: 'preprocess', checked: true }),
                    el('span', 'Praproses: luruskan halaman miring, bersihkan noise, naikkan kontras')),
                hasPdf ? field('Halaman PDF', el('input input md:w-80', { name: 'ranges', placeholder: 'Semua (atau mis. 1-3, 5)' })) : '',
                images > 1
                    ? el('label check', el('input', { type: 'checkbox', name: 'combine', checked: true }),
                        el('span', `Gabungkan ${images} gambar menjadi satu dokumen (urut sesuai daftar)`))
                    : '',
            );
        },

        validate(files, opts) {
            if (!opts.langs?.length) throw new UserError('Pilih minimal satu bahasa.');
        },

        async run({ files, opts, progress }) {
            // Kelompokkan: tiap PDF = satu dokumen; gambar = satu dokumen gabungan atau per gambar
            const jobs = [];
            const imgs = files.filter((f) => extOf(f.name) !== 'pdf');
            for (const f of files) {
                if (extOf(f.name) === 'pdf') jobs.push({ kind: 'pdf', files: [f] });
            }
            if (imgs.length) {
                if (opts.combine && imgs.length > 1) jobs.push({ kind: 'image', files: imgs });
                else imgs.forEach((f) => jobs.push({ kind: 'image', files: [f] }));
            }

            const results = [];
            for (let j = 0; j < jobs.length; j++) {
                const job = jobs[j];
                const sub = (f, t) => progress((j + (f ?? 0)) / jobs.length, jobs.length > 1 ? `[${j + 1}/${jobs.length}] ${t || ''}` : t);
                results.push(await runJob(job, opts, sub));
            }
            return results;
        },
    });
}

async function runJob(job, opts, progress) {
    let items;
    let pdfBytes = null;
    let doc = null;
    let note = '';
    if (job.kind === 'pdf') {
        pdfBytes = await readBytes(job.files[0]);
        doc = await openPdf(pdfBytes);
        const idx = opts.ranges?.trim() ? parseRanges(opts.ranges, doc.numPages) : [...Array(doc.numPages).keys()];
        if (!idx.length) throw new UserError('Rentang halaman tidak cocok dengan jumlah halaman PDF.');
        if (await hasTextLayer(doc)) note = 'Catatan: PDF ini sebenarnya sudah punya lapisan teks. ';
        items = idx.map((index) => ({ kind: 'pdf', doc, index }));
    } else {
        items = job.files.map((file) => ({ kind: 'image', file }));
    }

    const pages = await ocrPages(items, {
        langs: opts.langs,
        preprocess: opts.preprocess,
        keepImage: opts.output === 'pdf' && job.kind === 'image',
        progress,
    });
    if (doc) await doc.destroy();

    const name = baseName(job.files[0].name) + (job.files.length > 1 ? '-dan-lainnya' : '') + '-ocr';
    const conf = pages.reduce((s, p) => s + (p.confidence || 0), 0) / (pages.length || 1);
    const words = pages.reduce((s, p) => s + p.words.length, 0);
    note += `${pages.length} halaman, ${words.toLocaleString('id-ID')} kata dikenali, keyakinan rata-rata ${Math.round(conf)}%.`;
    if (words === 0) note += ' Tidak ada teks yang terbaca — pastikan gambar cukup tajam dan bahasanya benar.';
    const sizeBefore = job.files.reduce((s, f) => s + f.size, 0);

    if (opts.output === 'txt') {
        const text = pages.map((p) => p.text.trim()).join('\n\n\f\n\n');
        return { blob: new Blob([text], { type: MIME.txt }), name: `${name}.txt`, note, logMessage: `OCR ${opts.langs.join('+')}, ${Math.round(conf)}%.` };
    }
    if (opts.output === 'docx') {
        progress(0.98, 'Menyusun DOCX…');
        const blob = await buildDocx(pages.map((p) => markHeadings(p.paragraphs)), { title: name });
        return { blob, name: `${name}.docx`, note, logMessage: `OCR ${opts.langs.join('+')}, ${Math.round(conf)}%.` };
    }

    progress(0.98, 'Menyusun PDF searchable…');
    const payload = {
        base: pdfBytes ? toBuffer(pdfBytes) : null,
        pages: pages.map((p) => ({ srcIndex: p.srcIndex, image: p.image, imgW: p.imgW, imgH: p.imgH, words: p.words })),
    };
    const transfer = [payload.base, ...payload.pages.map((p) => p.image?.bytes.buffer)].filter(Boolean);
    const out = await pdfTools().call('ocrPdf', payload, { transfer });
    return {
        blob: new Blob([out], { type: MIME.pdf }),
        name: `${name}.pdf`,
        sizeBefore: job.kind === 'pdf' ? sizeBefore : undefined,
        note: note + ' Teks bisa dicari dan disalin; tampilan halaman tetap seperti aslinya.',
        logMessage: `OCR ${opts.langs.join('+')}, ${Math.round(conf)}%.`,
    };
}
