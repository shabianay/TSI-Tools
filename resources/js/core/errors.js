/**
 * Error yang pesannya sudah ramah pengguna dan boleh ditampilkan apa adanya.
 */
export class UserError extends Error {
    constructor(message, { hint } = {}) {
        super(message);
        this.name = 'UserError';
        this.hint = hint;
    }
}

/** Ubah error teknis menjadi pesan yang jelas (PRD: file rusak, berpassword, terlalu besar). */
export function friendlyError(err) {
    if (!err) return { message: 'Terjadi kesalahan yang tidak diketahui.' };
    if (err instanceof UserError) return { message: err.message, hint: err.hint };

    const name = err.name || '';
    const msg = String(err.message || err);

    if (name === 'PasswordException' || /password|encrypt/i.test(msg)) {
        return {
            message: 'File ini dilindungi password atau terenkripsi.',
            hint: 'Untuk PDF, buka kuncinya dulu dengan alat Buka PDF Terkunci. File lain: buka kunci di aplikasi aslinya.',
        };
    }
    if (
        name === 'InvalidPDFException' ||
        /Invalid PDF|No PDF header|Failed to parse|is not a PDF|bad XRef|Invalid XRef|unexpected end|corrupt/i.test(msg)
    ) {
        return {
            message: 'File tampaknya rusak atau bukan format yang didukung.',
            hint: 'Coba buka file di aplikasi lain untuk memastikan file tidak rusak.',
        };
    }
    if (/zip|central directory|end of data|Corrupted/i.test(msg)) {
        return {
            message: 'File Office ini rusak atau formatnya tidak didukung.',
            hint: 'Hanya format modern (.docx, .xlsx, .pptx) yang didukung. File .doc/.xls/.ppt lama perlu disimpan ulang sebagai format baru.',
        };
    }
    if (
        name === 'RangeError' ||
        /out of memory|Array buffer allocation|allocation failed|Cannot enlarge memory|memory access out of bounds|OOM/i.test(msg)
    ) {
        return {
            message: 'File terlalu besar untuk memori perangkat ini.',
            hint: 'Tutup tab lain, proses lebih sedikit halaman, atau gunakan laptop dengan RAM lebih besar.',
        };
    }
    if (/decode|Unsupported image|EncodingError|source image/i.test(msg) || name === 'EncodingError') {
        return { message: 'Gambar tidak bisa dibaca. File mungkin rusak atau formatnya tidak didukung browser ini.' };
    }
    if (/Failed to fetch|NetworkError|Load failed|404/i.test(msg)) {
        return {
            message: 'Gagal memuat komponen pemroses dari server.',
            hint: 'Periksa koneksi internet lalu muat ulang halaman. (File Anda tidak dikirim ke mana pun.)',
        };
    }
    return { message: 'Proses gagal: ' + msg };
}

/** Peringatan dini bila ukuran file kemungkinan melebihi memori perangkat. */
export function memoryWarning(totalBytes, factor = 8) {
    const gb = navigator.deviceMemory || 4; // Chrome membulatkan dan membatasi ke 8
    const budget = (gb * 1024 ** 3) / 4; // anggap tab boleh memakai ~1/4 RAM
    if (totalBytes * factor > budget) {
        return `Ukuran file cukup besar untuk perangkat ini (perkiraan RAM ${gb} GB). Proses bisa lambat atau gagal; sebaiknya gunakan laptop.`;
    }
    return null;
}
