import { friendlyError } from './core/errors.js';

const tools = import.meta.glob('./tools/*.js');

const root = document.getElementById('tool-root');
if (root) {
    const loader = tools[`./tools/${root.dataset.tool}.js`];
    if (!loader) {
        root.innerHTML = '<div class="card p-6 text-sm text-bad">Alat tidak ditemukan.</div>';
    } else {
        loader()
            .then((m) => m.default(root))
            .catch((err) => {
                console.error(err);
                const fe = friendlyError(err);
                root.innerHTML = '';
                const box = document.createElement('div');
                box.className = 'rounded-xl border border-bad/30 bg-bad-soft p-5 text-sm';
                box.textContent = 'Gagal memuat alat. ' + fe.message;
                root.append(box);
            });
    }
}

// Pengganti handler inline (CSP tidak mengizinkan onsubmit/onchange di HTML)
document.addEventListener('submit', (e) => {
    const msg = e.target.closest?.('form[data-confirm]')?.dataset.confirm;
    if (msg && !window.confirm(msg)) e.preventDefault();
});
document.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-autosubmit]')) e.target.form?.requestSubmit();
});

const toolSearch = document.querySelector('[data-tool-search]');
if (toolSearch) import('./home-search.js').then((m) => m.initToolSearch(toolSearch));
