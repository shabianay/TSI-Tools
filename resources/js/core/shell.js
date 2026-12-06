import { el, formatBytes, percent, downloadBlob, formValues, extOf, nextFrame } from './util.js';
import { friendlyError, memoryWarning, UserError } from './errors.js';
import { canPreview, fillThumb, openPreview } from './file-preview.js';

/**
 * Kerangka umum setiap alat: 1) unggah  2) atur  3) unduh.
 *
 * cfg:
 *  - accept: string untuk <input accept>, mis. '.pdf'
 *  - exts: daftar ekstensi yang diterima, mis. ['pdf']
 *  - acceptLabel: teks yang ditampilkan, mis. 'PDF'
 *  - multiple: boleh banyak file
 *  - batch: jalankan run() per file secara bergiliran (proses massal)
 *  - notice: catatan batasan di bawah area unggah
 *  - options(api): Element berisi input ber-name (dibungkus <form>)
 *  - workspace(container, api): UI khusus setelah file dipilih (thumbnail, urutan)
 *  - ownFileList: workspace sudah menampilkan file sendiri (sembunyikan daftar standar)
 *  - run({ files, file, opts, progress, api }): Promise<Result[]>
 *    Result = { blob?, name, note?, status?: 'success'|'original', preview?, actions? }
 *  - runLabel: label tombol proses
 *  - memoryFactor: perkiraan kelipatan memori terhadap ukuran file
 */
const ICON = {
    check: '<svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
    x: '<svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    upload: '<svg viewBox="0 0 24 24" class="size-9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 14.5l3-3 3 3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    download: '<svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
};
const icon = (name, extra = '') => el('span inline-flex shrink-0 ' + extra, { html: ICON[name] });

