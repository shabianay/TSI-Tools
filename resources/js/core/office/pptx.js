import JSZip from 'jszip';

/*
 * Renderer PPTX → HTML (satuan pt) untuk dicetak/disimpan sebagai PDF oleh browser.
 * Mendukung: ukuran slide, latar, kotak teks & placeholder (dengan pewarisan
 * posisi/ukuran huruf dari layout & master), warna tema, gambar (dengan crop),
 * bentuk dasar, garis, grup, dan tabel. Grafik/SmartArt ditampilkan sebagai kotak penanda.
 */

const EMU_PT = 12700;
const pt = (emu) => (Number(emu) || 0) / EMU_PT;

const parser = new DOMParser();
const parseXml = (s) => parser.parseFromString(s, 'application/xml');

function kids(node, name) {
    if (!node) return [];
    return [...node.children].filter((c) => !name || c.nodeName === name);
}
function kid(node, name) {
    if (!node) return null;
    for (const c of node.children) if (c.nodeName === name) return c;
    return null;
}
function path(node, ...names) {
    let n = node;
    for (const nm of names) {
        n = kid(n, nm);
        if (!n) return null;
    }
    return n;
}
function attr(node, name, def = null) {
    return node && node.hasAttribute(name) ? node.getAttribute(name) : def;
}

function resolvePath(base, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = base.split('/');
    parts.pop();
    for (const seg of target.split('/')) {
        if (seg === '..') parts.pop();
        else if (seg !== '.') parts.push(seg);
    }
    return parts.join('/');
}

async function readRels(zip, partPath) {
    const i = partPath.lastIndexOf('/');
    const relPath = `${partPath.slice(0, i)}/_rels/${partPath.slice(i + 1)}.rels`;
    const f = zip.file(relPath);
    const map = {};
    if (!f) return map;
    const doc = parseXml(await f.async('string'));
    for (const r of doc.getElementsByTagName('Relationship')) {
        map[r.getAttribute('Id')] = {
            type: r.getAttribute('Type').split('/').pop(),
            target: r.getAttribute('TargetMode') === 'External' ? null : resolvePath(partPath, r.getAttribute('Target')),
        };
    }
    return map;
}

// ---- Warna -------------------------------------------------------------
function hexToHsl(hex) {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h /= 6;
    }
    return [h, s, l];
}
function hslToHex(h, s, l) {
    const f = (n) => {
        const k = (n + h * 12) % 12;
        const a = s * Math.min(l, 1 - l);
        const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
        return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return f(0) + f(8) + f(4);
}

function colorOf(node, theme, mapClr = {}) {
    if (!node) return null;
    let hex = null;
    let alpha = 1;
    let c = null;
    for (const ch of node.children) {
        if (['a:srgbClr', 'a:schemeClr', 'a:sysClr', 'a:prstClr', 'a:scrgbClr'].includes(ch.nodeName)) {
            c = ch;
            break;
        }
    }
    if (!c) return null;
    if (c.nodeName === 'a:srgbClr') hex = attr(c, 'val');
    else if (c.nodeName === 'a:sysClr') hex = attr(c, 'lastClr') || (attr(c, 'val') === 'window' ? 'FFFFFF' : '000000');
    else if (c.nodeName === 'a:schemeClr') {
        let key = attr(c, 'val');
        const alias = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };
        key = mapClr[key] || alias[key] || key;
        hex = theme[key] || '000000';
    } else if (c.nodeName === 'a:prstClr') {
        const map = { black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '008000', yellow: 'FFFF00', gray: '808080' };
        hex = map[attr(c, 'val')] || '000000';
    } else return null;
    if (!hex || hex.length !== 6) return null;

    let [h, s, l] = hexToHsl(hex);
    for (const m of c.children) {
        const v = Number(attr(m, 'val', 0)) / 100000;
        if (m.nodeName === 'a:lumMod') l *= v;
        else if (m.nodeName === 'a:lumOff') l += v;
        else if (m.nodeName === 'a:tint') l = l * v + (1 - v);
        else if (m.nodeName === 'a:shade') l *= v;
        else if (m.nodeName === 'a:alpha') alpha = v;
    }
    l = Math.max(0, Math.min(1, l));
    const out = '#' + hslToHex(h, s, l);
    return alpha < 1 ? `color-mix(in srgb, ${out} ${Math.round(alpha * 100)}%, transparent)` : out;
}

