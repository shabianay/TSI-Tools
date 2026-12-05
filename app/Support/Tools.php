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
        'ocr' => 'OCR',
        'edit' => 'Edit PDF',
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
