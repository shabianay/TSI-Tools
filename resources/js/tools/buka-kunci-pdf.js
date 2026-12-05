import { mountTool, UserError } from '../core/shell.js';
import { el, field, readBytes, baseName, MIME } from '../core/util.js';
import { loadPdfjs } from '../core/pdfjs.js';
import { ghostscript, decryptArgs } from '../core/gs.js';

/** PDF terenkripsi selalu punya entri /Encrypt di trailer-nya (biasanya di akhir file). */
function isEncrypted(bytes) {
    const latin1 = (a) => new TextDecoder('latin1').decode(a);
    const re = /\/Encrypt\s*(\d+\s+\d+\s+R|<<)/;
    const tail = latin1(bytes.subarray(Math.max(0, bytes.length - 64 * 1024)));
    const head = latin1(bytes.subarray(0, Math.min(bytes.length, 64 * 1024)));
    if (re.test(tail) || re.test(head)) return true;
    // Jarang: trailer di tengah file (update bertingkat). Periksa seluruh file per potongan.
    const step = 4 * 1024 * 1024;
    for (let i = 0; i < bytes.length; i += step) {
        if (re.test(latin1(bytes.subarray(i, Math.min(bytes.length, i + step + 64))))) return true;
    }
    return false;
}

/** Cek password dengan PDF.js dulu agar pesan salahnya jelas, lalu kembalikan jumlah halaman. */
async function checkPassword(bytes, password) {
    const pdfjsLib = await loadPdfjs();
    const task = pdfjsLib.getDocument({ data: bytes.slice(), password: password || undefined, isEvalSupported: false });
    try {
        const doc = await task.promise;
        const pages = doc.numPages;
        await task.destroy();
        return pages;
    } catch (err) {
        task.destroy?.();
        if (err?.name === 'PasswordException') {
            // code 1 = butuh password, 2 = password salah
            throw new UserError(password ? 'Password salah.' : 'PDF ini perlu password untuk dibuka.', {
                hint: password
                    ? 'Periksa huruf besar/kecil dan tata letak keyboard, lalu coba lagi.'
                    : 'Isi password PDF di kolom Password, lalu klik Buka kunci lagi.',
            });
        }
        if (err?.name === 'InvalidPDFException' || err?.name === 'FormatError') {
            throw new UserError('PDF rusak atau bukan file PDF yang valid.');
        }
        throw err;
    }
}

export default function (root) {
    mountTool(root, {
        slug: 'buka-kunci-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        runLabel: 'Buka kunci',
        memoryFactor: 10,
        notice: 'Untuk PDF milik Anda atau yang Anda berhak buka. Alat ini <strong>tidak menebak password</strong>: PDF yang perlu password untuk dibuka hanya bisa dibuka dengan password yang benar. Batasan cetak/salin/edit bisa dihapus tanpa password.',
        options: () =>
            el('div grid gap-5 md:grid-cols-2',
                field('Password PDF', el('input input', { type: 'password', name: 'password', autocomplete: 'off', spellcheck: 'false' }),
                    'Kosongkan bila PDF bisa dibuka tanpa password dan hanya dibatasi (tidak bisa dicetak/disalin).'),
            ),

        async run({ file, opts, progress }) {
            const bytes = await readBytes(file);
            if (!isEncrypted(bytes)) {
                await checkPassword(bytes, ''); // file rusak → pesan "PDF rusak"
                throw new UserError('PDF ini tidak dikunci.', { hint: 'File sudah bisa dibuka, dicetak, dan disalin tanpa password.' });
            }
            progress(0.05, 'Memeriksa password…');
            const pages = await checkPassword(bytes, opts.password);
            progress(0.1, 'Memuat mesin PDF…');
            const out = await ghostscript(bytes, decryptArgs(opts.password),
                { onPage: (p) => progress(0.15 + 0.8 * (p / pages), `Menulis ulang halaman ${p}…`) });
            if (isEncrypted(out)) {
                throw new UserError('Kunci PDF ini tidak bisa dihapus.', { hint: 'Jenis enkripsi file ini belum didukung.' });
            }
            return [{
                blob: new Blob([out], { type: MIME.pdf }),
                name: `${baseName(file.name)}-terbuka.pdf`,
                note: 'Password dan batasan sudah dihapus. Siapa pun yang punya file ini kini bisa membukanya.',
            }];
        },
    });
}
