import { mountTool, UserError } from '../core/shell.js';
import { el, seg, readBytes, baseName, MIME, canvasToBlob } from '../core/util.js';
import { openPdf, renderPage } from '../core/pdfjs.js';
import { decodeImage, bitmapToCanvas } from '../core/image.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

const DEFAULT_W = 0.28; // lebar awal tanda tangan: 28% lebar halaman (±6 cm di A4)

/** Potong kanvas ke area yang berisi tinta (alpha > 16). */
function trim(canvas) {
    const { width: W, height: H } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (data[(y * W + x) * 4 + 3] > 16) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
            }
        }
    }
    if (x1 < 0) return null;
    const pad = 4;
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(W - 1, x1 + pad);
    y1 = Math.min(H - 1, y1 + pad);
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1;
    out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
}

/** Foto tanda tangan di kertas: latar terang dibuat transparan, tinta dipertahankan. */
function removeWhite(canvas, color) {
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    const [r, g, b] = color ? [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)] : [];
    for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        // 0 di bawah 120 (tinta), naik halus sampai 200 (kertas)
        const a = l >= 200 ? 0 : l <= 120 ? 255 : Math.round(255 * (200 - l) / 80);
        d[i + 3] = Math.min(d[i + 3], a);
        if (color) [d[i], d[i + 1], d[i + 2]] = [r, g, b];
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
}

/** Bantalan gambar: pena halus dengan pointer (mouse, jari, stylus). */
function drawPad(onChange) {
    const canvas = el('canvas block w-full rounded border border-line-strong bg-white', { width: 900, height: 300, style: 'touch-action:none;cursor:crosshair;aspect-ratio:3/1' });
    const ctx = canvas.getContext('2d');
    let color = '#0b1a3a';
    let last = null;
    let dirty = false;
    const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
    };
    canvas.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        last = pos(e);
        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.arc(last.x, last.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!last) return;
        const p = pos(e);
        const speed = Math.hypot(p.x - last.x, p.y - last.y);
        ctx.strokeStyle = color;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2.5, 5.5 - speed * 0.06); // garis sedikit menipis saat cepat, seperti pena
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        last = p;
        dirty = true;
    });
    const end = () => {
        if (last && dirty) onChange();
        last = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    return {
        canvas,
        clear() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            dirty = false;
        },
        setColor(c) {
            color = c;
        },
        get empty() {
            return !dirty;
        },
    };
}

