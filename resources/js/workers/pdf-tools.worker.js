/*
 * Operasi pdf-lib di Web Worker agar halaman tetap responsif.
 */
import {
    PDFDocument,
    StandardFonts,
    degrees,
    rgb,
    pushGraphicsState,
    popGraphicsState,
    setTextRenderingMode,
    setCharacterSqueeze,
    TextRenderingMode,
} from 'pdf-lib';
import { serveRpc, withTransfer } from '../core/rpc.js';

const MM = 72 / 25.4;
const PAGE_SIZES = {
    a4: [595.28, 841.89],
    letter: [612, 792],
    legal: [612, 1008],
    f4: [609.45, 935.43], // 215 x 330 mm (folio Indonesia)
};

async function load(bytes) {
    return PDFDocument.load(bytes, { updateMetadata: false });
}

async function save(doc) {
    const out = await doc.save({ useObjectStreams: true });
    return withTransfer(out, [out.buffer]);
}

/** Peta koordinat "visual" (seperti yang terlihat, kiri-bawah = 0,0) ke ruang pengguna halaman. */
function visualFrame(page) {
    const { x: ox, y: oy, width: W, height: H } = page.getCropBox ? page.getCropBox() : page.getMediaBox();
    const r = ((page.getRotation().angle % 360) + 360) % 360;
    const VW = r === 90 || r === 270 ? H : W;
    const VH = r === 90 || r === 270 ? W : H;
    function map(vx, vy) {
        let x, y;
        if (r === 90) [x, y] = [W - vy, vx];
        else if (r === 180) [x, y] = [W - vx, H - vy];
        else if (r === 270) [x, y] = [vy, H - vx];
        else [x, y] = [vx, vy];
        return { x: x + ox, y: y + oy };
    }
    return { VW, VH, r, map };
}

function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    const n = m ? parseInt(m[1], 16) : 0x888888;
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Karakter di luar WinAnsi tidak bisa digambar dengan font standar; ganti dengan padanan terdekat. */
function winAnsiSafe(text) {
    return text
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, '-')
        .replace(/[^\x20-\x7e\xa0-\xff€•…]/g, '?');
}

