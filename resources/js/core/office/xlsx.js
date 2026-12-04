/*
 * Renderer XLSX → HTML untuk dicetak/disimpan sebagai PDF.
 * Mempertahankan lebar kolom, tinggi baris, sel gabungan, huruf, warna isi,
 * garis tepi, perataan, serta format angka/tanggal yang umum.
 */

const THEME = ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47'];

let ExcelJSPromise = null;
export function loadExcelJS() {
    if (!ExcelJSPromise) ExcelJSPromise = import('exceljs/dist/exceljs.min.js').then((m) => m.default || m);
    return ExcelJSPromise;
}

function argbToCss(c) {
    if (!c) return null;
    if (c.argb && c.argb.length === 8) {
        const a = parseInt(c.argb.slice(0, 2), 16) / 255;
        const hex = '#' + c.argb.slice(2);
        return a === 0 ? hex : hex; // banyak file menyimpan alfa 00 padahal maksudnya penuh
    }
    if (c.theme != null) {
        let hex = THEME[c.theme] || '000000';
        if (c.tint) {
            const n = parseInt(hex, 16);
            const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
                Math.round(c.tint > 0 ? v + (255 - v) * c.tint : v * (1 + c.tint)),
            );
            hex = ch.map((v) => v.toString(16).padStart(2, '0')).join('');
        }
        return '#' + hex;
    }
    return null;
}

function borderCss(b) {
    if (!b || !b.style) return null;
    const w = { thin: '0.5pt', hair: '0.25pt', medium: '1pt', thick: '1.5pt', double: '2pt' }[b.style] || '0.5pt';
    const s = b.style === 'double' ? 'double' : /dash|dot/i.test(b.style) ? 'dashed' : 'solid';
    return `${w} ${s} ${argbToCss(b.color) || '#000'}`;
}

