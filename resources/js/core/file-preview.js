/**
 * Pratinjau file sebelum diproses: thumbnail di daftar file (PDF halaman 1, foto termasuk HEIC)
 * dan jendela pratinjau besar (semua halaman PDF / foto utuh). Semua dibuat di browser.
 */
import { el, readBytes, formatBytes } from './util.js';

const PDF = /\.pdf$/i;
const IMG = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

export function canPreview(file) {
    return PDF.test(file.name) || IMG.test(file.name) || /^image\//.test(file.type);
}

// Satu antrean agar 50 file tidak dirender bersamaan (memori HP)
let queue = Promise.resolve();
function enqueue(job) {
    const p = queue.then(job, job);
    queue = p.catch(() => {});
    return p;
}

async function imageThumb(file, size) {
    if (/\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)) {
        const { decodeImage } = await import('./image.js');
        const bmp = await decodeImage(file);
        try {
            return { canvas: fit(bmp, size), info: `${bmp.width}×${bmp.height} px` };
        } finally {
            bmp.close?.();
        }
    }
    const full = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const info = `${full.width}×${full.height} px`;
    try {
        return { canvas: fit(full, size), info };
    } finally {
        full.close?.();
    }
}

function fit(src, size) {
    const dpr = window.devicePixelRatio || 1;
    const s = Math.min(1, (size * dpr) / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * s));
    c.height = Math.max(1, Math.round(src.height * s));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
}

async function pdfThumb(file, size) {
    const { openPdf, renderPage } = await import('./pdfjs.js');
    const bytes = await readBytes(file);
    const doc = await openPdf(bytes);
    try {
        const page = await doc.getPage(1);
        const vp = page.getViewport({ scale: 1 });
        const dpr = window.devicePixelRatio || 1;
        const { canvas } = await renderPage(page, (size * dpr) / Math.max(vp.width, vp.height));
        page.cleanup();
        return { canvas, info: `${doc.numPages} halaman` };
    } finally {
        doc.destroy();
    }
}

/**
 * Isi `slot` dengan thumbnail file dan `infoEl` dengan keterangan singkat (jumlah halaman / ukuran piksel).
 * isStale() → true bila daftar file sudah berubah (hasil dibuang). Resolve false bila file tak bisa dipratinjau.
 */
export function fillThumb(file, slot, infoEl, isStale, size = 56) {
    return enqueue(async () => {
        if (isStale()) return;
        try {
            const { canvas, info } = PDF.test(file.name) ? await pdfThumb(file, size) : await imageThumb(file, size);
            if (isStale()) return;
            canvas.className = 'max-h-full max-w-full rounded-sm object-contain';
            canvas.setAttribute('aria-hidden', 'true');
            slot.replaceChildren(canvas);
            if (infoEl) infoEl.textContent = info;
            return true;
        } catch (err) {
            if (isStale()) return;
            const locked = /password/i.test(err?.message || '');
            slot.replaceChildren(el('span text-[10px] font-semibold leading-tight text-center ' + (locked ? 'text-warn' : 'text-bad'), locked ? 'Terkunci' : 'Tidak terbaca'));
            if (infoEl) infoEl.textContent = locked ? 'PDF berpassword' : 'Pratinjau tidak tersedia';
            return false;
        }
    });
}

/** Jendela pratinjau besar. PDF: halaman dirender saat digulir (hemat memori). */
export async function openPreview(file) {
    const body = el('div flex flex-col items-center gap-4 overflow-auto p-4 sm:p-6', { style: 'max-height:calc(100vh - 140px)' });
    const close = el('button btn-ghost btn-sm', { type: 'button' }, 'Tutup');
    const meta = el('span text-xs text-muted', formatBytes(file.size));
    const dialog = el('dialog file-preview m-auto w-[min(960px,calc(100vw-24px))] max-w-none rounded-lg border border-line bg-canvas p-0 shadow-xl backdrop:bg-black/50', { 'aria-label': `Pratinjau ${file.name}` },
        el('div flex items-center gap-3 border-b border-line bg-white px-4 py-3',
            el('div min-w-0 flex-1',
                el('p truncate text-sm font-semibold', { title: file.name }, file.name),
                meta),
            close),
        body,
    );
    const observers = [];
    const urls = [];
    let doc = null;
    const done = () => {
        observers.forEach((o) => o.disconnect());
        urls.forEach((u) => URL.revokeObjectURL(u));
        doc?.destroy();
        dialog.remove();
    };
    close.onclick = () => dialog.close();
    dialog.addEventListener('close', done);
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close(); // klik di luar kotak
    });
    document.body.append(dialog);
    dialog.showModal();
    body.append(el('p text-sm text-muted', 'Memuat pratinjau…'));

    try {
        if (PDF.test(file.name)) {
            const { openPdf, renderPage } = await import('./pdfjs.js');
            doc = await openPdf(await readBytes(file));
            if (!dialog.open) return;
            meta.textContent = `${doc.numPages} halaman · ${formatBytes(file.size)}`;
            body.replaceChildren();
            const width = Math.min(820, body.clientWidth - 32);
            const io = new IntersectionObserver((entries) => {
                for (const en of entries) {
                    if (!en.isIntersecting || en.target.dataset.done) continue;
                    en.target.dataset.done = '1';
                    const n = Number(en.target.dataset.page);
                    enqueue(async () => {
                        if (!dialog.open) return;
                        const page = await doc.getPage(n);
                        const vp = page.getViewport({ scale: 1 });
                        const { canvas } = await renderPage(page, (width * (window.devicePixelRatio || 1)) / vp.width);
                        page.cleanup();
                        canvas.style.width = '100%';
                        canvas.className = 'block';
                        en.target.querySelector('[data-slot]').replaceChildren(canvas);
                    }).catch(() => {});
                }
            }, { root: body, rootMargin: '600px 0px' });
            observers.push(io);
            const first = await doc.getPage(1);
            const ratio = first.getViewport({ scale: 1 }).height / first.getViewport({ scale: 1 }).width;
            for (let i = 1; i <= doc.numPages; i++) {
                const box = el('figure m-0 w-full', { style: `max-width:${width}px`, dataset: { page: i } },
                    el('div bg-white shadow-sm ring-1 ring-line', { dataset: { slot: '' }, style: `aspect-ratio:1/${ratio.toFixed(4)}` }),
                    el('figcaption mt-1 text-center text-xs text-muted', `Halaman ${i}`));
                body.append(box);
                io.observe(box);
            }
        } else {
            let blob = file;
            if (/\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)) {
                const { decodeImage } = await import('./image.js');
                const bmp = await decodeImage(file);
                const c = fit(bmp, 1600);
                meta.textContent = `${bmp.width}×${bmp.height} px · ${formatBytes(file.size)}`;
                bmp.close?.();
                blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
            }
            const url = URL.createObjectURL(blob);
            urls.push(url);
            const img = el('img max-w-full rounded bg-white object-contain shadow-sm', { src: url, alt: `Pratinjau ${file.name}`, style: 'max-height:calc(100vh - 190px)' });
            img.onload = () => {
                if (blob === file) meta.textContent = `${img.naturalWidth}×${img.naturalHeight} px · ${formatBytes(file.size)}`;
            };
            body.replaceChildren(img);
        }
    } catch (err) {
        const locked = /password/i.test(err?.message || '');
        body.replaceChildren(el('p text-sm text-muted', locked
            ? 'PDF ini dilindungi password, jadi isinya tidak bisa ditampilkan sebelum kuncinya dibuka.'
            : 'Pratinjau tidak tersedia. File mungkin rusak atau formatnya tidak didukung browser ini.'));
    }
}
