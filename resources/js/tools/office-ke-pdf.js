import JSZip from 'jszip';
import { mountTool, UserError } from '../core/shell.js';
import { el, seg, field, baseName, extOf } from '../core/util.js';

/*
 * Word/Excel/PowerPoint → PDF di browser.
 * Dokumen dirender ke HTML di iframe terisolasi, lalu dicetak dengan mesin cetak
 * browser ("Simpan sebagai PDF"). Teks tetap berupa teks (bisa dicari & tajam).
 */
export default function (root) {
    const stage = el('section hidden mt-4 card p-4');
    let current = null;

    mountTool(root, {
        slug: 'office-ke-pdf',
        accept: '.docx,.xlsx,.pptx',
        exts: ['docx', 'xlsx', 'pptx'],
        acceptLabel: 'DOCX, XLSX, PPTX',
        runLabel: 'Konversi',
        memoryFactor: 10,
        notice:
            'Format lama (.doc, .xls, .ppt) perlu disimpan ulang sebagai .docx/.xlsx/.pptx. ' +
            'Kemiripan layout bergantung pada font yang terpasang di perangkat; grafik & SmartArt PowerPoint belum didukung.',

        options: (api) => {
            const ext = extOf(api.files[0]?.name || '');
            if (ext === 'xlsx') {
                return el('div grid gap-5 md:grid-cols-3',
                    field('Orientasi', seg('orientation', [['auto', 'Otomatis'], ['portrait', 'Potret'], ['landscape', 'Lanskap']], 'auto')),
                    field('Ukuran kertas', seg('paper', [['A4', 'A4'], ['letter', 'Letter'], ['legal', 'Legal']], 'A4')),
                    el('div space-y-2 pt-6',
                        el('label check', el('input', { type: 'checkbox', name: 'fit', checked: true }), el('span', 'Muatkan lebar tabel ke halaman')),
                        el('label check', el('input', { type: 'checkbox', name: 'grid' }), el('span', 'Cetak garis bantu sel')),
                    ),
                );
            }
            return el('p text-sm text-muted',
                ext === 'pptx'
                    ? 'Setiap slide menjadi satu halaman PDF dengan ukuran slide aslinya.'
                    : 'Ukuran kertas & margin mengikuti pengaturan dokumen Word.');
        },

        async run({ file, opts, progress }) {
            current?.dispose();
            current = null;
            const ext = extOf(file.name);
            const buf = await file.arrayBuffer();
            progress(0.1, 'Membaca dokumen…');

            stage.innerHTML = '';
            stage.classList.remove('hidden');
            // sandbox tanpa allow-scripts: skrip/tautan javascript: di dokumen tidak bisa berjalan.
            // allow-same-origin agar halaman ini bisa mengisi & mencetak iframe; allow-modals untuk dialog cetak.
            const iframe = el('iframe office-preview', {
                title: 'Pratinjau dokumen',
                sandbox: 'allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox',
            });
            stage.append(
                el('div mb-3 flex items-center justify-between gap-2',
                    el('h2 text-sm font-semibold', 'Pratinjau'),
                    el('span text-xs text-muted', 'Inilah yang akan tersimpan ke PDF')),
                iframe,
            );
            const doc = await prepareFrame(iframe, baseName(file.name));
            progress(0.25, 'Merender dokumen…');

            let render;
            try {
                if (ext === 'docx') render = await renderDocxInto(doc, buf);
                else if (ext === 'xlsx') render = await renderXlsxInto(doc, buf, opts);
                else if (ext === 'pptx') render = await renderPptxInto(doc, buf, iframe);
                else throw new UserError('Format tidak didukung.');
                neutralizeLinks(doc);
            } catch (err) {
                stage.classList.add('hidden');
                stage.innerHTML = '';
                if (/zip|central directory|Corrupted|end of data/i.test(err?.message || '')) {
                    throw new UserError('File rusak, terenkripsi (berpassword), atau bukan format Office modern.', {
                        hint: 'File Office berpassword harus dibuka kuncinya dulu. Format lama (.doc/.xls/.ppt) harus disimpan ulang sebagai .docx/.xlsx/.pptx.',
                    });
                }
                throw err;
            }

            progress(0.85, 'Menunggu gambar & font…');
            await waitAssets(doc);

            const printBtn = el('button btn-primary btn-sm', {
                type: 'button',
                onclick: () => {
                    iframe.contentWindow.focus();
                    iframe.contentWindow.print();
                },
            }, 'Simpan sebagai PDF');

            current = {
                dispose() {
                    render.dispose?.();
                    stage.innerHTML = '';
                    stage.classList.add('hidden');
                },
            };

            const note = el('div space-y-1 text-sm text-muted',
                el('p', 'Klik "Simpan sebagai PDF", lalu pada jendela cetak pilih tujuan ',
                    el('strong text-ink', 'Simpan sebagai PDF / Save as PDF'),
                    '. Biarkan margin "Default" dan aktifkan "Grafik latar belakang" bila ada warna latar.'),
                render.summary ? el('p', { class: render.ok === false ? 'text-warn' : 'text-ok' }, render.summary) : null,
            );

            return [{
                name: `${baseName(file.name)}.pdf`,
                actions: [printBtn],
                note,
                logMessage: render.summary || null,
                dispose: () => current?.dispose(),
            }];
        },
    });

    root.append(stage);
}

