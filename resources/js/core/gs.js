import { assetUrl } from './assets.js';

/* Worker Ghostscript memakai protokol sederhana {id, input, args}. */
const gsCall = (() => {
    let worker = null;
    let seq = 0;
    const pending = new Map();
    function ensure() {
        if (worker) return worker;
        worker = new Worker(assetUrl('workers/gs-worker.js'));
        worker.onmessage = (e) => {
            const { id, result, error, progress } = e.data;
            const p = pending.get(id);
            if (!p) return;
            if (progress) return p.onProgress?.(progress);
            pending.delete(id);
            if (error) {
                const err = new Error(error.message);
                err.name = error.name;
                p.reject(err);
            } else p.resolve(result);
        };
        worker.onerror = (e) => {
            const err = new Error(e.message || 'Gagal memuat Ghostscript');
            for (const p of pending.values()) p.reject(err);
            pending.clear();
            worker.terminate();
            worker = null;
        };
        return worker;
    }
    return (input, args, onProgress) =>
        new Promise((resolve, reject) => {
            const id = ++seq;
            pending.set(id, { resolve, reject, onProgress });
            ensure().postMessage({ id, input, args }, [input]);
        });
})();

export async function ghostscript(bytes, args, { onPage } = {}) {
    const input = bytes.slice().buffer;
    const res = await gsCall(input, args, (p) => onPage?.(p.page));
    return new Uint8Array(res.bytes);
}

/** Level kompresi sesuai PRD. QFactor ≈ skala tabel kuantisasi JPEG (kualitas IJG 85/75/60). */
export const LEVELS = {
    tinggi: { label: 'Kualitas tinggi', dpi: 220, jpeg: 85, qfactor: 0.3, use: 'Cetak', passJpeg: true },
    seimbang: { label: 'Seimbang', dpi: 150, jpeg: 75, qfactor: 0.5, use: 'Upload dan email', passJpeg: false },
    kecil: { label: 'Ukuran terkecil', dpi: 110, jpeg: 60, qfactor: 0.8, use: 'Batas ukuran ketat', passJpeg: false },
};

/**
 * Argumen pdfwrite untuk "kompres tanpa blur": teks & vektor tetap vektor, hanya gambar
 * yang di atas target resolusi yang diturunkan; font di-subset; duplikat dihapus.
 */
/** Kualitas JPEG IJG (1–100) → QFactor distiller (skala tabel kuantisasi). */
export function qfactorOf(q) {
    return Math.round((q >= 50 ? (200 - 2 * q) / 100 : 50 / q) * 100) / 100;
}

/**
 * Tangga pengaturan untuk mode "target ukuran", dari paling jelas ke paling kecil.
 * Anak tangga dengan `rendah: true` bisa membuat teks hasil scan kurang jelas,
 * jadi hanya dipakai bila pengguna mengizinkan. Teks/vektor asli tetap tajam di semua anak tangga.
 */
export const LADDER = [
    { dpi: 220, jpeg: 85 },
    { dpi: 180, jpeg: 80 },
    { dpi: 150, jpeg: 75 },
    { dpi: 130, jpeg: 70 },
    { dpi: 110, jpeg: 60 },
    { dpi: 100, jpeg: 55 },
    { dpi: 100, jpeg: 50, gray: true },
    { dpi: 85, jpeg: 50, rendah: true },
    { dpi: 72, jpeg: 45, rendah: true },
    { dpi: 72, jpeg: 40, gray: true, rendah: true },
];
export const LEVEL_START = { tinggi: 0, seimbang: 2, kecil: 4 };

