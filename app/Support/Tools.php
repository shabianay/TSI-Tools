<?php

namespace App\Support;

/**
 * Daftar alat. Semua pemrosesan file berjalan di browser; server hanya
 * menyajikan halaman. Kunci 'module' menunjuk ke resources/js/tools/<module>.js.
 */
class Tools
{
    public const GROUPS = [
        'kompresi' => 'Kompresi',
        'konversi' => 'Konversi',
        'foto' => 'Foto & Gambar',
        'ocr' => 'OCR',
        'edit' => 'Edit PDF',
    ];

    /** Kata lain yang sering dipakai orang saat mencari alat (pencarian di beranda). */
    public const KEYWORDS = [
        'kompres-pdf' => 'perkecil kecilkan ukuran mb kb compress shrink',
        'kompres-gambar' => 'perkecil kecilkan foto jpg png ukuran kb compress',
        'kompres-docx' => 'perkecil word pptx xlsx dokumen',
        'office-ke-pdf' => 'word excel powerpoint docx xlsx pptx convert',
        'pdf-ke-word' => 'docx edit convert',
        'gambar-ke-pdf' => 'foto jpg png scan ijazah convert',
        'pdf-ke-gambar' => 'jpg png foto convert',
        'pdf-ke-excel' => 'tabel xlsx spreadsheet',
        'pdf-ke-powerpoint' => 'ppt pptx slide presentasi',
        'ocr' => 'scan teks baca tulisan salin',
        'gabung-pdf' => 'satukan merge jadikan satu',
        'pisah-pdf' => 'split ambil halaman potong pecah',
        'putar-pdf' => 'rotate terbalik miring',
        'watermark-pdf' => 'tanda air salinan',
        'nomor-halaman' => 'page number penomoran',
        'kunci-pdf' => 'password proteksi amankan encrypt',
        'tanda-tangan-pdf' => 'ttd paraf sign signature',
        'perbaiki-pdf' => 'rusak error repair corrupt',
        'bandingkan-pdf' => 'compare beda revisi perbedaan',
        'buka-kunci-pdf' => 'unlock hapus password',
        'ubah-ukuran-foto' => 'pas foto resize 3x4 4x6 2x3 cpns lamaran crop potong',
        'ganti-background-foto' => 'latar background merah biru putih hapus transparan cpns',
        'ktp-satu-halaman' => 'fotokopi kartu sim npwp depan belakang',
        'heic-ke-jpg' => 'iphone heif foto',
        'ubah-format-gambar' => 'convert jpg png webp heic konversi',
    ];

