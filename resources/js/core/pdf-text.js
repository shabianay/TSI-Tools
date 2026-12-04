/** Perkalian matriks transformasi PDF (sama dengan pdfjsLib.Util.transform). */
function transform(m1, m2) {
    return [
        m1[0] * m2[0] + m1[2] * m2[1],
        m1[1] * m2[0] + m1[3] * m2[1],
        m1[0] * m2[2] + m1[2] * m2[3],
        m1[1] * m2[2] + m1[3] * m2[3],
        m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
        m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
}

/**
 * Ambil fragmen teks satu halaman beserta posisi visual (px pada skala 1, y ke bawah).
 */
export async function pageFragments(page) {
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent({ includeMarkedContent: false });
    const fontInfo = await fontStyles(page, tc);
    const frags = [];
    for (const it of tc.items) {
        if (!it.str || !it.str.length) continue;
        const t = transform(viewport.transform, it.transform);
        const size = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 10;
        // Panjang dalam koordinat viewport (skala horizontal teks)
        const sx = Math.hypot(t[0], t[1]) / (Math.hypot(it.transform[0], it.transform[1]) || 1);
        const style = fontInfo[it.fontName] || {};
        frags.push({
            str: it.str,
            x: t[4],
            y: t[5],
            w: (it.width || 0) * sx,
            size,
            bold: !!style.bold,
            italic: !!style.italic,
            eol: !!it.hasEOL,
        });
    }
    return { width: viewport.width, height: viewport.height, frags };
}

/** Deteksi tebal/miring dari nama font (mis. "ABCDEF+Arial-BoldMT"). */
async function fontStyles(page, tc) {
    const out = {};
    try {
        await page.getOperatorList(); // memastikan objek font dimuat
    } catch {
        /* abaikan */
    }
    for (const name of Object.keys(tc.styles || {})) {
        let full = tc.styles[name]?.fontFamily || '';
        try {
            if (page.commonObjs.has(name)) {
                const f = page.commonObjs.get(name);
                full = `${f?.name || ''} ${full}`;
                if (f?.bold || f?.black) out[name] = { bold: true };
                if (f?.italic) out[name] = { ...(out[name] || {}), italic: true };
            }
        } catch {
            /* abaikan */
        }
        out[name] = {
            bold: out[name]?.bold || /bold|black|heavy|semibold|demi/i.test(full),
            italic: out[name]?.italic || /italic|oblique/i.test(full),
        };
    }
    return out;
}

/** Kelompokkan fragmen menjadi baris berdasarkan garis dasar. */
export function toLines(frags) {
    const sorted = [...frags].sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    for (const f of sorted) {
        const line = lines.find((l) => Math.abs(l.y - f.y) < Math.max(l.size, f.size) * 0.45);
        if (line) {
            line.items.push(f);
            line.size = Math.max(line.size, f.size);
        } else lines.push({ y: f.y, size: f.size, items: [f] });
    }
    for (const l of lines) {
        l.items.sort((a, b) => a.x - b.x);
        l.x0 = l.items[0].x;
        const last = l.items[l.items.length - 1];
        l.x1 = Math.max(...l.items.map((i) => i.x + i.w), last.x + last.w);
        l.text = joinItems(l.items);
        l.bold = l.items.every((i) => i.bold || !i.str.trim());
    }
    return lines.filter((l) => l.text.trim()).sort((a, b) => a.y - b.y);
}

/** Gabungkan fragmen satu baris; sisipkan spasi bila ada celah. */
export function joinItems(items, { tabGap = 3 } = {}) {
    let out = '';
    let prevEnd = null;
    for (const it of items) {
        if (prevEnd != null) {
            const gap = it.x - prevEnd;
            if (gap > it.size * tabGap) out += '\t';
            else if (gap > it.size * 0.15 && !out.endsWith(' ') && !it.str.startsWith(' ')) out += ' ';
        }
        out += it.str;
        prevEnd = it.x + it.w;
    }
    return out.replace(/ {2,}/g, ' ');
}

/** Ukuran huruf badan teks = ukuran yang paling banyak karakternya. */
export function bodySize(lines) {
    const hist = new Map();
    for (const l of lines) {
        for (const i of l.items) {
            const k = Math.round(i.size * 2) / 2;
            hist.set(k, (hist.get(k) || 0) + i.str.length);
        }
    }
    let best = 11;
    let n = -1;
    for (const [k, v] of hist) if (v > n) [best, n] = [k, v];
    return best;
}

/**
 * Susun baris menjadi paragraf. Mengutamakan alur teks; layout kompleks
 * (multi-kolom, teks melayang) bisa bergeser — sesuai batasan di PRD.
 */
export function toParagraphs(lines, pageWidth, body) {
    if (!lines.length) return [];
    const left = Math.min(...lines.map((l) => l.x0));
    const right = Math.max(...lines.map((l) => l.x1));
    const colWidth = right - left || pageWidth;
    const paras = [];
    let cur = null;

    const kindOf = (l) => {
        const r = l.size / body;
        if (r >= 1.6) return 'h1';
        if (r >= 1.25) return 'h2';
        if (l.bold && l.x1 - l.x0 < colWidth * 0.7 && l.text.length < 90) return 'h3';
        return 'p';
    };
    const alignOf = (l) => {
        const c = (l.x0 + l.x1) / 2;
        const w = l.x1 - l.x0;
        if (w < colWidth * 0.8 && Math.abs(c - (left + right) / 2) < colWidth * 0.04 && l.x0 - left > body * 2) return 'center';
        if (w < colWidth * 0.6 && Math.abs(l.x1 - right) < body && l.x0 - left > colWidth * 0.3) return 'right';
        return 'left';
    };

    for (const l of lines) {
        const kind = kindOf(l);
        const align = alignOf(l);
        if (cur) {
            const prev = cur.lines[cur.lines.length - 1];
            const gap = l.y - prev.y;
            const lh = Math.max(prev.size, l.size) * 1.25;
            const prevShort = prev.x1 < right - colWidth * 0.15;
            const listStart = /^\s*([•\-–·▪●○]|\d{1,3}[.)]|[a-zA-Z][.)])\s/.test(l.text);
            const sameBlock =
                kind === cur.kind &&
                cur.kind !== 'h3' &&
                align === cur.align &&
                gap > 0 &&
                gap < lh * 1.6 &&
                Math.abs(l.size - prev.size) < body * 0.15 &&
                !prevShort &&
                !listStart &&
                Math.abs(l.x0 - prev.x0) < body * 3;
            if (sameBlock) {
                cur.lines.push(l);
                continue;
            }
        }
        cur = { kind, align, lines: [l], gapBefore: cur ? l.y - cur.lines[cur.lines.length - 1].y : 0 };
        paras.push(cur);
    }

    return paras.map((p) => {
        let text = '';
        for (const l of p.lines) {
            const t = l.text.trim();
            if (!text) text = t;
            else if (/[a-zà-ÿ]-$/i.test(text) && /^[a-zà-ÿ]/.test(t)) text = text.slice(0, -1) + t; // sambung pemenggalan
            else text += ' ' + t;
        }
        const items = p.lines.flatMap((l) => l.items);
        return {
            kind: p.kind,
            align: p.align,
            text,
            size: Math.max(...p.lines.map((l) => l.size)),
            bold: p.kind !== 'p' || p.lines.every((l) => l.bold),
            italic: items.length > 0 && items.every((i) => i.italic || !i.str.trim()),
            indent: Math.max(0, p.lines[0].x0 - left),
            lines: p.lines,
        };
    });
}