export function compressArgs(levelOrSetting) {
    const L = typeof levelOrSetting === 'string' ? LEVELS[levelOrSetting] || LEVELS.seimbang : {
        dpi: levelOrSetting.dpi,
        qfactor: qfactorOf(levelOrSetting.jpeg),
        passJpeg: levelOrSetting.passJpeg ?? false,
        gray: levelOrSetting.gray,
    };
    const mono = Math.max(300, L.dpi * 2);
    const dict = `<< /QFactor ${L.qfactor} /Blend 1 /HSamples [2 1 1 2] /VSamples [2 1 1 2] >>`;
    return [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.5',
        '-dNOPAUSE',
        '-dBATCH',
        '-dSAFER',
        // gambar warna & abu-abu
        '-dDownsampleColorImages=true',
        '-dDownsampleGrayImages=true',
        '-dColorImageDownsampleType=/Bicubic',
        '-dGrayImageDownsampleType=/Bicubic',
        `-dColorImageResolution=${L.dpi}`,
        `-dGrayImageResolution=${L.dpi}`,
        // Hanya turunkan bila resolusi gambar melebihi target
        '-dColorImageDownsampleThreshold=1.0',
        '-dGrayImageDownsampleThreshold=1.0',
        // gambar hitam-putih (scan teks) dijaga tajam
        '-dDownsampleMonoImages=true',
        '-dMonoImageDownsampleType=/Subsample',
        `-dMonoImageResolution=${mono}`,
        '-dMonoImageDownsampleThreshold=1.0',
        `-dPassThroughJPEGImages=${L.passJpeg}`,
        '-dAutoFilterColorImages=true',
        '-dAutoFilterGrayImages=true',
        // font & data berlebih
        '-dSubsetFonts=true',
        '-dCompressFonts=true',
        '-dEmbedAllFonts=true',
        '-dDetectDuplicateImages=true',
        '-dCompressPages=true',
        '-dPreserveAnnots=true',
        // Ubah ke skala abu-abu (hanya bila diizinkan): gambar berwarna jadi ±3x lebih kecil
        ...(L.gray ? ['-sColorConversionStrategy=Gray', '-dProcessColorModel=/DeviceGray'] : []),
        '-sOutputFile=/out.pdf',
        '-c',
        `<< /ColorACSImageDict ${dict} /GrayACSImageDict ${dict} /ColorImageDict ${dict} /GrayImageDict ${dict} >> setdistillerparams`,
        '-f',
        '/in.pdf',
    ];
}

/**
 * Tulis ulang PDF lewat pdfwrite: menghapus enkripsi (password hanya dipakai untuk membaca masukan)
 * sekaligus membangun ulang struktur file yang rusak.
 */
export function rewriteArgs(password) {
    return [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.5',
        '-dNOPAUSE',
        '-dBATCH',
        '-dSAFER',
        '-dPreserveAnnots=true',
        '-dPassThroughJPEGImages=true',
        ...(password ? [`-sPDFPassword=${password}`] : []),
        '-sOutputFile=/out.pdf',
        '/in.pdf',
    ];
}

export const decryptArgs = rewriteArgs;

export function encryptArgs({ userPassword, ownerPassword, allowPrint = true, allowCopy = false, allowEdit = false }) {
    // Bit izin PDF (R3): 3=print, 4=modify, 5=copy, 6=annot, 9=fill, 10=extract, 11=assemble, 12=print hi-res
    let p = -3904; // semua bit izin mati (0xFFFFF0C0)
    if (allowPrint) p |= (1 << 2) | (1 << 11);
    if (allowEdit) p |= (1 << 3) | (1 << 5) | (1 << 8) | (1 << 10);
    if (allowCopy) p |= (1 << 4) | (1 << 9);
    return [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.5',
        '-dNOPAUSE',
        '-dBATCH',
        '-dSAFER',
        '-dPreserveAnnots=true',
        '-dPassThroughJPEGImages=true',
        `-sOwnerPassword=${ownerPassword || userPassword}`,
        `-sUserPassword=${userPassword}`,
        '-dEncryptionR=3',
        '-dKeyLength=128',
        `-dPermissions=${p}`,
        '-sOutputFile=/out.pdf',
        '-f',
        '/in.pdf',
    ];
}