export default function (root) {
    mountTool(root, {
        slug: 'tanda-tangan-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        ownFileList: true,
        runLabel: 'Simpan PDF bertanda tangan',
        memoryFactor: 6,
        notice: 'Tanda tangan berupa gambar (seperti tanda tangan di kertas lalu dipindai), bukan tanda tangan elektronik tersertifikasi.',

        async workspace(container, api) {
            const st = api.state;
            st.doc?.destroy();
            st.placements = [];
            st.sig = null;
            st.page = 1;
            const bytes = await readBytes(api.files[0]);
            st.bytes = bytes;
            st.doc = await openPdf(bytes);

            // --- 1. Buat tanda tangan ---------------------------------------
            const pad = drawPad(() => useDrawn());
            const colorSeg = seg('sigcolor', [['#0b1a3a', 'Hitam'], ['#1d3fa8', 'Biru']], '#0b1a3a');
            colorSeg.addEventListener('change', (e) => {
                pad.setColor(e.target.value);
                if (st.sigSource === 'upload' && st.uploadCanvas) useUpload();
            });
            const upInput = el('input', { type: 'file', accept: 'image/*,.heic,.heif', class: 'sr-only' });
            const keepColor = el('input', { type: 'checkbox', checked: true });
            const sigPreview = el('div flex h-16 items-center rounded border border-dashed border-line-strong bg-canvas px-3 text-xs text-muted', 'Belum ada tanda tangan.');
            const drawPanel = el('div space-y-2', pad.canvas,
                el('div flex flex-wrap items-center gap-2',
                    el('button btn-ghost btn-sm', { type: 'button', onclick: () => { pad.clear(); setSig(null); } }, 'Hapus coretan'),
                    el('span text-xs text-muted', 'Tulis dengan mouse, jari, atau stylus.')));
            const uploadPanel = el('div hidden space-y-2',
                el('label btn-ghost btn-sm cursor-pointer', 'Pilih foto tanda tangan', upInput),
                el('label check', keepColor, el('span', 'Warnai ulang dengan warna di atas (tinta lebih rapi)')),
                el('p text-xs text-muted', 'Tanda tangan di kertas putih, difoto lurus dan terang. Latar putih dihapus otomatis.'));
            const sourceSeg = seg('sigsource', [['draw', 'Gambar'], ['upload', 'Unggah foto']], 'draw');
            sourceSeg.addEventListener('change', (e) => {
                st.sigSource = e.target.value;
                drawPanel.classList.toggle('hidden', e.target.value !== 'draw');
                uploadPanel.classList.toggle('hidden', e.target.value !== 'upload');
            });
            st.sigSource = 'draw';

            async function setSig(canvas) {
                if (st.sig) URL.revokeObjectURL(st.sig.url);
                if (!canvas) {
                    st.sig = null;
                    sigPreview.replaceChildren('Belum ada tanda tangan.');
                    renderMarks();
                    return;
                }
                const blob = await canvasToBlob(canvas, 'image/png');
                st.sig = { url: URL.createObjectURL(blob), blob, aspect: canvas.width / canvas.height };
                // Tanda tangan diganti: sesuaikan tinggi penempatan yang sudah ada agar tidak gepeng
                const r = layer.getBoundingClientRect();
                if (r.width && r.height) st.placements.forEach((p) => (p.fh = Math.min(1 - p.fy, (p.fw * r.width) / st.sig.aspect / r.height)));
                sigPreview.replaceChildren(el('img max-h-12', { src: st.sig.url, alt: 'Tanda tangan' }),
                    el('span ml-3', 'Klik di halaman untuk menempatkan.'));
                renderMarks();
            }
            function useDrawn() {
                const t = trim(pad.canvas);
                setSig(t);
            }
            async function useUpload() {
                const c = document.createElement('canvas');
                c.width = st.uploadCanvas.width;
                c.height = st.uploadCanvas.height;
                c.getContext('2d').drawImage(st.uploadCanvas, 0, 0);
                const color = keepColor.checked ? colorSeg.querySelector('input:checked').value : null;
                const t = trim(removeWhite(c, color));
                if (!t) {
                    api.showError({ message: 'Tanda tangan tidak terlihat di foto.', hint: 'Pastikan tinta gelap di atas kertas putih, foto cukup terang.' });
                    return;
                }
                api.hideError();
                setSig(t);
            }
            upInput.addEventListener('change', async () => {
                const f = upInput.files[0];
                upInput.value = '';
                if (!f) return;
                try {
                    const bmp = await decodeImage(f);
                    st.uploadCanvas = bitmapToCanvas(bmp, { maxDim: 1600 });
                    bmp.close?.();
                    await useUpload();
                } catch (err) {
                    api.showError({ message: 'Foto tidak bisa dibaca.', hint: String(err?.message || err) });
                }
            });
            keepColor.addEventListener('change', () => st.uploadCanvas && useUpload());

            // --- 2. Tempatkan di halaman --------------------------------------
            const pageCanvas = el('canvas block max-w-full');
            const layer = el('div', { style: 'position:absolute;inset:0' });
            const stage = el('div', { style: 'position:relative;display:inline-block;line-height:0;cursor:copy', class: 'shadow-panel border border-line' }, pageCanvas, layer);
            const pageLabel = el('span text-sm tabular-nums text-muted');
            const prev = el('button btn-ghost btn-sm min-w-9 text-base', { type: 'button', 'aria-label': 'Halaman sebelumnya', onclick: () => go(st.page - 1) }, '‹');
            const next = el('button btn-ghost btn-sm min-w-9 text-base', { type: 'button', 'aria-label': 'Halaman berikutnya', onclick: () => go(st.page + 1) }, '›');
            const copyAll = el('button btn-ghost btn-sm', { type: 'button', onclick: () => copyToAll() }, 'Salin ke semua halaman (paraf)');

            container.append(
                el('div card mb-4 p-4 space-y-3',
                    el('div flex flex-wrap items-center gap-3', el('h3 text-[15px] font-semibold', '1. Tanda tangan'), sourceSeg, colorSeg),
                    drawPanel, uploadPanel, sigPreview),
                el('div card p-4 space-y-3',
                    el('div flex flex-wrap items-center gap-2',
                        el('h3 mr-2 text-[15px] font-semibold', '2. Klik halaman untuk menempatkan'),
                        prev, pageLabel, next, el('span flex-1'), copyAll),
                    el('p text-xs text-muted', 'Seret untuk memindahkan, tarik titik sudut untuk mengubah ukuran, ✕ untuk menghapus.'),
                    el('div overflow-auto rounded bg-canvas p-3 text-center', stage)),
            );

            async function go(n) {
                if (n < 1 || n > st.doc.numPages) return;
                st.page = n;
                pageLabel.textContent = `Halaman ${n} / ${st.doc.numPages}`;
                prev.disabled = n === 1;
                next.disabled = n === st.doc.numPages;
                const page = await st.doc.getPage(n);
                const vp = page.getViewport({ scale: 1 });
                // Satu halaman utuh muat di layar (tinggi maks. ±75% jendela) agar mudah ditempatkan
                const maxH = Math.max(420, Math.min(860, window.innerHeight * 0.75));
                const cssW = Math.min(760, (container.clientWidth || 760) - 60, (maxH * vp.width) / vp.height);
                const dpr = window.devicePixelRatio || 1;
                await renderPage(page, (cssW * dpr) / vp.width, { canvas: pageCanvas });
                page.cleanup();
                pageCanvas.style.width = `${cssW}px`;
                renderMarks();
            }

            function renderMarks() {
                layer.replaceChildren();
                if (!st.sig) return;
                st.placements.filter((p) => p.page === st.page - 1).forEach((p) => layer.append(mark(p)));
            }

            function mark(p) {
                const box = el('div', {
                    tabindex: '0',
                    'aria-label': 'Tanda tangan. Tombol panah untuk menggeser, Delete untuk menghapus.',
                    style: `position:absolute;left:${p.fx * 100}%;top:${p.fy * 100}%;width:${p.fw * 100}%;height:${p.fh * 100}%;outline:1.5px dashed #1f6fb8;cursor:move;touch-action:none`,
                });
                const img = el('img', { src: st.sig.url, alt: '', draggable: false, style: 'width:100%;height:100%;pointer-events:none' });
                const del = el('button', { type: 'button', 'aria-label': 'Hapus tanda tangan ini', style: 'position:absolute;right:-11px;top:-11px;width:22px;height:22px;border-radius:50%;background:#dc2626;color:#fff;font-size:13px;line-height:22px;cursor:pointer' }, '✕');
                const grip = el('div', { 'aria-hidden': 'true', style: 'position:absolute;right:-8px;bottom:-8px;width:16px;height:16px;border-radius:50%;background:#fff;border:2px solid #1f6fb8;cursor:nwse-resize;touch-action:none' });
                box.append(img, del, grip);
                const remove = () => {
                    st.placements = st.placements.filter((q) => q !== p);
                    renderMarks();
                };
                del.addEventListener('pointerdown', (e) => e.stopPropagation());
                del.addEventListener('click', (e) => {
                    e.stopPropagation();
                    remove();
                });
                const drag = (mode) => (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const r = layer.getBoundingClientRect();
                    const s = { x: e.clientX, y: e.clientY, p: { ...p } };
                    const ar = (p.fw * r.width) / (p.fh * r.height);
                    const mv = (ev) => {
                        const dx = (ev.clientX - s.x) / r.width;
                        const dy = (ev.clientY - s.y) / r.height;
                        if (mode === 'move') {
                            p.fx = Math.max(0, Math.min(1 - p.fw, s.p.fx + dx));
                            p.fy = Math.max(0, Math.min(1 - p.fh, s.p.fy + dy));
                        } else {
                            p.fw = Math.max(0.04, Math.min(1 - p.fx, s.p.fw + dx));
                            p.fh = (p.fw * r.width) / ar / r.height;
                        }
                        Object.assign(box.style, { left: `${p.fx * 100}%`, top: `${p.fy * 100}%`, width: `${p.fw * 100}%`, height: `${p.fh * 100}%` });
                    };
                    window.addEventListener('pointermove', mv);
                    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true });
                };
                box.addEventListener('pointerdown', drag('move'));
                grip.addEventListener('pointerdown', drag('resize'));
                box.addEventListener('click', (e) => e.stopPropagation());
                box.addEventListener('keydown', (e) => {
                    if (e.key === 'Delete' || e.key === 'Backspace') return remove();
                    const k = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
                    if (!k) return;
                    e.preventDefault();
                    p.fx = Math.max(0, Math.min(1 - p.fw, p.fx + k[0]));
                    p.fy = Math.max(0, Math.min(1 - p.fh, p.fy + k[1]));
                    Object.assign(box.style, { left: `${p.fx * 100}%`, top: `${p.fy * 100}%` });
                });
                return box;
            }

            layer.addEventListener('click', (e) => {
                if (!st.sig) {
                    api.showError({ message: 'Buat tanda tangan dulu di langkah 1.' });
                    return;
                }
                api.hideError();
                const r = layer.getBoundingClientRect();
                const fw = DEFAULT_W;
                const fh = (fw * r.width) / st.sig.aspect / r.height;
                const fx = Math.max(0, Math.min(1 - fw, (e.clientX - r.left) / r.width - fw / 2));
                const fy = Math.max(0, Math.min(1 - fh, (e.clientY - r.top) / r.height - fh / 2));
                st.placements.push({ page: st.page - 1, fx, fy, fw, fh });
                renderMarks();
            });

            function copyToAll() {
                const here = st.placements.filter((p) => p.page === st.page - 1);
                if (!here.length) {
                    api.showError({ message: 'Tempatkan tanda tangan di halaman ini dulu, lalu salin ke semua halaman.' });
                    return;
                }
                api.hideError();
                st.placements = st.placements.filter((p) => p.page === st.page - 1);
                for (let i = 0; i < st.doc.numPages; i++) {
                    if (i === st.page - 1) continue;
                    here.forEach((p) => st.placements.push({ ...p, page: i }));
                }
                copyAll.textContent = `Disalin ke ${st.doc.numPages} halaman ✓`;
                setTimeout(() => (copyAll.textContent = 'Salin ke semua halaman (paraf)'), 2500);
            }

            await go(1);
        },

        options: () => el('p text-sm text-muted', 'Tanda tangan disisipkan sebagai gambar di atas halaman; isi PDF lainnya tidak diubah.'),

        validate(files, opts, api) {
            if (!api.state.sig) throw new UserError('Buat tanda tangan dulu (gambar atau unggah foto).');
            if (!api.state.placements?.length) throw new UserError('Klik di halaman untuk menempatkan tanda tangan.');
        },

        async run({ file, api, progress }) {
            const st = api.state;
            progress(0.3, 'Menyisipkan tanda tangan…');
            const png = await st.sig.blob.arrayBuffer();
            const buf = toBuffer(st.bytes);
            const out = await pdfTools().call('stamp', { bytes: buf, png, placements: st.placements }, { transfer: [buf, png] });
            const pages = new Set(st.placements.map((p) => p.page)).size;
            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name: `${baseName(file.name)}-ditandatangani.pdf`,
                note: `${st.placements.length} tanda tangan di ${pages} halaman.`,
            }];
        },
    });
}