function fillOf(spPr, theme, mapClr) {
    if (!spPr) return undefined;
    if (kid(spPr, 'a:noFill')) return null;
    const solid = kid(spPr, 'a:solidFill');
    if (solid) return colorOf(solid, theme, mapClr);
    const grad = kid(spPr, 'a:gradFill');
    if (grad) {
        const stops = [...grad.getElementsByTagName('a:gs')].map((gs) => ({
            pos: Number(attr(gs, 'pos', 0)) / 1000,
            color: colorOf(gs, theme, mapClr),
        }));
        if (stops.length) {
            const lin = kid(grad, 'a:lin');
            const ang = lin ? Number(attr(lin, 'ang', 0)) / 60000 + 90 : 180;
            return `linear-gradient(${ang}deg, ${stops.map((s) => `${s.color} ${s.pos}%`).join(', ')})`;
        }
    }
    return undefined; // tidak ditentukan → warisi
}

// ---- Parser utama --------------------------------------------------------
export async function renderPptx(arrayBuffer, doc) {
    const zip = await JSZip.loadAsync(arrayBuffer);
    const presPath = 'ppt/presentation.xml';
    const presFile = zip.file(presPath);
    if (!presFile) throw new Error('Corrupted: presentation.xml tidak ditemukan');
    const pres = parseXml(await presFile.async('string'));
    const sz = pres.getElementsByTagName('p:sldSz')[0];
    const W = pt(attr(sz, 'cx', 9144000));
    const H = pt(attr(sz, 'cy', 6858000));
    const presRels = await readRels(zip, presPath);

    const slideIds = [...pres.getElementsByTagName('p:sldId')];
    const blobUrls = [];
    const cache = new Map();

    async function loadPart(p) {
        if (cache.has(p)) return cache.get(p);
        const f = zip.file(p);
        const v = f ? { xml: parseXml(await f.async('string')), rels: await readRels(zip, p), path: p } : null;
        cache.set(p, v);
        return v;
    }

    async function mediaUrl(target) {
        if (!target) return null;
        const key = 'media:' + target;
        if (cache.has(key)) return cache.get(key);
        const f = zip.file(target);
        let url = null;
        if (f && /\.(png|jpe?g|gif|bmp|svg|webp|tiff?)$/i.test(target)) {
            const ext = target.split('.').pop().toLowerCase();
            const type = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
            url = URL.createObjectURL(new Blob([await f.async('uint8array')], { type }));
            blobUrls.push(url);
        }
        cache.set(key, url);
        return url;
    }

    const container = doc.createElement('div');
    container.className = 'pptx-deck';

    for (let si = 0; si < slideIds.length; si++) {
        const rel = presRels[slideIds[si].getAttribute('r:id')];
        if (!rel?.target) continue;
        const slide = await loadPart(rel.target);
        if (!slide) continue;
        if (attr(slide.xml.documentElement, 'show') === '0') continue; // slide tersembunyi

        const layoutRel = Object.values(slide.rels).find((r) => r.type === 'slideLayout');
        const layout = layoutRel ? await loadPart(layoutRel.target) : null;
        const masterRel = layout && Object.values(layout.rels).find((r) => r.type === 'slideMaster');
        const master = masterRel ? await loadPart(masterRel.target) : null;
        const themeRel = master && Object.values(master.rels).find((r) => r.type === 'theme');
        const themePart = themeRel ? await loadPart(themeRel.target) : null;

        const theme = {};
        const scheme = themePart?.xml.getElementsByTagName('a:clrScheme')[0];
        for (const c of kids(scheme)) {
            const key = c.nodeName.replace('a:', '');
            const v = c.firstElementChild;
            theme[key] = v?.nodeName === 'a:sysClr' ? attr(v, 'lastClr', '000000') : attr(v, 'val', '000000');
        }
        const majorFont = attr(kid(themePart?.xml.getElementsByTagName('a:majorFont')[0], 'a:latin'), 'typeface');
        const minorFont = attr(kid(themePart?.xml.getElementsByTagName('a:minorFont')[0], 'a:latin'), 'typeface');
        const clrMapNode = master?.xml.getElementsByTagName('p:clrMap')[0];
        const mapClr = {};
        if (clrMapNode) for (const a of clrMapNode.attributes) mapClr[a.name] = a.value;

        const ctx = { theme, mapClr, master, layout, slide, majorFont, minorFont, mediaUrl, doc };

        const page = doc.createElement('section');
        page.className = 'pptx-slide';
        page.style.width = `${W}pt`;
        page.style.height = `${H}pt`;
        page.style.background = '#fff';

        // Latar: slide → layout → master
        for (const part of [slide, layout, master]) {
            if (!part) continue;
            const bg = await backgroundOf(part, ctx);
            if (bg) {
                Object.assign(page.style, bg);
                break;
            }
        }

        const showMaster = (p) => attr(p?.xml.documentElement, 'showMasterSp') !== '0';
        if (master && showMaster(slide) && showMaster(layout)) await renderTree(master, page, ctx, { skipPh: true });
        if (layout && showMaster(slide)) await renderTree(layout, page, ctx, { skipPh: true });
        await renderTree(slide, page, ctx, { skipPh: false });

        container.append(page);
    }

    return { node: container, width: W, height: H, count: container.children.length, dispose: () => blobUrls.forEach((u) => URL.revokeObjectURL(u)) };
}

