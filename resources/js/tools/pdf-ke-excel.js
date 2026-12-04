import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, MIME, parseRanges } from '../core/util.js';
import { openPdf, hasTextLayer } from '../core/pdfjs.js';
import { pageFragments, toLines, toTable } from '../core/pdf-text.js';
import { loadExcelJS } from '../core/office/xlsx.js';

/** Ubah teks sel menjadi angka bila jelas angka (format Indonesia & Inggris). */
function toValue(text) {
    const t = text.trim();
    if (!t) return null;
    let s = t.replace(/^Rp\.?\s*/i, '');
    const pct = s.endsWith('%');
    if (pct) s = s.slice(0, -1).trim();
    let n = null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^-?\d+,\d+$/.test(s)) n = Number(s.replace(/\./g, '').replace(',', '.'));
    else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) n = Number(s.replace(/,/g, ''));
    else if (/^-?\d+(\.\d+)?$/.test(s) && !/^0\d/.test(s)) n = Number(s);
    if (n == null || !isFinite(n)) return t;
    return pct ? n / 100 : n;
}

export default function (root) {
    mountTool(root, {
        slug: 'pdf-ke-excel',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Ubah ke Excel',
        memoryFactor: 6,
        notice: 'Kolom dideteksi dari posisi teks. Cocok untuk tabel rapi (laporan, daftar, rekening). PDF hasil scan perlu OCR dulu.',
        options: () =>
            el('div grid gap-5 md:grid-cols-3',
                field('Susunan', seg('layout', [['sheet', 'Satu sheet per halaman'], ['single', 'Semua dalam satu sheet']], 'sheet')),
                field('Halaman', el('input input', { name: 'ranges', placeholder: 'Semua (atau mis. 1-3)' })),
                el('label check pt-6', el('input', { type: 'checkbox', name: 'numbers', checked: true }), el('span', 'Ubah teks angka menjadi angka')),
            ),

        async run({ file, opts, progress }) {
            const doc = await openPdf(await readBytes(file));
            if (!(await hasTextLayer(doc))) {
                await doc.destroy();
                throw new UserError('PDF ini tidak punya lapisan teks (hasil scan).', {
                    hint: 'Jalankan alat OCR dengan hasil "PDF searchable" lebih dulu, lalu ubah hasilnya ke Excel.',
                });
            }
            const pages = opts.ranges?.trim() ? parseRanges(opts.ranges, doc.numPages) : [...Array(doc.numPages).keys()];
            const ExcelJS = await loadExcelJS();
            const wb = new ExcelJS.Workbook();
            wb.creator = 'TheSolutionID-Tools';
            let single = null;
            let rowsTotal = 0;

            for (let k = 0; k < pages.length; k++) {
                const i = pages[k];
                progress((k / pages.length) * 0.9, `Membaca tabel halaman ${i + 1}…`);
                const page = await doc.getPage(i + 1);
                const { frags } = await pageFragments(page);
                page.cleanup();
                const rows = toTable(toLines(frags));
                if (!rows.length) continue;
                const ws = opts.layout === 'single' ? (single ||= wb.addWorksheet('Data')) : wb.addWorksheet(`Hal ${i + 1}`);
                for (const r of rows) ws.addRow(opts.numbers ? r.map(toValue) : r);
                if (opts.layout === 'single') ws.addRow([]);
                rowsTotal += rows.length;
                // Lebar kolom otomatis
                ws.columns.forEach((col) => {
                    let max = 8;
                    col.eachCell({ includeEmpty: false }, (c) => {
                        max = Math.max(max, String(c.value ?? '').length + 2);
                    });
                    col.width = Math.min(60, max);
                });
            }
            await doc.destroy();
            if (!rowsTotal) throw new UserError('Tidak ada teks/tabel yang bisa diambil dari halaman terpilih.');

            progress(0.95, 'Menyusun XLSX…');
            const buf = await wb.xlsx.writeBuffer();
            return [{
                blob: new Blob([buf], { type: MIME.xlsx }),
                name: `${baseName(file.name)}.xlsx`,
                note: `${rowsTotal} baris dari ${pages.length} halaman. Periksa kembali sel yang tergabung.`,
            }];
        },
    });
}