serveRpc({
    /**
     * Susun PDF baru dari halaman-halaman beberapa sumber.
     * payload: { sources: ArrayBuffer[], pages: [{src, index, rotate}] }
     * Dipakai untuk gabung, pisah (ekstrak), dan putar.
     */
    async assemble({ sources, pages }, progress) {
        const docs = [];
        for (const s of sources) docs.push(await load(s));
        const out = await PDFDocument.create();
        for (let i = 0; i < pages.length; i++) {
            const p = pages[i];
            const [copied] = await out.copyPages(docs[p.src], [p.index]);
            if (p.rotate) copied.setRotation(degrees((((copied.getRotation().angle + p.rotate) % 360) + 360) % 360));
            out.addPage(copied);
            if (i % 5 === 0) progress(i / pages.length);
        }
        if (docs[0]) {
            const title = docs[0].getTitle();
            if (title) out.setTitle(title);
        }
        out.setProducer('TheSolutionID-Tools');
        return save(out);
    },

    /** Pecah satu PDF menjadi beberapa file. groups: number[][] (indeks halaman). */
    async split({ bytes, groups }, progress) {
        const src = await load(bytes);
        const outs = [];
        for (let g = 0; g < groups.length; g++) {
            const doc = await PDFDocument.create();
            const copied = await doc.copyPages(src, groups[g]);
            copied.forEach((p) => doc.addPage(p));
            outs.push(await doc.save({ useObjectStreams: true }));
            progress((g + 1) / groups.length);
        }
        return withTransfer(outs, outs.map((o) => o.buffer));
    },

    /**
     * Gambar ke PDF.
     * images: [{bytes, type:'jpg'|'png', width, height}]
     * size: 'a4'|'letter'|'f4'|'fit', orientation: 'auto'|'portrait'|'landscape', margin (mm)
     */
    async imagesToPdf({ images, size, orientation, margin }, progress) {
        const doc = await PDFDocument.create();
        const m = (margin || 0) * MM;
        for (let i = 0; i < images.length; i++) {
            const im = images[i];
            const img = im.type === 'png' ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes);
            let pw, ph;
            if (size === 'fit') {
                // 1 px gambar = 0,75 pt (96 dpi); halaman mengikuti gambar + margin
                pw = im.width * 0.75 + 2 * m;
                ph = im.height * 0.75 + 2 * m;
            } else {
                [pw, ph] = PAGE_SIZES[size] || PAGE_SIZES.a4;
                const landscape = orientation === 'landscape' || (orientation === 'auto' && im.width > im.height);
                if (landscape) [pw, ph] = [ph, pw];
            }
            const page = doc.addPage([pw, ph]);
            const bw = pw - 2 * m;
            const bh = ph - 2 * m;
            const scale = Math.min(bw / img.width, bh / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
            progress((i + 1) / images.length);
        }
        doc.setProducer('TheSolutionID-Tools');
        doc.setCreationDate(new Date());
        return save(doc);
    },

    async watermark({ bytes, text, size, opacity, angle, color, position }) {
        const doc = await load(bytes);
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const safe = winAnsiSafe(text);
        for (const page of doc.getPages()) {
            const { VW, VH, r, map } = visualFrame(page);
            const fs = size === 'auto' || !size ? Math.min(VW, VH) / Math.max(4, safe.length * 0.62) : Number(size);
            const w = font.widthOfTextAtSize(safe, fs);
            const h = fs * 0.7;
            const θ = ((position === 'center' ? angle : 0) * Math.PI) / 180;
            let cx = VW / 2;
            let cy = VH / 2;
            if (position === 'top') cy = VH - 36 - h;
            if (position === 'bottom') cy = 36 + h;
            const vx = cx - (w / 2) * Math.cos(θ) + (h / 2) * Math.sin(θ);
            const vy = cy - (w / 2) * Math.sin(θ) - (h / 2) * Math.cos(θ);
            const pt = map(vx, vy);
            page.drawText(safe, {
                x: pt.x,
                y: pt.y,
                size: fs,
                font,
                color: hexToRgb(color),
                opacity,
                rotate: degrees((θ * 180) / Math.PI + r),
            });
        }
        return save(doc);
    },

    async pageNumbers({ bytes, format, position, start, size, margin, skipFirst }) {
        const doc = await load(bytes);
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pages = doc.getPages();
        const total = pages.length - (skipFirst ? 1 : 0);
        pages.forEach((page, i) => {
            if (skipFirst && i === 0) return;
            const n = i - (skipFirst ? 1 : 0) + Number(start || 1);
            const last = total + Number(start || 1) - 1;
            const label = format === 'halaman' ? `Halaman ${n} dari ${last}` : format === 'n-of' ? `${n} / ${last}` : `${n}`;
            const { VW, VH, r, map } = visualFrame(page);
            const w = font.widthOfTextAtSize(label, size);
            const mg = margin * MM;
            const [vert, horiz] = position.split('-'); // mis. bottom-center
            const vy = vert === 'top' ? VH - mg - size * 0.75 : mg;
            const vx = horiz === 'left' ? mg : horiz === 'right' ? VW - mg - w : (VW - w) / 2;
            const pt = map(vx, vy);
            page.drawText(label, { x: pt.x, y: pt.y, size, font, color: rgb(0.15, 0.15, 0.15), rotate: degrees(r) });
        });
        return save(doc);
    },

    /**
     * PDF searchable: gambar/halaman asli + lapisan teks tak terlihat dari OCR.
     * base: ArrayBuffer PDF asli (opsional). pages: [{srcIndex?, image?, imgW, imgH, words:[{t,x,y,w,h,a}]}]
     * Koordinat kata dalam piksel gambar halaman (y ke bawah), x,y = kiri-bawah garis dasar, a = sudut (derajat, CCW).
     */
    async ocrPdf({ base, pages }, progress) {
        const out = await PDFDocument.create();
        const font = await out.embedFont(StandardFonts.Helvetica);
        const src = base ? await load(base) : null;

        for (let i = 0; i < pages.length; i++) {
            const p = pages[i];
            let page;
            if (src && p.srcIndex != null) {
                [page] = await out.copyPages(src, [p.srcIndex]);
                out.addPage(page);
            } else {
                const img = p.image.type === 'png' ? await out.embedPng(p.image.bytes) : await out.embedJpg(p.image.bytes);
                const pw = p.pageW || 595.28;
                const ph = p.pageH || (pw * p.imgH) / p.imgW;
                page = out.addPage([pw, ph]);
                page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
            }
            const { VW, VH, r, map } = visualFrame(page);
            const sx = VW / p.imgW;
            const sy = VH / p.imgH;

            for (const wd of p.words) {
                const text = winAnsiSafe(wd.t);
                if (!text.trim()) continue;
                const h = wd.h * sy;
                const fs = Math.max(1, h / 0.86);
                const natural = font.widthOfTextAtSize(text, fs);
                if (natural <= 0) continue;
                const squeeze = Math.max(10, Math.min(500, ((wd.w * sx) / natural) * 100));
                const pt = map(wd.x * sx, VH - wd.y * sy);
                page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible), setCharacterSqueeze(squeeze));
                page.drawText(text, { x: pt.x, y: pt.y, size: fs, font, rotate: degrees((wd.a || 0) + r) });
                page.pushOperators(setCharacterSqueeze(100), popGraphicsState());
            }
            progress((i + 1) / pages.length);
        }
        out.setProducer('TheSolutionID-Tools (OCR)');
        return save(out);
    },

    /** Info halaman: jumlah halaman & ukuran (pt) */
    /**
     * Tempel gambar (tanda tangan/paraf) di halaman.
     * placements: [{page (0-based), fx, fy, fw, fh}] dalam pecahan halaman yang terlihat, (0,0) = kiri-atas.
     */
    async stamp({ bytes, png, placements }) {
        const doc = await load(bytes);
        const img = await doc.embedPng(png);
        const pages = doc.getPages();
        for (const pl of placements) {
            const page = pages[pl.page];
            if (!page) continue;
            const { VW, VH, r, map } = visualFrame(page);
            const w = pl.fw * VW;
            const h = pl.fh * VH;
            // Titik kiri-bawah gambar dalam koordinat visual, lalu dipetakan ke ruang halaman
            const pt = map(pl.fx * VW, VH - pl.fy * VH - h);
            page.drawImage(img, { x: pt.x, y: pt.y, width: w, height: h, rotate: degrees(r) });
        }
        return save(doc);
    },

    /** Simpan ulang PDF yang strukturnya rusak (pdf-lib membangun ulang tabel xref). */
    async resave({ bytes }) {
        const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true, throwOnInvalidObject: false });
        if (!doc.getPageCount()) throw new Error('No pages');
        return save(doc);
    },

    async info({ bytes }) {
        const doc = await load(bytes);
        return { pageCount: doc.getPageCount() };
    },
});