/**
 * Pecah baris menjadi sel tabel berdasarkan celah horizontal, lalu sejajarkan
 * kolom antar baris dengan mengelompokkan posisi x awal sel.
 */
export function toTable(lines, { gapFactor = 1.2 } = {}) {
    const rows = lines.map((l) => {
        const cells = [];
        let cur = null;
        for (const it of l.items) {
            if (cur && it.x - cur.x1 <= it.size * gapFactor) {
                cur.items.push(it);
                cur.x1 = Math.max(cur.x1, it.x + it.w);
            } else {
                cur = { x0: it.x, x1: it.x + it.w, items: [it] };
                cells.push(cur);
            }
        }
        for (const c of cells) c.text = joinItems(c.items, { tabGap: 99 }).trim();
        return { y: l.y, cells: cells.filter((c) => c.text) };
    });

    // Kelompokkan posisi kolom
    const xs = rows.flatMap((r) => r.cells.map((c) => c.x0)).sort((a, b) => a - b);
    const cols = [];
    for (const x of xs) {
        const last = cols[cols.length - 1];
        if (last && x - last.max < 12) {
            last.max = x;
            last.n++;
        } else cols.push({ min: x, max: x, n: 1 });
    }
    const colOf = (x) => {
        let best = 0;
        let d = Infinity;
        cols.forEach((c, i) => {
            const dd = x < c.min ? c.min - x : x > c.max ? x - c.max : 0;
            if (dd < d) [best, d] = [i, dd];
        });
        return best;
    };
    return rows.map((r) => {
        const arr = new Array(cols.length).fill('');
        for (const c of r.cells) {
            const k = colOf(c.x0);
            arr[k] = arr[k] ? arr[k] + ' ' + c.text : c.text;
        }
        return arr;
    });
}
