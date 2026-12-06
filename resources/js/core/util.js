export function formatBytes(bytes) {
    if (bytes == null || isNaN(bytes)) return '–';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let v = bytes;
    while (v >= 1024 && i < units.length - 1) {
        v /= 1024;
        i++;
    }
    return (i === 0 ? v : v.toLocaleString('id-ID', { maximumFractionDigits: 1 })) + ' ' + units[i];
}

export function percent(n, digits = 1) {
    return n.toLocaleString('id-ID', { maximumFractionDigits: digits, minimumFractionDigits: 0 }) + '%';
}

/** Elemen DOM kecil: el('div card p-4', {onclick}, child1, 'teks') — kata pertama = tag, sisanya class. */
export function el(spec, attrs = {}, ...children) {
    const [tag, ...classes] = spec.trim().split(/\s+/);
    const node = document.createElement(tag || 'div');
    if (classes.length) node.className = classes.join(' ');
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
        children.unshift(attrs);
        attrs = {};
    }
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'class') node.className += ' ' + v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k in node && typeof v !== 'string') node[k] = v;
        else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) {
        if (c == null || c === false) continue;
        node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
}

export function baseName(name) {
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(0, i) : name;
}

export function extOf(name) {
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export async function readBytes(file) {
    return new Uint8Array(await file.arrayBuffer());
}

export function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Beri kesempatan browser menggambar ulang UI di antara pekerjaan berat. */
export function nextFrame() {
    return new Promise((r) => setTimeout(r, 0));
}

export const MIME = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain;charset=utf-8',
    zip: 'application/zip',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
};

export function canvasToBlob(canvas, type = 'image/png', quality) {
    if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality });
    return new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar (memori tidak cukup?)'))), type, quality),
    );
}

/** Parse "1-3, 5, 8-" menjadi indeks halaman 0-based. */
export function parseRanges(text, pageCount) {
    const out = new Set();
    for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
        const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
        if (m) {
            const a = m[1] ? parseInt(m[1], 10) : 1;
            const b = m[2] ? parseInt(m[2], 10) : pageCount;
            for (let i = Math.max(1, a); i <= Math.min(pageCount, b); i++) out.add(i - 1);
        } else if (/^\d+$/.test(part)) {
            const n = parseInt(part, 10);
            if (n >= 1 && n <= pageCount) out.add(n - 1);
        } else {
            throw new Error(`Format halaman "${part}" tidak dikenali. Contoh: 1-3, 5, 8-10`);
        }
    }
    return [...out].sort((a, b) => a - b);
}

export function rangesToText(indices) {
    const nums = [...indices].sort((a, b) => a - b).map((i) => i + 1);
    const parts = [];
    for (let i = 0; i < nums.length; i++) {
        let j = i;
        while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
        parts.push(i === j ? `${nums[i]}` : `${nums[i]}-${nums[j]}`);
        i = j;
    }
    return parts.join(', ');
}

/** Opsi radio bersegmen: seg('level', [['tinggi','Kualitas tinggi'], ...], 'seimbang') */
export function seg(name, options, value) {
    return el(
        'div seg',
        { role: 'radiogroup' },
        options.map(([v, label]) =>
            el('label', el('input', { type: 'radio', name, value: v, checked: v === value }), el('span', label)),
        ),
    );
}

export function field(label, control, hint) {
    return el('div', el('div field-label', label), control, hint ? el('p field-hint', hint) : null);
}

export function formValues(form) {
    const data = {};
    for (const node of form.querySelectorAll('input, select, textarea')) {
        if (!node.name) continue;
        if (node.type === 'radio') {
            if (node.checked) data[node.name] = node.value;
        } else if (node.type === 'checkbox') {
            if (node.name.endsWith('[]')) {
                const k = node.name.slice(0, -2);
                data[k] = data[k] || [];
                if (node.checked) data[k].push(node.value);
            } else data[node.name] = node.checked;
        } else if (node.type === 'number' || node.type === 'range') {
            data[node.name] = node.value === '' ? null : Number(node.value);
        } else data[node.name] = node.value;
    }
    return data;
}

/** Opsi "target ukuran" bersama untuk alat kompres (default: di bawah 1 MB). */
export function targetFields({ extra = [] } = {}) {
    return el('div rounded-md border border-line bg-canvas p-4 space-y-3',
        el('label check flex-wrap items-center gap-y-2 font-medium',
            el('input', { type: 'checkbox', name: 'target', checked: true }),
            el('span', 'Kecilkan sampai di bawah'),
            el('span inline-flex items-center gap-2',
                el('input input w-20 py-1', { type: 'number', name: 'targetMb', min: 0.1, step: 0.1, value: 1, 'aria-label': 'Target ukuran (MB)' }),
                el('span', 'MB'))),
        el('p text-xs text-muted',
            'Sistem mencoba beberapa pengaturan dan memilih hasil paling jelas yang masih di bawah target. ' +
            'Ada batas bawah supaya teks & gambar tetap terbaca.'),
        ...extra,
    );
}

export function targetBytes(opts) {
    // 1 MB = 1.000.000 byte: aman untuk portal yang memakai 1000 maupun 1024
    return opts.target && opts.targetMb > 0 ? Math.floor(opts.targetMb * 1000 * 1000) : null;
}
