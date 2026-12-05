import { diffArrays } from 'diff';
import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, readBytes, baseName, MIME, canvasToBlob, nextFrame } from '../core/util.js';
import { openPdf, renderPage } from '../core/pdfjs.js';
import { pdfTools } from '../core/pdf-worker-client.js';

const CONTEXT = 8; // kata sebelum/sesudah perubahan yang ikut ditampilkan
const MAX_SHOWN = 150;

/** Kata-kata per dokumen beserta nomor halamannya. */
async function wordsOf(doc, progress, from, span) {
    const words = [];
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        page.cleanup();
        const text = tc.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('');
        for (const w of text.split(/\s+/).filter(Boolean)) {
            words.push(w);
            pages.push(i);
        }
        progress(from + span * (i / doc.numPages), `Membaca teks halaman ${i}/${doc.numPages}…`);
    }
    return { words, pages };
}

/** Diff seluruh dokumen; bila terlalu lama (dokumen sangat beda/besar), per halaman. */
function diffWords(A, B) {
    const whole = diffArrays(A.words, B.words, { timeout: 8000 });
    if (whole) return whole;
    const parts = [];
    const pa = Math.max(...A.pages, 0);
    const pb = Math.max(...B.pages, 0);
    for (let p = 1; p <= Math.max(pa, pb); p++) {
        const a = A.words.filter((_, i) => A.pages[i] === p);
        const b = B.words.filter((_, i) => B.pages[i] === p);
        parts.push(...(diffArrays(a, b, { timeout: 2000 }) || [{ removed: true, value: a }, { added: true, value: b }]));
    }
    return parts;
}