async function backgroundOf(part, ctx) {
    const bg = part.xml.getElementsByTagName('p:bg')[0];
    if (!bg) return null;
    const bgPr = kid(bg, 'p:bgPr');
    if (bgPr) {
        const blip = path(bgPr, 'a:blipFill', 'a:blip');
        if (blip) {
            const url = await ctx.mediaUrl(part.rels[attr(blip, 'r:embed')]?.target);
            if (url) return { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
        }
        const f = fillOf(bgPr, ctx.theme, ctx.mapClr);
        if (f) return f.includes('gradient') ? { backgroundImage: f } : { background: f };
    }
    const ref = kid(bg, 'p:bgRef');
    if (ref) {
        const c = colorOf(ref, ctx.theme, ctx.mapClr);
        if (c) return { background: c };
    }
    return null;
}

async function renderTree(part, page, ctx, { skipPh }) {
    const tree = part.xml.getElementsByTagName('p:spTree')[0];
    if (!tree) return;
    await renderChildren(tree, page, { ...ctx, part }, { skipPh, map: (x) => x });
}

/** map: transformasi koordinat grup → slide ({x,y,w,h} dalam EMU). */
async function renderChildren(tree, parent, ctx, opts) {
    for (const node of tree.children) {
        try {
            switch (node.nodeName) {
                case 'p:sp':
                    await renderShape(node, parent, ctx, opts);
                    break;
                case 'p:pic':
                    await renderPic(node, parent, ctx, opts);
                    break;
                case 'p:cxnSp':
                    renderLine(node, parent, ctx, opts);
                    break;
                case 'p:grpSp':
                    await renderGroup(node, parent, ctx, opts);
                    break;
                case 'p:graphicFrame':
                    renderFrame(node, parent, ctx, opts);
                    break;
                case 'mc:AlternateContent': {
                    const choice = kid(node, 'mc:Fallback') || kid(node, 'mc:Choice');
                    if (choice) await renderChildren(choice, parent, ctx, opts);
                    break;
                }
            }
        } catch (e) {
            console.warn('PPTX: elemen dilewati', e);
        }
    }
}

function xfrmOf(spPr) {
    const x = kid(spPr, 'a:xfrm');
    if (!x) return null;
    const off = kid(x, 'a:off');
    const ext = kid(x, 'a:ext');
    if (!off || !ext) return null;
    return {
        x: Number(attr(off, 'x', 0)),
        y: Number(attr(off, 'y', 0)),
        w: Number(attr(ext, 'cx', 0)),
        h: Number(attr(ext, 'cy', 0)),
        rot: Number(attr(x, 'rot', 0)) / 60000,
        flipH: attr(x, 'flipH') === '1',
        flipV: attr(x, 'flipV') === '1',
    };
}

function phOf(node) {
    const nv = node.firstElementChild;
    const ph = nv && path(nv, 'p:nvPr', 'p:ph');
    if (!ph) return null;
    return { type: attr(ph, 'type', 'body'), idx: attr(ph, 'idx'), explicitType: ph.hasAttribute('type') };
}

/** Cari shape placeholder yang cocok di layout lalu master. */
function findPh(part, ph) {
    if (!part || !ph) return null;
    const shapes = [...part.xml.getElementsByTagName('p:sp')];
    const norm = (t) => (t === 'ctrTitle' ? 'title' : t === 'subTitle' ? 'body' : t);
    let found = null;
    if (ph.idx != null) found = shapes.find((s) => phOf(s)?.idx === ph.idx);
    if (!found) found = shapes.find((s) => phOf(s) && norm(phOf(s).type) === norm(ph.type));
    return found;
}

function boxStyle(el, xf, map) {
    const b = map(xf);
    el.style.position = 'absolute';
    el.style.left = `${pt(b.x)}pt`;
    el.style.top = `${pt(b.y)}pt`;
    el.style.width = `${pt(b.w)}pt`;
    el.style.height = `${pt(b.h)}pt`;
    const tr = [];
    if (xf.rot) tr.push(`rotate(${xf.rot}deg)`);
    if (xf.flipH) tr.push('scaleX(-1)');
    if (xf.flipV) tr.push('scaleY(-1)');
    if (tr.length) el.style.transform = tr.join(' ');
}

async function renderShape(node, parent, ctx, { skipPh, map }) {
    const ph = phOf(node);
    if (ph && skipPh) return; // placeholder di layout/master hanya contoh teks
    const spPr = kid(node, 'p:spPr');
    const layoutPh = ph ? findPh(ctx.layout, ph) : null;
    const masterPh = ph ? findPh(ctx.master, ph) || (layoutPh ? findPh(ctx.master, phOf(layoutPh)) : null) : null;

    const xf = xfrmOf(spPr) || (layoutPh && xfrmOf(kid(layoutPh, 'p:spPr'))) || (masterPh && xfrmOf(kid(masterPh, 'p:spPr')));
    if (!xf) return;

    const el = ctx.doc.createElement('div');
    boxStyle(el, xf, map);
    el.style.boxSizing = 'border-box';

    // Isi & garis tepi
    let fill = fillOf(spPr, ctx.theme, ctx.mapClr);
    if (fill === undefined) {
        const styleFill = path(node, 'p:style', 'a:fillRef');
        if (styleFill && Number(attr(styleFill, 'idx', 0)) > 0) fill = colorOf(styleFill, ctx.theme, ctx.mapClr);
    }
    if (fill) {
        if (fill.includes('gradient')) el.style.backgroundImage = fill;
        else el.style.background = fill;
    }
    const ln = kid(spPr, 'a:ln');
    if (ln && !kid(ln, 'a:noFill')) {
        const c = colorOf(kid(ln, 'a:solidFill'), ctx.theme, ctx.mapClr);
        if (c) el.style.border = `${Math.max(0.5, pt(attr(ln, 'w', 9525))).toFixed(2)}pt solid ${c}`;
    } else if (!ln) {
        const lnRef = path(node, 'p:style', 'a:lnRef');
        if (lnRef && Number(attr(lnRef, 'idx', 0)) > 0) {
            const c = colorOf(lnRef, ctx.theme, ctx.mapClr);
            if (c) el.style.border = `0.75pt solid ${c}`;
        }
    }
    const geom = attr(path(spPr, 'a:prstGeom'), 'prst');
    if (geom === 'ellipse') el.style.borderRadius = '50%';
    else if (geom === 'roundRect') el.style.borderRadius = '8pt';

    const txBody = kid(node, 'p:txBody');
    if (txBody) renderText(txBody, el, ctx, { ph, layoutPh, masterPh, node });
    parent.append(el);
}

function renderText(txBody, box, ctx, { ph, layoutPh, masterPh }) {
    const bodyPr = kid(txBody, 'a:bodyPr');
    const lBody = layoutPh && path(layoutPh, 'p:txBody', 'a:bodyPr');
    const mBody = masterPh && path(masterPh, 'p:txBody', 'a:bodyPr');
    const pick = (name, def) => attr(bodyPr, name) ?? attr(lBody, name) ?? attr(mBody, name) ?? def;

    const anchor = pick('anchor', ph?.type === 'title' || ph?.type === 'ctrTitle' ? 'ctr' : 't');
    box.style.display = 'flex';
    box.style.flexDirection = 'column';
    box.style.justifyContent = anchor === 'ctr' ? 'center' : anchor === 'b' ? 'flex-end' : 'flex-start';
    box.style.padding = `${pt(pick('tIns', 45720))}pt ${pt(pick('rIns', 91440))}pt ${pt(pick('bIns', 45720))}pt ${pt(pick('lIns', 91440))}pt`;
    box.style.overflow = 'visible';
    if (pick('wrap', 'square') === 'none') box.style.whiteSpace = 'nowrap';
    const vert = pick('vert', 'horz');
    if (vert === 'vert' || vert === 'eaVert') box.style.writingMode = 'vertical-rl';

    const auto = kid(bodyPr, 'a:normAutofit');
    const fontScale = auto ? Number(attr(auto, 'fontScale', 100000)) / 100000 : 1;

    // Gaya teks master berdasarkan jenis placeholder
    const txStyles = ctx.master?.xml.getElementsByTagName('p:txStyles')[0];
    const phType = ph?.type;
    const masterStyle = !ph
        ? path(txStyles, 'p:otherStyle')
        : phType === 'title' || phType === 'ctrTitle'
          ? path(txStyles, 'p:titleStyle')
          : ['body', 'subTitle', 'obj'].includes(phType) || (ph && !ph.explicitType)
            ? path(txStyles, 'p:bodyStyle')
            : path(txStyles, 'p:otherStyle');
    const lists = [
        kid(txBody, 'a:lstStyle'),
        layoutPh && path(layoutPh, 'p:txBody', 'a:lstStyle'),
        masterPh && path(masterPh, 'p:txBody', 'a:lstStyle'),
        masterStyle,
    ].filter(Boolean);
    const lvlProp = (lvl, fn) => {
        for (const ls of lists) {
            const lp = kid(ls, `a:lvl${lvl + 1}pPr`);
            const v = lp && fn(lp);
            if (v != null) return v;
        }
        return null;
    };
    const isTitle = phType === 'title' || phType === 'ctrTitle';
    const defaultFont = isTitle ? ctx.majorFont : ctx.minorFont;

    for (const p of kids(txBody, 'a:p')) {
        const pPr = kid(p, 'a:pPr');
        const lvl = Number(attr(pPr, 'lvl', 0));
        const para = ctx.doc.createElement('p');
        para.style.margin = '0';
        const algn = attr(pPr, 'algn') ?? lvlProp(lvl, (lp) => attr(lp, 'algn'));
        para.style.textAlign = { ctr: 'center', r: 'right', just: 'justify', dist: 'justify' }[algn] || 'left';
        const marL = attr(pPr, 'marL') ?? lvlProp(lvl, (lp) => attr(lp, 'marL'));
        const indent = attr(pPr, 'indent') ?? lvlProp(lvl, (lp) => attr(lp, 'indent'));
        if (marL) para.style.paddingLeft = `${pt(marL)}pt`;
        if (indent) para.style.textIndent = `${pt(indent)}pt`;

        const spcBef = path(pPr, 'a:spcBef', 'a:spcPts');
        if (spcBef) para.style.marginTop = `${Number(attr(spcBef, 'val', 0)) / 100}pt`;
        const lnSpc = path(pPr, 'a:lnSpc', 'a:spcPct') || lvlProp(lvl, (lp) => path(lp, 'a:lnSpc', 'a:spcPct'));
        para.style.lineHeight = lnSpc ? String((Number(attr(lnSpc, 'val', 100000)) / 100000) * 1.2) : '1.2';

        const defRPr = (fn) => {
            const d = kid(pPr, 'a:defRPr');
            const v = d && fn(d);
            return v ?? lvlProp(lvl, (lp) => {
                const dd = kid(lp, 'a:defRPr');
                return dd ? fn(dd) : null;
            });
        };

        // Poin (bullet)
        const runs = kids(p).filter((r) => ['a:r', 'a:br', 'a:fld'].includes(r.nodeName));
        const hasText = runs.some((r) => r.nodeName !== 'a:br' && (r.textContent || '').trim());
        const buNone = kid(pPr, 'a:buNone') || (!kid(pPr, 'a:buChar') && !kid(pPr, 'a:buAutoNum') && lvlProp(lvl, (lp) => (kid(lp, 'a:buNone') ? true : null)));
        const buChar = kid(pPr, 'a:buChar') || lvlProp(lvl, (lp) => kid(lp, 'a:buChar'));
        const buAuto = kid(pPr, 'a:buAutoNum');
        if (hasText && !buNone && (buChar || buAuto)) {
            const b = ctx.doc.createElement('span');
            b.textContent = buAuto ? `${(para.dataset.n = 1)}. ` : `${attr(buChar, 'char', '•')} `;
            b.style.display = 'inline-block';
            b.style.minWidth = '1em';
            para.append(b);
        }

        for (const r of runs) {
            if (r.nodeName === 'a:br') {
                para.append(ctx.doc.createElement('br'));
                continue;
            }
            const rPr = kid(r, 'a:rPr');
            const span = ctx.doc.createElement('span');
            span.textContent = kid(r, 'a:t')?.textContent ?? '';
            const sz = attr(rPr, 'sz') ?? defRPr((d) => attr(d, 'sz')) ?? 1800;
            span.style.fontSize = `${(Number(sz) / 100) * fontScale}pt`;
            const b = attr(rPr, 'b') ?? defRPr((d) => attr(d, 'b'));
            if (b === '1' || b === 'true') span.style.fontWeight = 'bold';
            const i = attr(rPr, 'i') ?? defRPr((d) => attr(d, 'i'));
            if (i === '1' || i === 'true') span.style.fontStyle = 'italic';
            const u = attr(rPr, 'u');
            if (u && u !== 'none') span.style.textDecoration = 'underline';
            if (attr(rPr, 'strike') && attr(rPr, 'strike') !== 'noStrike') span.style.textDecoration = 'line-through';
            const color =
                colorOf(kid(rPr, 'a:solidFill'), ctx.theme, ctx.mapClr) ??
                defRPr((d) => colorOf(kid(d, 'a:solidFill'), ctx.theme, ctx.mapClr)) ??
                '#' + (ctx.theme[ctx.mapClr.tx1 || 'dk1'] || '000000');
            span.style.color = color;
            let face = attr(kid(rPr, 'a:latin'), 'typeface') ?? defRPr((d) => attr(kid(d, 'a:latin'), 'typeface'));
            if (face === '+mj-lt') face = ctx.majorFont;
            if (face === '+mn-lt' || !face) face = face ? ctx.minorFont : defaultFont;
            if (face) span.style.fontFamily = `"${face}", Calibri, Arial, sans-serif`;
            const baseline = Number(attr(rPr, 'baseline', 0));
            if (baseline) {
                span.style.verticalAlign = baseline > 0 ? 'super' : 'sub';
                span.style.fontSize = `${(Number(sz) / 100) * fontScale * 0.7}pt`;
            }
            para.append(span);
        }
        if (!hasText) {
            // paragraf kosong tetap memakan tinggi satu baris
            const sz = attr(kid(p, 'a:endParaRPr'), 'sz') ?? defRPr((d) => attr(d, 'sz')) ?? 1800;
            para.style.fontSize = `${(Number(sz) / 100) * fontScale}pt`;
            para.innerHTML = '&nbsp;';
        }
        box.append(para);
    }
}

async function renderPic(node, parent, ctx, { map }) {
    const spPr = kid(node, 'p:spPr');
    let xf = xfrmOf(spPr);
    const ph = phOf(node);
    if (!xf && ph) {
        const l = findPh(ctx.layout, ph);
        xf = l && xfrmOf(kid(l, 'p:spPr'));
    }
    if (!xf) return;
    const blipFill = kid(node, 'p:blipFill');
    const blip = kid(blipFill, 'a:blip');
    const relId = attr(blip, 'r:embed');
    const target = ctx.part.rels[relId]?.target;
    const url = await ctx.mediaUrl(target);
    const box = ctx.doc.createElement('div');
    boxStyle(box, xf, map);
    box.style.overflow = 'hidden';
    if (!url) {
        box.style.border = '1px dashed #bbb';
        parent.append(box);
        return;
    }
    const img = ctx.doc.createElement('img');
    img.src = url;
    img.style.position = 'absolute';
    const src = kid(blipFill, 'a:srcRect');
    const l = Number(attr(src, 'l', 0)) / 100000;
    const t = Number(attr(src, 't', 0)) / 100000;
    const r = Number(attr(src, 'r', 0)) / 100000;
    const b = Number(attr(src, 'b', 0)) / 100000;
    const fw = 1 - l - r || 1;
    const fh = 1 - t - b || 1;
    img.style.width = `${100 / fw}%`;
    img.style.height = `${100 / fh}%`;
    img.style.left = `${(-l / fw) * 100}%`;
    img.style.top = `${(-t / fh) * 100}%`;
    img.style.maxWidth = 'none';
    box.append(img);
    if (attr(path(spPr, 'a:prstGeom'), 'prst') === 'ellipse') box.style.borderRadius = '50%';
    parent.append(box);
}

function renderLine(node, parent, ctx, { map }) {
    const spPr = kid(node, 'p:spPr');
    const xf = xfrmOf(spPr);
    if (!xf) return;
    const b = map(xf);
    const ln = kid(spPr, 'a:ln');
    const color =
        colorOf(kid(ln, 'a:solidFill'), ctx.theme, ctx.mapClr) ??
        colorOf(path(node, 'p:style', 'a:lnRef'), ctx.theme, ctx.mapClr) ??
        '#000';
    const w = Math.max(0.5, pt(attr(ln, 'w', 12700)));
    const NS = 'http://www.w3.org/2000/svg';
    const svg = ctx.doc.createElementNS(NS, 'svg');
    const W = Math.max(pt(b.w), w);
    const H = Math.max(pt(b.h), w);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.position = 'absolute';
    svg.style.left = `${pt(b.x) - (b.w ? 0 : w / 2)}pt`;
    svg.style.top = `${pt(b.y) - (b.h ? 0 : w / 2)}pt`;
    svg.style.width = `${W}pt`;
    svg.style.height = `${H}pt`;
    svg.style.overflow = 'visible';
    if (xf.rot) svg.style.transform = `rotate(${xf.rot}deg)`;
    const line = ctx.doc.createElementNS(NS, 'line');
    let [x1, y1, x2, y2] = [0, 0, pt(b.w), pt(b.h)];
    if (!b.w) [x1, x2] = [w / 2, w / 2];
    if (!b.h) [y1, y2] = [w / 2, w / 2];
    if (xf.flipH) [x1, x2] = [x2, x1];
    if (xf.flipV) [y1, y2] = [y2, y1];
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', w);
    svg.append(line);
    parent.append(svg);
}

async function renderGroup(node, parent, ctx, opts) {
    const gx = kid(kid(node, 'p:grpSpPr'), 'a:xfrm');
    if (!gx) return renderChildren(node, parent, ctx, opts);
    const off = kid(gx, 'a:off');
    const ext = kid(gx, 'a:ext');
    const chOff = kid(gx, 'a:chOff');
    const chExt = kid(gx, 'a:chExt');
    const g = {
        x: Number(attr(off, 'x', 0)), y: Number(attr(off, 'y', 0)),
        w: Number(attr(ext, 'cx', 1)), h: Number(attr(ext, 'cy', 1)),
        cx: Number(attr(chOff, 'x', 0)), cy: Number(attr(chOff, 'y', 0)),
        cw: Number(attr(chExt, 'cx', 1)) || 1, ch: Number(attr(chExt, 'cy', 1)) || 1,
    };
    const sx = g.w / g.cw;
    const sy = g.h / g.ch;
    const inner = (b) =>
        opts.map({
            x: g.x + (b.x - g.cx) * sx,
            y: g.y + (b.y - g.cy) * sy,
            w: b.w * sx,
            h: b.h * sy,
        });
    await renderChildren(node, parent, ctx, { ...opts, map: inner });
}

function renderFrame(node, parent, ctx, { map }) {
    const x = kid(node, 'p:xfrm');
    if (!x) return;
    const off = kid(x, 'a:off');
    const ext = kid(x, 'a:ext');
    const xf = { x: Number(attr(off, 'x', 0)), y: Number(attr(off, 'y', 0)), w: Number(attr(ext, 'cx', 0)), h: Number(attr(ext, 'cy', 0)) };
    const box = ctx.doc.createElement('div');
    boxStyle(box, xf, map);
    const tbl = node.getElementsByTagName('a:tbl')[0];
    if (!tbl) {
        box.style.border = '1px dashed #bbb';
        box.style.display = 'grid';
        box.style.placeItems = 'center';
        box.style.font = '10pt sans-serif';
        box.style.color = '#888';
        box.textContent = 'Grafik / SmartArt tidak didukung';
        parent.append(box);
        return;
    }
    const table = ctx.doc.createElement('table');
    table.style.borderCollapse = 'collapse';
    table.style.width = '100%';
    table.style.tableLayout = 'fixed';
    const cg = ctx.doc.createElement('colgroup');
    for (const gc of tbl.getElementsByTagName('a:gridCol')) {
        const col = ctx.doc.createElement('col');
        col.style.width = `${pt(attr(gc, 'w', 0))}pt`;
        cg.append(col);
    }
    table.append(cg);
    for (const tr of kids(tbl, 'a:tr')) {
        const row = ctx.doc.createElement('tr');
        row.style.height = `${pt(attr(tr, 'h', 0))}pt`;
        for (const tc of kids(tr, 'a:tc')) {
            if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') continue;
            const td = ctx.doc.createElement('td');
            if (attr(tc, 'gridSpan')) td.colSpan = Number(attr(tc, 'gridSpan'));
            if (attr(tc, 'rowSpan')) td.rowSpan = Number(attr(tc, 'rowSpan'));
            td.style.border = '0.75pt solid #999';
            td.style.verticalAlign = 'top';
            const tcPr = kid(tc, 'a:tcPr');
            const f = fillOf(tcPr, ctx.theme, ctx.mapClr);
            if (f) td.style.background = f;
            const body = kid(tc, 'a:txBody');
            if (body) renderText(body, td, ctx, {});
            td.style.position = 'static';
            td.style.display = 'table-cell';
            row.append(td);
        }
        table.append(row);
    }
    box.append(table);
    parent.append(box);
}