export function mountTool(root, cfg) {
    const api = {
        files: [],
        state: {},
        root,
        cfg,
        refreshOptions: () => renderOptions(),
        setFiles,
    };

    let running = false;
    let workspaceReady = Promise.resolve(true);
    let results = [];

    root.innerHTML = '';

    // --- Langkah ---------------------------------------------------------
    const steps = el(
        'ol stepper mb-6 flex items-center gap-1.5 min-[360px]:gap-2 sm:gap-3',
        { 'aria-label': 'Langkah' },
        ['Unggah', 'Atur', 'Unduh'].map((label, i) =>
            el('li', { dataset: { step: i + 1 } },
                el('span dot', String(i + 1)),
                el('span label', label),
                i < 2 ? el('span ml-1 h-px w-3 bg-line-strong min-[360px]:w-6 sm:ml-2 sm:w-12', { 'aria-hidden': 'true' }) : null,
            ),
        ),
    );
    function setStep(n) {
        steps.querySelectorAll('li').forEach((li) => {
            const k = Number(li.dataset.step);
            li.classList.toggle('is-done', k < n);
            li.classList.toggle('is-current', k === n);
            if (k === n) li.setAttribute('aria-current', 'step');
            else li.removeAttribute('aria-current');
            const dot = li.querySelector('.dot');
            dot.innerHTML = '';
            if (k < n) dot.innerHTML = ICON.check;
            else dot.textContent = String(k);
        });
    }

    // --- Unggah ----------------------------------------------------------
    const input = el('input', { type: 'file', accept: cfg.accept, multiple: !!cfg.multiple, class: 'sr-only' });
    const pickBtn = el('span btn-primary pointer-events-none mt-1', cfg.multiple ? 'Pilih file' : 'Pilih file');
    const dropzone = el(
        'label dropzone group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong bg-white px-6 py-12 text-center shadow-panel transition-colors hover:border-brand/70 sm:py-16',
        input,
        el('span mb-1 text-slate transition-colors group-hover:text-accent', { html: ICON.upload }),
        el('span text-base font-semibold', 'Seret file ke sini'),
        el('span text-sm text-muted', `${cfg.acceptLabel}${cfg.multiple ? ' · boleh banyak file' : ''}`),
        el('span my-1 text-xs text-muted', 'atau'),
        pickBtn,
        el('span mt-3 inline-flex items-center gap-1.5 text-xs text-muted', icon('lock'), 'Diproses di perangkat ini, tidak diunggah'),
    );
    const notice = cfg.notice ? el('p mt-3 max-w-2xl text-[13px] leading-relaxed text-muted', { html: cfg.notice }) : null;

    const fileBar = el('div hidden mb-3 flex flex-wrap items-center gap-2');
    const fileList = el('ul hidden mb-5 card divide-y divide-line');
    let fileListGen = 0; // daftar dirender ulang → thumbnail lama dibuang
    const workspace = el('div hidden mb-5');

    // --- Atur ------------------------------------------------------------
    const optionsForm = el('form space-y-5', { onsubmit: (e) => e.preventDefault() });
    const warnBox = el('div hidden rounded-md border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn');
    const runBtn = el('button btn-primary max-sm:flex-1', { type: 'button', onclick: () => start() }, cfg.runLabel || 'Proses');
    const resetBtn = el('button btn-ghost max-sm:flex-1', { type: 'button', onclick: () => reset() }, 'Mulai lagi');
    const optionsCard = el('section hidden card mb-5',
        el('h2 border-b border-line px-5 py-3.5 text-[15px] font-semibold', 'Pengaturan'),
        el('div px-5 py-5', optionsForm, warnBox),
        el('div flex flex-wrap items-center gap-2 border-t border-line bg-canvas/60 px-5 py-3.5 rounded-b-lg', runBtn, resetBtn),
    );

    // --- Progres & hasil --------------------------------------------------
    const progressBar = el('div h-full w-0 rounded-full bg-brand transition-[width] duration-300 ease-out');
    const progressText = el('p mt-2 text-sm text-muted', 'Menyiapkan…');
    const progressCard = el('section hidden card p-5 mb-5', { 'aria-live': 'polite' },
        el('div mb-1 flex items-center justify-between text-sm',
            el('span font-semibold', 'Memproses di perangkat ini'),
            el('span progress-pct tabular-nums text-muted', '0%')),
        el('div mt-2 h-1.5 overflow-hidden rounded-full bg-line', progressBar),
        progressText,
    );
    const errorBox = el('section hidden mb-5 rounded-lg border border-bad/25 bg-bad-soft p-5', { role: 'alert' });
    const resultCard = el('section hidden card');

    root.append(steps, dropzone, notice || '', fileBar, fileList, workspace, optionsCard, progressCard, errorBox, resultCard);
    setStep(1);

    // --- Event unggah -----------------------------------------------------
    input.addEventListener('change', () => {
        addFiles([...input.files]);
        input.value = '';
    });
    ['dragenter', 'dragover'].forEach((ev) =>
        dropzone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropzone.classList.add('is-over');
        }),
    );
    ['dragleave', 'drop'].forEach((ev) =>
        dropzone.addEventListener(ev, (e) => {
            e.preventDefault();
            dropzone.classList.remove('is-over');
        }),
    );
    dropzone.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));

    // Seret file ke mana saja di halaman setelah file pertama dipilih
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => {
        if (!dropzone.contains(e.target) && e.dataTransfer?.files?.length && !running) {
            e.preventDefault();
            addFiles([...e.dataTransfer.files]);
        }
    });

    function addFiles(list) {
        if (running) return;
        // Begitu ada PDF dipilih, mulai unduh PDF.js di latar belakang (dipakai saat proses)
        if ([...list].some((f) => /\.pdf$/i.test(f.name))) import('./pdfjs.js').then((m) => m.preloadPdfjs()).catch(() => {});
        const okExt = cfg.exts || [];
        const accepted = [];
        const rejected = [];
        for (const f of list) {
            if (!okExt.length || okExt.includes(extOf(f.name))) accepted.push(f);
            else rejected.push(f.name);
        }
        hideError();
        if (rejected.length) {
            showError({
                message: `File tidak didukung: ${rejected.join(', ')}`,
                hint: `Alat ini menerima ${cfg.acceptLabel}.`,
            });
        }
        if (!accepted.length) return;
        setFiles(cfg.multiple ? [...api.files, ...accepted] : [accepted[0]]);
    }

    function setFiles(files) {
        api.files = files;
        clearResults();
        renderFiles();
    }

    async function renderFiles() {
        const has = api.files.length > 0;
        dropzone.classList.toggle('hidden', has);
        notice?.classList.toggle('hidden', has);
        optionsCard.classList.toggle('hidden', !has);
        setStep(has ? 2 : 1);

        fileBar.innerHTML = '';
        fileBar.classList.toggle('hidden', !has);
        if (has) {
            const total = api.files.reduce((s, f) => s + f.size, 0);
            const add = el('label btn-ghost btn-sm cursor-pointer', cfg.multiple ? '+ Tambah file' : 'Ganti file',
                el('input', { type: 'file', accept: cfg.accept, multiple: !!cfg.multiple, class: 'sr-only', onchange: (e) => { addFiles([...e.target.files]); e.target.value = ''; } }));
            fileBar.append(
                el('span text-sm text-muted', `${api.files.length} file · ${formatBytes(total)}`),
                el('span flex-1'),
                add,
                el('button btn-ghost btn-sm', { type: 'button', onclick: () => reset() }, 'Hapus semua'),
            );
        }

        // Daftar file standar (alat dengan workspace khusus menampilkan file sendiri)
        fileList.innerHTML = '';
        fileList.classList.toggle('hidden', !has || !!cfg.ownFileList);
        if (!cfg.ownFileList) {
            const listGen = ++fileListGen;
            const stale = () => listGen !== fileListGen;
            api.files.forEach((f, i) => {
                const badge = el('span w-11 shrink-0 rounded border border-line bg-canvas py-0.5 text-center text-[11px] font-semibold uppercase text-slate', extOf(f.name));
                const previewable = canPreview(f);
                const info = el('span block truncate text-xs text-muted', previewable ? 'Menyiapkan pratinjau…' : '');
                let lead = badge;
                let view = '';
                if (previewable) {
                    lead = el('button grid size-14 shrink-0 place-items-center overflow-hidden rounded border border-line bg-canvas p-0.5 transition-colors enabled:hover:border-brand', {
                        type: 'button', 'aria-label': `Pratinjau ${f.name}`, title: 'Lihat pratinjau', onclick: () => openPreview(f),
                    }, badge);
                    view = el('button btn-ghost btn-sm shrink-0', { type: 'button', onclick: () => openPreview(f) }, 'Lihat');
                    fillThumb(f, lead, info, stale).then((ok) => {
                        if (ok === false) {
                            view.remove();
                            lead.disabled = true;
                            lead.removeAttribute('title');
                        }
                    });
                }
                fileList.append(
                    el('li flex items-center gap-3 px-4 py-3 text-sm',
                        lead,
                        el('span min-w-0 flex-1',
                            el('span block truncate font-medium', { title: f.name }, f.name),
                            previewable ? info : ''),
                        view,
                        el('span hidden tabular-nums text-muted sm:inline', formatBytes(f.size)),
                        el('button -mr-1.5 grid size-9 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-bad-soft hover:text-bad', { type: 'button', 'aria-label': `Hapus ${f.name}`, onclick: () => setFiles(api.files.filter((_, k) => k !== i)) }, icon('x')),
                    ),
                );
            });
        }

        const total = api.files.reduce((s, f) => s + f.size, 0);
        const warn = has ? memoryWarning(total, cfg.memoryFactor || 8) : null;
        warnBox.classList.toggle('hidden', !warn);
        warnBox.textContent = warn || '';
        warnBox.classList.toggle('mt-4', !!warn);

        workspace.innerHTML = '';
        workspace.classList.toggle('hidden', !has || !cfg.workspace);
        renderOptions();
        // Workspace bisa lama (mis. pembaca HEIC diunduh dulu); tombol proses menunggu sampai siap
        const ready = has && cfg.workspace
            ? (async () => {
                try {
                    await cfg.workspace(workspace, api);
                    return true;
                } catch (err) {
                    console.error(err);
                    showError(friendlyError(err));
                    return false;
                }
            })()
            : Promise.resolve(true);
        workspaceReady = ready;
        await ready;
    }

    function renderOptions() {
        optionsForm.innerHTML = '';
        if (!api.files.length || !cfg.options) return;
        const node = cfg.options(api);
        if (node) optionsForm.append(node);
    }

    // --- Proses ----------------------------------------------------------
    function progress(fraction, text) {
        if (fraction != null) {
            const p = Math.max(0, Math.min(1, fraction));
            progressBar.style.width = `${(p * 100).toFixed(1)}%`;
            progressCard.querySelector('.progress-pct').textContent = `${Math.round(p * 100)}%`;
        }
        if (text) progressText.textContent = text;
    }

    async function start() {
        if (running || !api.files.length) return;
        hideError();
        clearResults();

        // Tunggu file selesai dibaca (thumbnail halaman, foto HEIC) sebelum memeriksa isian
        running = true;
        runBtn.disabled = true;
        const label = runBtn.textContent;
        runBtn.textContent = 'Menyiapkan file…';
        const ready = await workspaceReady;
        runBtn.textContent = label;
        running = false;
        runBtn.disabled = false;
        if (!ready) return; // error membaca file sudah ditampilkan
        let opts;
        try {
            opts = formValues(optionsForm);
            if (cfg.validate) await cfg.validate(api.files, opts, api);
        } catch (err) {
            showError(friendlyError(err));
            return;
        }

        running = true;
        runBtn.disabled = true;
        resetBtn.disabled = true;
        progressCard.classList.remove('hidden');
        progress(0, 'Menyiapkan…');
        const t0 = performance.now();

        if (cfg.batch && api.files.length > 1) {
            // Proses massal: file diproses bergiliran, kegagalan satu file tidak menghentikan yang lain
            const failures = [];
            for (let i = 0; i < api.files.length; i++) {
                const file = api.files[i];
                const t1 = performance.now();
                const sub = (f, text) => progress((i + (f ?? 0)) / api.files.length, `File ${i + 1}/${api.files.length} · ${file.name}${text ? ' — ' + text : ''}`);
                try {
                    await nextFrame();
                    const out = await cfg.run({ files: [file], file, opts, progress: sub, api });
                    results.push(...out);
                    log([file], out, null, performance.now() - t1);
                } catch (err) {
                    console.error(err);
                    const fe = friendlyError(err);
                    failures.push(`${file.name}: ${fe.message}`);
                    log([file], [], fe.message, performance.now() - t1);
                }
            }
            if (failures.length) showError({ message: `${failures.length} file gagal diproses.`, hint: failures.join('\n') });
        } else {
            try {
                await nextFrame();
                const out = await cfg.run({ files: api.files, file: api.files[0], opts, progress, api });
                results.push(...out);
                log(api.files, out, null, performance.now() - t0);
            } catch (err) {
                console.error(err);
                const fe = friendlyError(err);
                showError(fe);
                log(api.files, [], fe.message, performance.now() - t0);
            }
        }

        progress(1, 'Selesai');
        running = false;
        runBtn.disabled = false;
        resetBtn.disabled = false;
        setTimeout(() => progressCard.classList.add('hidden'), 400);
        renderResults(performance.now() - t0);
    }

    function renderResults(ms) {
        resultCard.innerHTML = '';
        if (!results.length) return;
        setStep(3);
        resultCard.classList.remove('hidden');

        const downloadable = results.filter((r) => r.blob);
        const header = el('div flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3.5',
            el('h2 text-[15px] font-semibold', 'Hasil'),
            el('span text-xs text-muted', `selesai dalam ${(ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} detik`),
            el('span flex-1'),
            downloadable.length > 1
                ? el('button btn-ghost btn-sm', { type: 'button', onclick: () => downloadZip(downloadable) }, icon('download'), 'Unduh semua (ZIP)')
                : null,
            el('button btn-danger btn-sm', { type: 'button', onclick: () => discardAll() }, 'Hapus hasil & file'),
        );
        resultCard.append(header);

        const list = el('ul divide-y divide-line');
        for (const r of results) {
            const before = r.sizeBefore;
            const after = r.blob?.size;
            let sizeInfo = null;
            if (after != null) {
                if (before) {
                    const saved = (1 - after / before) * 100;
                    sizeInfo = el('span text-sm tabular-nums',
                        el('span text-muted', `${formatBytes(before)} → `),
                        el('span font-semibold', formatBytes(after)),
                        saved > 0.05 ? el('span ml-2 rounded bg-ok-soft px-1.5 py-0.5 text-xs font-semibold text-ok ring-1 ring-inset ring-ok/20', `−${percent(saved)}`) : null,
                    );
                } else sizeInfo = el('span text-sm tabular-nums text-muted', formatBytes(after));
            }
            const li = el('li px-5 py-4',
                el('div flex flex-wrap items-center gap-3',
                    el('span min-w-0 flex-1 basis-48 truncate font-semibold', { title: r.name }, r.name),
                    sizeInfo,
                    ...(r.actions || []),
                    r.blob ? el('button btn-primary btn-sm', { type: 'button', onclick: () => downloadBlob(r.blob, r.name) }, icon('download'), 'Unduh') : null,
                ),
                r.note ? (r.note instanceof Node ? el('div mt-2', r.note) : el('p mt-2 text-sm text-muted', { html: r.note })) : null,
                r.preview ? el('div mt-3', r.preview) : null,
            );
            if (r.status === 'original') li.classList.add('bg-warn-soft/60');
            list.append(li);
        }
        resultCard.append(list);
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async function downloadZip(list) {
        const { default: JSZip } = await import('jszip');
        const zip = new JSZip();
        const used = new Set();
        for (const r of list) {
            let name = r.name;
            for (let k = 2; used.has(name); k++) name = r.name.replace(/(\.[^.]+)?$/, `-${k}$1`);
            used.add(name);
            zip.file(name, r.blob);
        }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
        downloadBlob(blob, `hasil-${cfg.slug}.zip`);
    }

    function clearResults() {
        for (const r of results) r.dispose?.();
        results = [];
        resultCard.innerHTML = '';
        resultCard.classList.add('hidden');
        if (api.files.length) setStep(2);
    }

    function discardAll() {
        reset();
        const msg = el('div mb-5 rounded-md border border-ok/25 bg-ok-soft px-4 py-3 text-sm text-ok', { role: 'status' }, 'Hasil dan file sudah dihapus dari memori browser.');
        root.prepend(msg);
        setTimeout(() => msg.remove(), 3000);
    }

    function reset() {
        if (running) return;
        api.state = {};
        hideError();
        setFiles([]);
    }

    function showError({ message, hint }) {
        errorBox.innerHTML = '';
        errorBox.append(el('p font-semibold text-bad', message));
        if (hint) errorBox.append(el('p mt-1 whitespace-pre-line text-sm', hint));
        errorBox.classList.remove('hidden');
    }
    function hideError() {
        errorBox.classList.add('hidden');
    }
    api.showError = showError;
    api.hideError = hideError;

    // --- Riwayat: hanya metadata yang dikirim -----------------------------
    function log(files, out, errorMessage, ms) {
        if (!root.dataset.logUrl) return; // pencatatan pengunjung dimatikan
        const sizeBefore = files.reduce((s, f) => s + f.size, 0);
        const outBlobs = out.filter((r) => r.blob);
        const sizeAfter = outBlobs.length ? outBlobs.reduce((s, r) => s + r.blob.size, 0) : null;
        const status = errorMessage ? 'failed' : out.some((r) => r.status === 'original') ? 'original' : 'success';
        const message = errorMessage || out.map((r) => r.logMessage).filter(Boolean).join(' ') || null;
        // Token CSRF hanya ada untuk pengelola. Pengunjung: nama file tidak pernah keluar dari perangkat, cukup jenisnya.
        const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
        const label = (f) => (csrf ? f.name : `file.${(/\.([a-z0-9]{1,5})$/i.exec(f.name)?.[1] || 'bin').toLowerCase()}`);
        const name = files.length > 1 ? `${label(files[0])} +${files.length - 1} lainnya` : files[0] ? label(files[0]) : '-';
        fetch(root.dataset.logUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                ...(csrf ? { 'X-CSRF-TOKEN': csrf } : {}),
            },
            body: JSON.stringify({
                tool: cfg.slug,
                file_name: name.slice(0, 255),
                file_count: files.length,
                size_before: sizeBefore,
                size_after: sizeAfter,
                status,
                message: message ? message.slice(0, 1000) : null,
                duration_ms: Math.round(ms),
            }),
        }).catch(() => {});
    }

    return api;
}

export { UserError };
