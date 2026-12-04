import { mountTool, UserError } from '../core/shell.js';
import { el, field, readBytes, baseName, MIME } from '../core/util.js';
import { openPdf } from '../core/pdfjs.js';
import { ghostscript, encryptArgs } from '../core/gs.js';

export default function (root) {
    mountTool(root, {
        slug: 'kunci-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        runLabel: 'Kunci PDF',
        memoryFactor: 10,
        notice: 'Enkripsi standar PDF (RC4 128-bit) — cukup untuk mencegah dibuka sembarangan, bukan untuk rahasia tingkat tinggi. Simpan password Anda: file tidak bisa dibuka tanpanya.',
        options: () =>
            el('div grid gap-5 md:grid-cols-2',
                field('Password untuk membuka', el('input input', { type: 'password', name: 'password', autocomplete: 'new-password', minlength: 4 })),
                field('Ulangi password', el('input input', { type: 'password', name: 'password2', autocomplete: 'new-password' })),
                el('div space-y-2 md:col-span-2',
                    el('div field-label', 'Izin setelah dibuka'),
                    el('label check', el('input', { type: 'checkbox', name: 'allowPrint', checked: true }), el('span', 'Boleh dicetak')),
                    el('label check', el('input', { type: 'checkbox', name: 'allowCopy' }), el('span', 'Boleh menyalin teks')),
                    el('label check', el('input', { type: 'checkbox', name: 'allowEdit' }), el('span', 'Boleh mengedit / anotasi')),
                ),
            ),

        validate(files, opts) {
            if (!opts.password || opts.password.length < 4) throw new UserError('Password minimal 4 karakter.');
            if (opts.password !== opts.password2) throw new UserError('Kedua password tidak sama.');
        },

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            const doc = await openPdf(bytes);
            const pages = doc.numPages;
            await doc.destroy();
            progress(0.1, 'Memuat mesin enkripsi…');
            // Password pemilik acak: izin hanya bisa diubah oleh pemegang password pemilik
            const owner = crypto.getRandomValues(new Uint32Array(4)).join('-');
            const out = await ghostscript(bytes, encryptArgs({
                userPassword: opts.password,
                ownerPassword: owner,
                allowPrint: opts.allowPrint,
                allowCopy: opts.allowCopy,
                allowEdit: opts.allowEdit,
            }), { onPage: (p) => progress(0.15 + 0.8 * (p / pages), `Mengenkripsi halaman ${p}…`) });
            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name: `${baseName(file.name)}-terkunci.pdf`,
                note: 'PDF terkunci. Password tidak disimpan di mana pun.',
            }];
        },
    });
}
