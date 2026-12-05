import { el } from './util.js';

/**
 * Kotak potong sederhana di atas gambar: geser untuk memindah, tarik sudut untuk mengubah ukuran,
 * tombol panah untuk menggeser (aksesibel). aspect = lebar/tinggi, atau null untuk bebas.
 *
 * source: ImageBitmap/canvas. Hasil getCrop() dalam piksel gambar (setelah diputar).
 */
export function cropper(container, source, { aspect = null, maxW = 640, maxH = 460, label = 'Area potong' } = {}) {
    let img = toCanvas(source);
    let ratio = aspect;
    let box; // dalam piksel tampilan
    let scale = 1;

    const view = el('canvas block max-w-full select-none');
    const frame = el('div', {
        tabindex: '0',
        role: 'group',
        'aria-label': `${label}. Seret untuk memindahkan, tarik sudut kanan bawah untuk mengubah ukuran. Tombol panah menggeser, Shift+panah mengubah ukuran.`,
        style: 'position:absolute;box-sizing:border-box;border:2px solid #fff;outline:1px solid rgb(0 0 0 / .55);box-shadow:0 0 0 9999px rgb(15 23 42 / .5);cursor:move;touch-action:none',
    });
    const grid = el('div', { 'aria-hidden': 'true', style: 'position:absolute;inset:0;background-image:linear-gradient(to right,rgb(255 255 255/.35) 1px,transparent 1px),linear-gradient(to bottom,rgb(255 255 255/.35) 1px,transparent 1px);background-size:33.333% 33.333%;pointer-events:none' });
    const handle = el('div', { 'aria-hidden': 'true', style: 'position:absolute;right:-9px;bottom:-9px;width:18px;height:18px;border-radius:50%;background:#fff;border:2px solid #1f6fb8;cursor:nwse-resize;touch-action:none' });
    frame.append(grid, handle);
    const stage = el('div', { style: 'position:relative;display:inline-block;overflow:hidden;line-height:0;border-radius:6px;background:#e5e7eb' }, view, frame);
    container.append(stage);

    function toCanvas(src) {
        const c = document.createElement('canvas');
        c.width = src.width;
        c.height = src.height;
        c.getContext('2d').drawImage(src, 0, 0);
        return c;
    }

    function layout() {
        const avail = Math.min(maxW, container.clientWidth || maxW);
        scale = Math.min(1, avail / img.width, maxH / img.height);
        view.width = Math.max(1, Math.round(img.width * scale));
        view.height = Math.max(1, Math.round(img.height * scale));
        const ctx = view.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, view.width, view.height);
        resetBox();
    }

    function resetBox() {
        const W = view.width;
        const H = view.height;
        let w = W * 0.9;
        let h = ratio ? w / ratio : H * 0.9;
        if (h > H * 0.9) {
            h = H * 0.9;
            w = ratio ? h * ratio : w;
        }
        box = { x: (W - w) / 2, y: (H - h) / 2, w, h };
        paint();
    }

    function clamp() {
        const W = view.width;
        const H = view.height;
        const min = 24;
        box.w = Math.max(min, Math.min(box.w, W));
        box.h = Math.max(min, Math.min(box.h, H));
        if (ratio) {
            if (box.w / box.h > ratio) box.w = box.h * ratio;
            else box.h = box.w / ratio;
        }
        box.x = Math.max(0, Math.min(box.x, W - box.w));
        box.y = Math.max(0, Math.min(box.y, H - box.h));
    }

    function paint() {
        clamp();
        Object.assign(frame.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    }

    // Seret / ubah ukuran dengan pointer (mouse, sentuh, pena)
    let drag = null;
    function down(e, mode) {
        e.preventDefault();
        e.stopPropagation();
        frame.focus({ preventScroll: true });
        drag = { mode, sx: e.clientX, sy: e.clientY, b: { ...box } };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up, { once: true });
    }
    function move(e) {
        if (!drag) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (drag.mode === 'move') {
            box.x = drag.b.x + dx;
            box.y = drag.b.y + dy;
        } else {
            box.w = drag.b.w + dx;
            box.h = ratio ? box.w / ratio : drag.b.h + dy;
            // jangan melewati tepi kanan/bawah
            box.w = Math.min(box.w, view.width - box.x);
            box.h = Math.min(box.h, view.height - box.y);
        }
        paint();
    }
    function up() {
        drag = null;
        window.removeEventListener('pointermove', move);
    }
    frame.addEventListener('pointerdown', (e) => down(e, 'move'));
    handle.addEventListener('pointerdown', (e) => down(e, 'resize'));
    frame.addEventListener('keydown', (e) => {
        const step = e.altKey ? 1 : 8;
        const k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!k) return;
        e.preventDefault();
        if (e.shiftKey) {
            box.w += k[0] || k[1];
            box.h = ratio ? box.w / ratio : box.h + (k[1] || k[0]);
        } else {
            box.x += k[0];
            box.y += k[1];
        }
        paint();
    });

    layout();

    return {
        /** Area potong dalam piksel gambar asli (setelah diputar). */
        getCrop() {
            const s = 1 / scale;
            const x = Math.round(box.x * s);
            const y = Math.round(box.y * s);
            return {
                x,
                y,
                w: Math.min(img.width - x, Math.round(box.w * s)),
                h: Math.min(img.height - y, Math.round(box.h * s)),
            };
        },
        /** Gambar sumber (sudah diputar) untuk digambar ulang pada resolusi penuh. */
        get image() {
            return img;
        },
        setAspect(a) {
            ratio = a || null;
            resetBox();
        },
        rotate(deg = 90) {
            const c = document.createElement('canvas');
            const quarter = Math.abs(deg) % 180 === 90;
            c.width = quarter ? img.height : img.width;
            c.height = quarter ? img.width : img.height;
            const ctx = c.getContext('2d');
            ctx.translate(c.width / 2, c.height / 2);
            ctx.rotate((deg * Math.PI) / 180);
            ctx.drawImage(img, -img.width / 2, -img.height / 2);
            img.width = img.height = 0;
            img = c;
            layout();
        },
        reset: resetBox,
        destroy() {
            up();
            img.width = img.height = 0;
            stage.remove();
        },
    };
}

/** Gambar area potong ke kanvas baru berukuran w×h (piksel), latar putih untuk JPG. */
export function renderCrop(crop, w, h, { background = '#ffffff' } = {}) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const ctx = c.getContext('2d');
    if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.imageSmoothingQuality = 'high';
    const r = crop.getCrop();
    ctx.drawImage(crop.image, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    return c;
}
