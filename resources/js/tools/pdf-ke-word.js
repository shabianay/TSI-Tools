import { mountTool, UserError } from '../core/shell.js';
import { el, field, readBytes, baseName } from '../core/util.js';
import { openPdf, hasTextLayer } from '../core/pdfjs.js';
import { pageFragments, toLines, toParagraphs, bodySize } from '../core/pdf-text.js';
import { OCR_LANGS, markHeadings } from '../core/ocr.js';
import { ocrPages } from '../core/ocr-pipeline.js';

// Pembuat DOCX (±190 KB) baru diunduh saat hasil dibuat
const buildDocx = async (...args) => (await import('../core/docx-build.js')).buildDocx(...args);

export default function (root) {
    const api = mountTool(root, {
        slug: 'pdf-ke-word',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Ubah ke Word',
        memoryFactor: 8,
        notice:
            'Mengutamakan teks dan paragraf agar mudah diedit. Layout rumit (multi-kolom, tabel, posisi gambar) bisa bergeser.',

        async workspace(container, api) {
            // Deteksi PDF tanpa lapisan teks → tawarkan OCR otomatis (PRD)
            const scanned = [];
            for (const f of api.files) {
                try {
                    const doc = await openPdf(await readBytes(f));
                    if (!(await hasTextLayer(doc))) scanned.push(f.name);
                    await doc.destroy();
                } catch (err) {
                    api.showError({ message: `${f.name}: ${err.message}`, hint: err.hint });
                }
            }
            api.state.scanned = scanned;
            api.refreshOptions();
            container.append(
                scanned.length
                    ? el('div rounded-lg border border-warn/30 bg-warn-soft px-4 py-3 text-sm',
                        el('strong', 'PDF hasil scan terdeteksi. '),
                        `${scanned.join(', ')} tidak punya lapisan teks. OCR otomatis akan dijalankan agar teksnya bisa diedit.`)
                    : el('div rounded-lg border border-ok/30 bg-ok-soft px-4 py-3 text-sm', 'PDF memiliki lapisan teks — teks diambil langsung tanpa OCR.'),
            );
        },

        options: (api) => {
            const scanned = api.state.scanned?.length;
            return el('div space-y-5',
                el('label check', el('input', { type: 'checkbox', name: 'ocr', checked: !!scanned }),
                    el('span', 'Gunakan OCR untuk PDF tanpa lapisan teks')),
                field('Bahasa OCR',
                    el('div flex flex-wrap gap-4',
                        OCR_LANGS.map(([code, label]) =>
                            el('label check', el('input', { type: 'checkbox', name: 'langs[]', value: code, checked: true }), el('span', label)),
                        ),
                    )),
            );
        },

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            const doc = await openPdf(bytes);
            const base = baseName(file.name);
            const textual = await hasTextLayer(doc);

            let pages;
            let note;
            if (textual) {
                pages = [];
                const allLines = [];
                const perPage = [];
                for (let i = 1; i <= doc.numPages; i++) {
                    progress((i - 1) / doc.numPages * 0.9, `Membaca teks halaman ${i} dari ${doc.numPages}…`);
                    const page = await doc.getPage(i);
                    const { width, frags } = await pageFragments(page);
                    page.cleanup();
                    const lines = toLines(frags);
                    allLines.push(...lines);
                    perPage.push({ width, lines });
                }
                const body = bodySize(allLines);
                for (const p of perPage) pages.push(toParagraphs(p.lines, p.width, body));
                note = `${doc.numPages} halaman. Teks diambil langsung dari PDF.`;
                await doc.destroy();
                progress(0.95, 'Menyusun DOCX…');
                const blob = await buildDocx(pages, { title: base, bodySize: Math.round(body) });
                return [{ blob, name: `${base}.docx`, note }];
            }

            if (!opts.ocr) {
                await doc.destroy();
                throw new UserError('PDF ini tidak punya lapisan teks (hasil scan).', {
                    hint: 'Centang "Gunakan OCR" agar teks dikenali dan dimasukkan ke Word.',
                });
            }
            if (!opts.langs?.length) throw new UserError('Pilih minimal satu bahasa OCR.');
            const items = [...Array(doc.numPages).keys()].map((index) => ({ kind: 'pdf', doc, index }));
            const res = await ocrPages(items, { langs: opts.langs, preprocess: true, progress: (f, t) => progress(f * 0.95, t) });
            await doc.destroy();
            const conf = res.reduce((s, p) => s + (p.confidence || 0), 0) / (res.length || 1);
            progress(0.97, 'Menyusun DOCX…');
            const blob = await buildDocx(res.map((p) => markHeadings(p.paragraphs)), { title: base });
            return [{
                blob,
                name: `${base}.docx`,
                note: `${res.length} halaman dikenali dengan OCR (keyakinan rata-rata ${Math.round(conf)}%). Periksa kembali angka dan nama.`,
                logMessage: `Via OCR, ${Math.round(conf)}%.`,
            }];
        },
    });
    return api;
}
