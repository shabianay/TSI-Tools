/** Pencarian alat di beranda: menyaring kartu alat langsung saat mengetik. */
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[×]/g, 'x');

export function initToolSearch(input) {
    const groups = [...document.querySelectorAll('[data-tool-group]')];
    const items = [...document.querySelectorAll('[data-tool-item]')].map((li) => ({ li, text: norm(li.dataset.search || '') }));
    const empty = document.querySelector('[data-tool-empty]');
    const status = document.querySelector('[data-tool-search-status]');
    const chips = document.querySelector('[data-group-chips]');

    function apply() {
        const words = norm(input.value).trim().split(/\s+/).filter(Boolean);
        let shown = 0;
        for (const { li, text } of items) {
            const ok = words.every((w) => text.includes(w));
            li.hidden = !ok;
            if (ok) shown++;
        }
        for (const g of groups) {
            const n = g.querySelectorAll('[data-tool-item]:not([hidden])').length;
            g.hidden = n === 0;
            const count = g.querySelector('[data-group-count]');
            if (count) count.textContent = `${n} alat`;
        }
        const searching = words.length > 0;
        empty?.classList.toggle('hidden', shown > 0);
        chips?.classList.toggle('hidden', searching);
        if (status) status.textContent = searching ? (shown ? `${shown} alat cocok` : '') : '';
    }

    input.addEventListener('input', apply);
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && input.value) {
            input.value = '';
            apply();
        }
        // Enter: buka alat pertama yang cocok
        if (e.key === 'Enter') {
            const first = items.find((it) => !it.li.hidden && input.value.trim());
            if (first) first.li.querySelector('a')?.click();
        }
    });
    document.querySelector('[data-tool-search-clear]')?.addEventListener('click', () => {
        input.value = '';
        apply();
        input.focus();
    });
    // Tombol "kembali" browser bisa mengisi ulang kolom pencarian
    if (input.value) apply();
}