/** Tautan dari dokumen: hanya http(s)/mailto/anchor, dibuka di tab baru. Selain itu dibuang. */
function neutralizeLinks(doc) {
    for (const a of doc.querySelectorAll('a[href], area[href]')) {
        const href = a.getAttribute('href') || '';
        if (href.startsWith('#')) continue;
        let ok = false;
        try {
            ok = ['http:', 'https:', 'mailto:'].includes(new URL(href, 'https://x.invalid/').protocol);
        } catch {
            ok = false;
        }
        if (!ok) {
            a.removeAttribute('href');
            continue;
        }
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
    }
    for (const n of doc.querySelectorAll('script, object, embed, iframe, form, base, meta[http-equiv]')) n.remove();
}

async function prepareFrame(iframe, title) {
    await new Promise((resolve) => {
        iframe.addEventListener('load', resolve, { once: true });
        iframe.srcdoc = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title></title></head><body></body></html>`;
    });
    const doc = iframe.contentDocument;
    doc.title = title;
    const base = doc.createElement('style');
    base.textContent = `
        html, body { margin: 0; padding: 0; }
        * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media screen { body { background: #e9e9ec; padding: 16px; } }
    `;
    doc.head.append(base);
    return doc;
}

function addStyle(doc, css) {
    const s = doc.createElement('style');
    s.textContent = css;
    doc.head.append(s);
}

async function waitAssets(doc) {
    const imgs = [...doc.images].filter((i) => !i.complete);
    await Promise.race([
        Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))),
        new Promise((r) => setTimeout(r, 8000)),
    ]);
    try {
        await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 5000))]);
    } catch {
        /* abaikan */
    }
}

// ---------------- DOCX ----------------
async function renderDocxInto(doc, buf) {
    const { renderAsync } = await import('docx-preview');
    const wrap = doc.createElement('div');
    doc.body.append(wrap);
    await renderAsync(buf, wrap, doc.head, {
        className: 'docx',
        inWrapper: true,
        hideWrapperOnPrint: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        ignoreLastRenderedPageBreak: false,
        experimental: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
        useBase64URL: true,
        renderChanges: false,
        renderComments: false,
    });

    const first = doc.querySelector('section.docx');
    const w = first?.style.width || '595.3pt';
    const h = first?.style.minHeight || first?.style.height || '841.9pt';
    addStyle(doc, `
        @page { size: ${w} ${h}; margin: 0; }
        @media screen { .docx-wrapper { padding: 0 !important; background: transparent !important; } }
        @media print {
            body { background: none; }
            .docx-wrapper { padding: 0 !important; background: none !important; display: block !important; }
            section.docx { margin: 0 !important; box-shadow: none !important; break-after: page; page-break-after: always; }
            section.docx:last-of-type { break-after: auto; page-break-after: auto; }
        }
    `);

    // Kriteria penerimaan PRD: tidak ada teks yang hilang
    const check = await verifyDocxText(buf, doc.body.textContent || '');
    return {
        summary: check.ok
            ? `Pemeriksaan teks: semua ${check.total.toLocaleString('id-ID')} karakter teks dokumen tampil.`
            : `Pemeriksaan teks: ${check.missing.toLocaleString('id-ID')} dari ${check.total.toLocaleString('id-ID')} karakter tidak tampil (mis. teks tersembunyi, kotak teks, atau equation).`,
        ok: check.ok,
    };
}

/** Bandingkan teks w:t di document.xml dengan teks yang dirender (urut, abaikan spasi). */
async function verifyDocxText(buf, rendered) {
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file('word/document.xml')?.async('string');
    if (!xml) return { ok: true, total: 0, missing: 0 };
    const d = new DOMParser().parseFromString(xml, 'application/xml');
    const parts = [];
    for (const t of d.getElementsByTagName('w:t')) {
        // abaikan teks di dalam w:del (revisi terhapus)
        let p = t.parentNode;
        let deleted = false;
        while (p && p.nodeName !== 'w:body') {
            if (p.nodeName === 'w:del') {
                deleted = true;
                break;
            }
            p = p.parentNode;
        }
        if (!deleted) parts.push(t.textContent);
    }
    const src = parts.join('').replace(/\s+/g, '');
    const out = rendered.replace(/\s+/g, '');
    // pencocokan subsekuens: setiap karakter sumber harus muncul berurutan
    let j = 0;
    let matched = 0;
    for (let i = 0; i < src.length; i++) {
        const k = out.indexOf(src[i], j);
        if (k === -1) continue;
        matched++;
        j = k + 1;
    }
    return { ok: matched === src.length, total: src.length, missing: src.length - matched };
}

// ---------------- XLSX ----------------
async function renderXlsxInto(doc, buf, opts) {
    const { renderXlsx, XLSX_CSS } = await import('../core/office/xlsx.js');
    const { node, count } = await renderXlsx(buf, doc);
    doc.body.append(node);
    if (opts.grid) doc.body.classList.add('grid');

    const paper = { A4: [210, 297], letter: [215.9, 279.4], legal: [215.9, 355.6] }[opts.paper || 'A4'];
    const marginMm = 10;
    const toPt = (mm) => (mm * 72) / 25.4;
    const widths = [...node.children].map((s) => Number(s.dataset.width || 0));
    const portraitW = toPt(paper[0] - 2 * marginMm);
    const landscape = opts.orientation === 'landscape' || (opts.orientation === 'auto' && Math.max(...widths) > portraitW * 1.02);
    const printable = toPt((landscape ? paper[1] : paper[0]) - 2 * marginMm);
    if (opts.fit) {
        [...node.children].forEach((s, i) => {
            if (widths[i] > printable) s.style.zoom = String(printable / widths[i]);
        });
    }
    addStyle(doc, `
        ${XLSX_CSS}
        @page { size: ${opts.paper || 'A4'} ${landscape ? 'landscape' : 'portrait'}; margin: ${marginMm}mm; }
        @media screen { .xlsx-sheet { background: #fff; padding: 10mm; margin: 0 auto 16px; width: max-content; max-width: none; box-shadow: 0 1px 4px rgba(0,0,0,.15); } }
    `);
    return { summary: `${count} sheet, ${landscape ? 'lanskap' : 'potret'}.` };
}

// ---------------- PPTX ----------------
async function renderPptxInto(doc, buf, iframe) {
    const { renderPptx } = await import('../core/office/pptx.js');
    const deck = await renderPptx(buf, doc);
    if (!deck.count) throw new UserError('Presentasi tidak berisi slide yang bisa ditampilkan.');
    doc.body.append(deck.node);
    const screenZoom = Math.min(1, (iframe.clientWidth - 40) / ((deck.width * 4) / 3));
    addStyle(doc, `
        @page { size: ${deck.width}pt ${deck.height}pt; margin: 0; }
        .pptx-slide { position: relative; overflow: hidden; box-sizing: border-box; break-after: page; page-break-after: always;
            font-family: Calibri, Arial, sans-serif; }
        .pptx-slide:last-child { break-after: auto; page-break-after: auto; }
        .pptx-slide p { margin: 0; }
        .pptx-slide img { display: block; }
        @media screen { .pptx-slide { margin: 0 auto 16px; box-shadow: 0 1px 4px rgba(0,0,0,.2); zoom: ${screenZoom.toFixed(3)}; } }
    `);
    return { summary: `${deck.count} slide.`, dispose: deck.dispose };
}
