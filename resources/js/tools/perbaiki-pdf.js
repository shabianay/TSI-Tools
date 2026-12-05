import { mountTool, UserError } from '../core/shell.js';
import { el, readBytes, baseName, MIME } from '../core/util.js';
import { loadPdfjs } from '../core/pdfjs.js';
import { ghostscript, rewriteArgs } from '../core/gs.js';
import { pdfTools, toBuffer } from '../core/pdf-worker-client.js';

/** Jumlah halaman yang bisa dibaca PDF.js (null = tidak bisa dibuka sama sekali). */
async function readablePages(bytes) {
    const pdfjsLib = await loadPdfjs();
    const task = pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false, stopAtErrors: false });
    try {
        const doc = await task.promise;
        let ok = 0;
        for (let i = 1; i <= doc.numPages; i++) {
            try {
                const page = await doc.getPage(i);
                await page.getOperatorList();
                page.cleanup();
                ok++;
            } catch {
                /* halaman ini rusak */
            }
        }
        return { pages: doc.numPages, ok };
    } catch (err) {
        if (err?.name === 'PasswordException') {
            throw new UserError('PDF ini dilindungi password.', { hint: 'Buka kuncinya dulu dengan alat Buka PDF Terkunci, lalu perbaiki.' });
        }
        return null;
    } finally {
        task.destroy();
    }
}

function looksLikePdf(bytes) {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
    return head.includes('%PDF-');
}

export default function (root) {
    mountTool(root, {
        slug: 'perbaiki-pdf',
        accept: '.pdf,application/pdf',
        exts: ['pdf'],
        acceptLabel: 'PDF',
        multiple: true,
        batch: true,
        runLabel: 'Perbaiki',
        options: () => el('p text-sm text-muted', 'Struktur PDF disusun ulang dengan dua cara, lalu dipilih hasil yang memulihkan halaman paling banyak. Isi halaman yang masih terbaca tidak diubah.'),
        memoryFactor: 10,
        notice: 'Untuk PDF yang tidak bisa dibuka, terpotong saat diunduh, atau error di aplikasi tertentu. Struktur file dibangun ulang; halaman yang datanya masih ada akan dipulihkan.',

        async run({ file, progress }) {
            const bytes = await readBytes(file);
            if (!looksLikePdf(bytes)) {
                throw new UserError('File ini bukan PDF.', { hint: 'Isinya tidak diawali tanda PDF. Mungkin file lain yang diberi nama .pdf, atau unduhan yang gagal total.' });
            }
            progress(0.05, 'Memeriksa kerusakan…');
            const before = await readablePages(bytes);

            const attempts = [
                async () => {
                    progress(0.15, 'Membangun ulang dengan mesin PDF…');
                    return ghostscript(bytes, rewriteArgs(), { onPage: (p) => progress(Math.min(0.85, 0.2 + p * 0.02), `Memulihkan halaman ${p}…`) });
                },
                async () => {
                    progress(0.6, 'Mencoba cara kedua…');
                    return new Uint8Array(await pdfTools().call('resave', { bytes: toBuffer(bytes) }));
                },
            ];

            let best = null;
            for (const attempt of attempts) {
                let out;
                try {
                    out = await attempt();
                } catch (err) {
                    if (err?.name === 'PasswordException') {
                        throw new UserError('PDF ini dilindungi password.', { hint: 'Buka kuncinya dulu dengan alat Buka PDF Terkunci, lalu perbaiki.' });
                    }
                    continue;
                }
                const check = await readablePages(out);
                if (check && check.ok > 0 && (!best || check.ok > best.check.ok)) best = { out, check };
                if (best && before && best.check.ok >= before.pages) break; // semua halaman terpulihkan
            }
            if (!best) {
                throw new UserError('PDF ini terlalu rusak untuk diperbaiki.', {
                    hint: 'Tidak ada halaman yang bisa dipulihkan. Coba unduh ulang file dari sumbernya, atau minta pengirim mengirim ulang.',
                });
            }

            const n = best.check.ok;
            let note;
            if (before && before.ok === before.pages && n >= before.pages) {
                note = `PDF ini tidak tampak rusak (${n} halaman terbaca). Struktur file tetap disusun ulang; coba file hasil ini di aplikasi yang sebelumnya error.`;
            } else if (before && n < before.pages) {
                note = `${n} dari ${before.pages} halaman berhasil dipulihkan. Halaman lain datanya sudah hilang atau rusak.`;
            } else {
                note = `Berhasil dipulihkan: ${n} halaman. Periksa isinya sebelum dipakai.`;
            }
            return [{
                blob: new Blob([best.out], { type: MIME.pdf }),
                name: `${baseName(file.name)}-diperbaiki.pdf`,
                note,
                logMessage: `${n} halaman dipulihkan`,
            }];
        },
    });
}