/** Kelompokkan perubahan menjadi potongan berkonteks, lengkap dengan nomor halaman. */
function toHunks(parts, A, B) {
    const hunks = [];
    let ia = 0;
    let ib = 0;
    let cur = null;
    const close = () => {
        if (cur) hunks.push(cur);
        cur = null;
    };
    parts.forEach((part, idx) => {
        const n = part.value.length;
        if (!part.added && !part.removed) {
            const words = part.value;
            if (cur) {
                if (words.length > CONTEXT * 2 || idx === parts.length - 1) {
                    cur.segs.push({ t: 'same', text: words.slice(0, CONTEXT).join(' ') + (words.length > CONTEXT ? ' …' : '') });
                    close();
                } else cur.segs.push({ t: 'same', text: words.join(' ') });
            }
            ia += n;
            ib += n;
            return;
        }
        if (!cur) {
            const prev = parts[idx - 1];
            const ctx = prev && !prev.added && !prev.removed ? prev.value.slice(-CONTEXT) : [];
            cur = {
                pageA: A.pages[Math.min(ia, A.pages.length - 1)] || 1,
                pageB: B.pages[Math.min(ib, B.pages.length - 1)] || 1,
                segs: ctx.length ? [{ t: 'same', text: (prev.value.length > CONTEXT ? '… ' : '') + ctx.join(' ') }] : [],
                add: 0,
                del: 0,
            };
        }
        if (part.added) {
            cur.segs.push({ t: 'add', text: part.value.join(' ') });
            cur.add += n;
            ib += n;
        } else {
            cur.segs.push({ t: 'del', text: part.value.join(' ') });
            cur.del += n;
            ia += n;
        }
    });
    close();
    return hunks;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function reportHtml(nameA, nameB, hunks, stats) {
    const body = hunks.map((h) => `<section><h2>Halaman ${h.pageA} (lama) → ${h.pageB} (baru)</h2><p>${h.segs
        .map((s) => (s.t === 'add' ? `<ins>${esc(s.text)}</ins>` : s.t === 'del' ? `<del>${esc(s.text)}</del>` : esc(s.text)))
        .join(' ')}</p></section>`).join('\n');
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Perbandingan PDF</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:22px}h2{font-size:14px;color:#555;margin:0 0 4px}section{border:1px solid #ddd;border-radius:8px;padding:12px 14px;margin:12px 0}ins{background:#dcfce7;color:#14532d;text-decoration:none;padding:0 2px;border-radius:3px}del{background:#fee2e2;color:#7f1d1d;padding:0 2px;border-radius:3px}</style></head>
<body><h1>Perbandingan PDF</h1><p><b>Lama:</b> ${esc(nameA)}<br><b>Baru:</b> ${esc(nameB)}<br>${stats.add} kata ditambah, ${stats.del} kata dihapus, di ${hunks.length} tempat.</p>
<p><del>merah dicoret</del> = ada di versi lama, hilang di versi baru · <ins>hijau</ins> = baru ditambahkan</p>
${body || '<p>Tidak ada perbedaan teks.</p>'}
<p style="color:#777;font-size:12px">Dibuat di browser oleh TheSolutionID-Tools.</p></body></html>`;
}

function hunkView(h) {
    return el('li px-4 py-3',
        el('p mb-1 text-xs font-semibold text-muted', `Halaman ${h.pageA} (lama) → ${h.pageB} (baru)`),
        el('p text-sm leading-relaxed', h.segs.map((s) =>
            s.t === 'add' ? el('ins rounded bg-ok-soft px-0.5 text-ok no-underline', s.text)
                : s.t === 'del' ? el('del rounded bg-bad-soft px-0.5 text-bad', s.text)
                    : ` ${s.text} `)),
    );
}

async function compareText(fa, fb, progress) {
    const [da, db] = [await openPdf(await readBytes(fa)), await openPdf(await readBytes(fb))];
    try {
        const A = await wordsOf(da, progress, 0.05, 0.35);
        const B = await wordsOf(db, progress, 0.4, 0.35);
        if (!A.words.length && !B.words.length) {
            throw new UserError('Kedua PDF tidak berisi teks (hasil scan/gambar).', { hint: 'Pilih mode "Tampilan" untuk membandingkan gambarnya, atau jalankan OCR dulu.' });
        }
        progress(0.8, 'Mencari perbedaan…');
        await nextFrame();
        const hunks = toHunks(diffWords(A, B), A, B);
        const stats = hunks.reduce((s, h) => ({ add: s.add + h.add, del: s.del + h.del }), { add: 0, del: 0 });
        const html = reportHtml(fa.name, fb.name, hunks, stats);
        const summary = hunks.length
            ? `${hunks.length} perbedaan: ${stats.add} kata ditambah, ${stats.del} kata dihapus.`
            : 'Teks kedua PDF sama persis.';
        const view = hunks.length
            ? el('div',
                el('p mb-2 text-xs text-muted', el('del rounded bg-bad-soft px-1 text-bad', 'merah dicoret'), ' = hilang dari versi baru · ',
                    el('ins rounded bg-ok-soft px-1 text-ok no-underline', 'hijau'), ' = ditambahkan'),
                el('ul max-h-[32rem] divide-y divide-line overflow-auto rounded border border-line', hunks.slice(0, MAX_SHOWN).map(hunkView)),
                hunks.length > MAX_SHOWN ? el('p mt-2 text-xs text-muted', `Menampilkan ${MAX_SHOWN} dari ${hunks.length}. Semua perbedaan ada di laporan yang diunduh.`) : null)
            : null;
        return [{
            blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
            name: `perbandingan-${baseName(fa.name)}-vs-${baseName(fb.name)}.html`,
            note: el('p text-sm font-semibold', summary),
            preview: view,
            logMessage: summary,
        }];
    } finally {
        da.destroy();
        db.destroy();
    }
}

/** Beda piksel: merah = hilang di versi baru, hijau = baru muncul, sisanya versi baru dipudarkan. */
function pixelDiff(ca, cb) {
    const W = ca.width;
    const H = ca.height;
    const b2 = document.createElement('canvas');
    b2.width = W;
    b2.height = H;
    const ctxB = b2.getContext('2d', { willReadFrequently: true });
    ctxB.fillStyle = '#fff';
    ctxB.fillRect(0, 0, W, H);
    if (cb) ctxB.drawImage(cb, 0, 0, W, H);
    const a = ca.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
    const b = ctxB.getImageData(0, 0, W, H);
    const out = ctxB.createImageData(W, H);
    let changed = 0;
    for (let i = 0; i < a.data.length; i += 4) {
        const la = 0.299 * a.data[i] + 0.587 * a.data[i + 1] + 0.114 * a.data[i + 2];
        const lb = 0.299 * b.data[i] + 0.587 * b.data[i + 1] + 0.114 * b.data[i + 2];
        const d = la - lb;
        if (Math.abs(d) > 70) {
            changed++;
            if (d > 0) [out.data[i], out.data[i + 1], out.data[i + 2]] = [22, 163, 74]; // lebih gelap di baru: ditambah
            else [out.data[i], out.data[i + 1], out.data[i + 2]] = [220, 38, 38]; // hilang di baru
        } else {
            const g = 255 - (255 - lb) * 0.3;
            out.data[i] = out.data[i + 1] = out.data[i + 2] = g;
        }
        out.data[i + 3] = 255;
    }
    ctxB.putImageData(out, 0, 0);
    return { canvas: b2, ratio: changed / (W * H) };
}

async function compareVisual(fa, fb, progress) {
    const [da, db] = [await openPdf(await readBytes(fa)), await openPdf(await readBytes(fb))];
    try {
        const n = Math.max(da.numPages, db.numPages);
        const images = [];
        const changedPages = [];
        const thumbs = [];
        for (let i = 1; i <= n; i++) {
            progress(0.05 + 0.8 * (i / n), `Membandingkan halaman ${i}/${n}…`);
            const pa = i <= da.numPages ? await da.getPage(i) : null;
            const pb = i <= db.numPages ? await db.getPage(i) : null;
            const ref = pa || pb;
            const scale = 1100 / ref.getViewport({ scale: 1 }).width;
            const ra = pa ? (await renderPage(pa, scale)).canvas : null;
            const rb = pb ? (await renderPage(pb, scale)).canvas : null;
            pa?.cleanup();
            pb?.cleanup();
            let base = ra;
            if (!base) {
                base = document.createElement('canvas');
                base.width = rb.width;
                base.height = rb.height;
                const x = base.getContext('2d');
                x.fillStyle = '#fff';
                x.fillRect(0, 0, base.width, base.height);
            }
            const { canvas, ratio } = pixelDiff(base, rb);
            if (ra) ra.width = 0;
            if (rb) rb.width = 0;
            base.width = 0;
            if (ratio > 0.0004 || !pa || !pb) {
                const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
                images.push({ bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpg', width: canvas.width, height: canvas.height });
                changedPages.push(!pa ? `${i} (hanya di versi baru)` : !pb ? `${i} (hanya di versi lama)` : String(i));
                if (thumbs.length < 3) thumbs.push(URL.createObjectURL(blob));
            }
            canvas.width = 0;
            await nextFrame();
        }
        if (!images.length) {
            return [{ name: 'Tidak ada perbedaan tampilan', note: `Semua ${n} halaman terlihat sama.`, status: 'success' }];
        }
        progress(0.9, 'Membuat PDF hasil…');
        const out = await pdfTools().call('imagesToPdf', { images, size: 'fit', orientation: 'auto', margin: 0 });
        return [{
            blob: new Blob([out], { type: MIME.pdf }),
            name: `beda-tampilan-${baseName(fa.name)}-vs-${baseName(fb.name)}.pdf`,
            note: `Berbeda di halaman ${changedPages.join(', ')} dari ${n}. Merah = hilang di versi baru, hijau = baru muncul.`,
            preview: el('div flex flex-wrap gap-2', thumbs.map((u) => el('img max-h-64 rounded border border-line', { src: u, alt: 'Halaman yang berbeda' }))),
            dispose: () => thumbs.forEach((u) => URL.revokeObjectURL(u)),
            logMessage: `${changedPages.length} halaman berbeda`,
        }];
    } finally {
        da.destroy();
        db.destroy();
    }
}

export default function (root) {
    mountTool(root, {
        slug: 'bandingkan-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'Dua PDF: versi lama dan versi baru',
        multiple: true,
        ownFileList: true,
        runLabel: 'Bandingkan',
        memoryFactor: 8,

        workspace(container, api) {
            const files = api.files.slice(0, 2);
            container.append(el('ul card divide-y divide-line',
                files.map((f, i) => el('li flex items-center gap-3 px-4 py-3 text-sm',
                    el('span w-16 shrink-0 rounded bg-canvas py-0.5 text-center text-xs font-semibold text-slate', i === 0 ? 'Lama' : 'Baru'),
                    el('span min-w-0 flex-1 truncate font-medium', { title: f.name }, f.name),
                    el('button btn-ghost btn-sm', { type: 'button', 'aria-label': `Hapus ${f.name}`, onclick: () => api.setFiles(files.filter((_, k) => k !== i)) }, 'Hapus'),
                ))),
            files.length === 2
                ? el('button btn-ghost btn-sm mt-2', { type: 'button', onclick: () => api.setFiles([files[1], files[0]]) }, '⇅ Tukar lama & baru')
                : el('p mt-2 text-sm text-warn', 'Tambahkan satu PDF lagi untuk dibandingkan.'));
            if (api.files.length > 2) api.setFiles(files);
        },

        options: () =>
            el('div space-y-2',
                field('Bandingkan', seg('mode', [['teks', 'Teks'], ['tampilan', 'Tampilan']], 'teks')),
                el('p text-sm text-muted', 'Teks: daftar kata yang ditambah/dihapus, cocok untuk kontrak dan surat. Tampilan: tandai perbedaan visual per halaman, cocok untuk hasil scan, gambar, dan tata letak.'),
            ),

        validate(files) {
            if (files.length !== 2) throw new UserError('Pilih tepat dua PDF: versi lama dan versi baru.');
        },

        run({ files, opts, progress }) {
            return opts.mode === 'tampilan' ? compareVisual(files[0], files[1], progress) : compareText(files[0], files[1], progress);
        },
    });
}