function formatValue(cell) {
    const v = cell.value;
    if (v == null) return '';
    if (typeof v === 'object') {
        if (v instanceof Date) return v.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
        if (v.richText) return v.richText.map((r) => r.text).join('');
        if ('result' in v) return formatValue({ value: v.result, numFmt: cell.numFmt });
        if (v.text) return v.text;
        if (v.error) return v.error;
        return '';
    }
    if (typeof v === 'number') {
        const fmt = cell.numFmt || '';
        const dec = (fmt.split('.')[1] || '').replace(/[^0#]/g, '').length;
        if (fmt.includes('%')) return (v * 100).toLocaleString('id-ID', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + '%';
        if (/[dmy]{2}/i.test(fmt) && v > 59 && v < 2958466) {
            const d = new Date(Math.round((v - 25569) * 86400 * 1000));
            return d.toLocaleDateString('id-ID', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
        }
        const grouping = fmt.includes(',') || /Rp|\$|€/.test(fmt);
        let s = v.toLocaleString('id-ID', {
            minimumFractionDigits: fmt ? dec : 0,
            maximumFractionDigits: fmt && fmt !== 'General' ? dec : 10,
            useGrouping: grouping,
        });
        if (/Rp/.test(fmt)) s = 'Rp' + (fmt.includes('Rp ') ? ' ' : '') + s;
        return s;
    }
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return String(v);
}

export async function renderXlsx(arrayBuffer, doc) {
    const ExcelJS = await loadExcelJS();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(arrayBuffer);
    const container = doc.createElement('div');
    container.className = 'xlsx-book';
    let sheets = 0;

    wb.eachSheet((ws) => {
        if (ws.state && ws.state !== 'visible') return;
        const rowCount = ws.actualRowCount ? ws.rowCount : 0;
        const colCount = ws.columnCount;
        if (!rowCount || !colCount) return;

        // Batas sel yang benar-benar berisi
        let maxR = 0;
        let maxC = 0;
        ws.eachRow({ includeEmpty: false }, (row, r) => {
            row.eachCell({ includeEmpty: false }, (cell, c) => {
                if (cell.value != null && cell.value !== '') {
                    maxR = Math.max(maxR, r);
                    maxC = Math.max(maxC, c);
                }
            });
        });
        if (!maxR) return;

        // Sel gabungan
        const merges = ws.model.merges || [];
        const skip = new Set();
        const spans = new Map();
        for (const m of merges) {
            const [a, b] = m.split(':');
            const s = ws.getCell(a);
            const e = ws.getCell(b);
            const r1 = Number(s.row), c1 = Number(s.col), r2 = Number(e.row), c2 = Number(e.col);
            spans.set(`${r1},${c1}`, { rs: r2 - r1 + 1, cs: c2 - c1 + 1 });
            for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) skip.add(`${r},${c}`);
            maxR = Math.max(maxR, r1);
            maxC = Math.max(maxC, c1);
        }

        const section = doc.createElement('section');
        section.className = 'xlsx-sheet';
        const h = doc.createElement('h2');
        h.textContent = ws.name;
        section.append(h);

        const table = doc.createElement('table');
        const cg = doc.createElement('colgroup');
        let totalW = 0;
        for (let c = 1; c <= maxC; c++) {
            const col = ws.getColumn(c);
            const col_el = doc.createElement('col');
            const wpt = col.hidden ? 0 : ((col.width || 8.43) * 7 + 5) * 0.75;
            totalW += wpt;
            col_el.style.width = `${wpt}pt`;
            cg.append(col_el);
        }
        table.style.width = `${totalW}pt`;
        table.append(cg);

        for (let r = 1; r <= maxR; r++) {
            const row = ws.getRow(r);
            if (row.hidden) continue;
            const tr = doc.createElement('tr');
            if (row.height) tr.style.height = `${row.height}pt`;
            for (let c = 1; c <= maxC; c++) {
                if (skip.has(`${r},${c}`)) continue;
                const cell = row.getCell(c);
                const td = doc.createElement('td');
                const span = spans.get(`${r},${c}`);
                if (span) {
                    td.rowSpan = span.rs;
                    td.colSpan = span.cs;
                }
                td.textContent = formatValue(cell);
                const st = td.style;
                const f = cell.font || {};
                if (f.bold) st.fontWeight = 'bold';
                if (f.italic) st.fontStyle = 'italic';
                if (f.underline) st.textDecoration = 'underline';
                if (f.size) st.fontSize = `${f.size}pt`;
                if (f.name) st.fontFamily = `"${f.name}", Calibri, Arial, sans-serif`;
                const fc = argbToCss(f.color);
                if (fc) st.color = fc;
                const fill = cell.fill;
                if (fill?.type === 'pattern' && fill.pattern && fill.pattern !== 'none') {
                    const bg = argbToCss(fill.fgColor) || argbToCss(fill.bgColor);
                    if (bg) st.background = bg;
                }
                const b = cell.border || {};
                const bt = borderCss(b.top), bb = borderCss(b.bottom), bl = borderCss(b.left), br = borderCss(b.right);
                if (bt) st.borderTop = bt;
                if (bb) st.borderBottom = bb;
                if (bl) st.borderLeft = bl;
                if (br) st.borderRight = br;
                const al = cell.alignment || {};
                const isNum = typeof cell.value === 'number' || (cell.value && typeof cell.value === 'object' && typeof cell.value.result === 'number');
                st.textAlign = al.horizontal === 'centerContinuous' ? 'center' : al.horizontal || (isNum ? 'right' : 'left');
                st.verticalAlign = al.vertical === 'middle' ? 'middle' : al.vertical === 'top' ? 'top' : 'bottom';
                st.whiteSpace = al.wrapText ? 'pre-wrap' : 'pre';
                if (al.indent) st.paddingLeft = `${al.indent * 6}pt`;
                tr.append(td);
            }
            table.append(tr);
        }
        section.append(table);
        section.dataset.width = String(totalW);
        container.append(section);
        sheets++;
    });

    if (!sheets) throw new Error('Workbook tidak berisi data yang bisa ditampilkan.');
    return { node: container, count: sheets };
}

export const XLSX_CSS = `
.xlsx-sheet { padding: 0; break-after: page; page-break-after: always; }
.xlsx-sheet:last-child { break-after: auto; page-break-after: auto; }
.xlsx-sheet h2 { font: 600 11pt Calibri, Arial, sans-serif; margin: 0 0 6pt; color: #444; }
.xlsx-sheet table { border-collapse: collapse; table-layout: fixed; font: 11pt Calibri, Arial, sans-serif; }
.xlsx-sheet td { padding: 1pt 3pt; overflow: hidden; text-overflow: clip; }
body.grid .xlsx-sheet td { border: 0.25pt solid #d9d9d9; }
.xlsx-sheet tr { break-inside: avoid; }
`;