    public static function all(): array
    {
        return [
            // P0
            'office-ke-pdf' => [
                'name' => 'Word, Excel, PowerPoint ke PDF',
                'desc' => 'DOCX, XLSX, atau PPTX menjadi PDF dengan teks tetap tajam.',
                'group' => 'konversi', 'priority' => 'P0', 'icon' => 'doc-pdf',
            ],
            'pdf-ke-word' => [
                'name' => 'PDF ke Word',
                'desc' => 'Ambil teks dan paragraf dari PDF ke DOCX yang bisa diedit.',
                'group' => 'konversi', 'priority' => 'P0', 'icon' => 'pdf-doc',
            ],
            'gambar-ke-pdf' => [
                'name' => 'Gambar ke PDF',
                'desc' => 'JPG, PNG, atau WebP menjadi satu PDF. Atur urutan, orientasi, margin.',
                'group' => 'konversi', 'priority' => 'P0', 'icon' => 'img-pdf',
            ],
            'pdf-ke-gambar' => [
                'name' => 'PDF ke Gambar',
                'desc' => 'Setiap halaman PDF menjadi JPG atau PNG.',
                'group' => 'konversi', 'priority' => 'P0', 'icon' => 'pdf-img',
            ],
            'kompres-pdf' => [
                'name' => 'Kompres PDF',
                'desc' => 'Perkecil PDF sampai di bawah 1 MB tanpa membuat teks buram. Bisa banyak file.',
                'group' => 'kompresi', 'priority' => 'P0', 'icon' => 'compress',
            ],
            'ocr' => [
                'name' => 'OCR Scan / Foto',
                'desc' => 'Scan atau foto menjadi PDF searchable, DOCX, atau TXT (Indonesia & Inggris).',
                'group' => 'ocr', 'priority' => 'P0', 'icon' => 'ocr',
            ],
            'gabung-pdf' => [
                'name' => 'Gabung PDF',
                'desc' => 'Satukan beberapa PDF, pilih dan urutkan halaman lewat thumbnail.',
                'group' => 'edit', 'priority' => 'P0', 'icon' => 'merge',
            ],
            'pisah-pdf' => [
                'name' => 'Pisah PDF',
                'desc' => 'Ambil halaman tertentu atau pecah PDF menjadi beberapa file.',
                'group' => 'edit', 'priority' => 'P0', 'icon' => 'split',
            ],
            // P1
            'kompres-gambar' => [
                'name' => 'Kompres Gambar',
                'desc' => 'Perkecil JPG, PNG, dan WebP. Bisa banyak file sekaligus.',
                'group' => 'kompresi', 'priority' => 'P1', 'icon' => 'img',
            ],
            'kompres-docx' => [
                'name' => 'Kompres DOCX',
                'desc' => 'Perkecil gambar di dalam Word (juga PPTX dan XLSX).',
                'group' => 'kompresi', 'priority' => 'P1', 'icon' => 'doc',
            ],
            'pdf-ke-excel' => [
                'name' => 'PDF ke Excel',
                'desc' => 'Ekstrak tabel dari PDF ke XLSX.',
                'group' => 'konversi', 'priority' => 'P1', 'icon' => 'table',
            ],
            'pdf-ke-powerpoint' => [
                'name' => 'PDF ke PowerPoint',
                'desc' => 'Setiap halaman PDF menjadi slide PPTX.',
                'group' => 'konversi', 'priority' => 'P1', 'icon' => 'slides',
            ],
            'putar-pdf' => [
                'name' => 'Putar PDF',
                'desc' => 'Putar semua halaman atau halaman tertentu.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'rotate',
            ],
            'watermark-pdf' => [
                'name' => 'Watermark PDF',
                'desc' => 'Tambahkan teks watermark di setiap halaman.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'stamp',
            ],
            'nomor-halaman' => [
                'name' => 'Nomor Halaman',
                'desc' => 'Tambahkan nomor halaman ke PDF.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'number',
            ],
            'kunci-pdf' => [
                'name' => 'Kunci PDF',
                'desc' => 'Lindungi PDF dengan password.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'lock',
            ],
            'tanda-tangan-pdf' => [
                'name' => 'Tanda Tangan PDF',
                'desc' => 'Gambar atau unggah tanda tangan, lalu tempel di halaman PDF. Bisa paraf di semua halaman.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'sign',
            ],
            'perbaiki-pdf' => [
                'name' => 'Perbaiki PDF',
                'desc' => 'Pulihkan PDF yang rusak, terpotong saat diunduh, atau tidak bisa dibuka.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'wrench',
            ],
            'bandingkan-pdf' => [
                'name' => 'Bandingkan PDF',
                'desc' => 'Temukan teks yang ditambah atau dihapus di antara dua versi PDF.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'compare',
            ],
            'ubah-ukuran-foto' => [
                'name' => 'Pas Foto & Ubah Ukuran',
                'desc' => 'Pas foto 2×3, 3×4, 4×6 dengan lembar cetak dan ganti warna latar, atau ubah ukuran piksel dan batas KB.',
                'group' => 'foto', 'priority' => 'P1', 'icon' => 'crop',
            ],
            'ganti-background-foto' => [
                'name' => 'Ganti Background Foto',
                'desc' => 'Ganti latar foto jadi merah, biru, putih, atau transparan dengan AI, langsung di perangkat.',
                'group' => 'foto', 'priority' => 'P1', 'icon' => 'person',
            ],
            'ktp-satu-halaman' => [
                'name' => 'KTP Bolak-balik 1 Halaman',
                'desc' => 'Foto depan dan belakang KTP/SIM/kartu disusun di satu A4, ukuran asli seperti fotokopi.',
                'group' => 'foto', 'priority' => 'P1', 'icon' => 'card',
            ],
            'heic-ke-jpg' => [
                'name' => 'HEIC ke JPG',
                'desc' => 'Ubah foto iPhone (HEIC) menjadi JPG agar bisa diunggah ke mana saja.',
                'group' => 'foto', 'priority' => 'P1', 'icon' => 'img',
            ],
            'ubah-format-gambar' => [
                'name' => 'Ubah Format Gambar',
                'desc' => 'JPG, PNG, WebP, HEIC, GIF, BMP menjadi JPG, PNG, atau WebP.',
                'group' => 'foto', 'priority' => 'P1', 'icon' => 'swap',
            ],
            'buka-kunci-pdf' => [
                'name' => 'Buka PDF Terkunci',
                'desc' => 'Hapus password dan batasan cetak/salin dari PDF yang Anda tahu password-nya.',
                'group' => 'edit', 'priority' => 'P1', 'icon' => 'unlock',
            ],
        ];
    }

    public static function find(string $slug): ?array
    {
        $tools = static::all();

        return isset($tools[$slug]) ? ['slug' => $slug] + $tools[$slug] : null;
    }

    public static function grouped(): array
    {
        $out = [];
        foreach (static::all() as $slug => $tool) {
            $out[$tool['group']][] = ['slug' => $slug] + $tool;
        }

        return $out;
    }
}
