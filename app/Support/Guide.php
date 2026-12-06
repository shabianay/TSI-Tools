<?php

namespace App\Support;

/**
 * Isi halaman Panduan. Setiap alat punya tiga atau empat langkah (unggah, atur, unduh);
 * gambar langkah ke-n ada di public/img/panduan/{slug}-{n}.jpg (screenshot aplikasi
 * dengan dokumen contoh fiktif). Langkah tanpa gambar tetap tampil sebagai teks.
 */
class Guide
{
    public static function for(string $slug): ?array
    {
        $g = self::all()[$slug] ?? null;
        if (! $g) {
            return null;
        }
        foreach ($g['steps'] as $i => &$step) {
            $file = "img/panduan/{$slug}-".($i + 1).'.jpg';
            $step['image'] = is_file(public_path($file)) ? asset($file) : null;
        }

        return $g;
    }

    /** Lebar & tinggi gambar panduan agar browser menyisakan tempat sebelum gambar dimuat. */
    public static function dimensions(?string $url): array
    {
        static $cache = [];
        if (! $url) {
            return [null, null];
        }
        $path = public_path(ltrim((string) parse_url($url, PHP_URL_PATH), '/'));

        return $cache[$path] ??= (is_file($path) && ($s = @getimagesize($path)) ? [$s[0], $s[1]] : [null, null]);
    }

    public static function image(string $name): ?string
    {
        $file = "img/panduan/{$name}.jpg";

        return is_file(public_path($file)) ? asset($file) : null;
    }

    public static function all(): array
    {
        // Daftar file standar menampilkan pratinjau (thumbnail + tombol Lihat) sebelum diproses
        $cekPdf = ' Setiap PDF tampil dengan gambar halaman pertama dan jumlah halamannya; klik **Lihat** untuk memeriksa semua halaman sebelum diproses.';
        $cekFoto = ' Setiap foto tampil dengan gambar kecil dan ukuran pikselnya; klik **Lihat** untuk memastikan foto yang dipilih sudah benar.';
        $unduh = 'Klik **Unduh**. Bila ada beberapa hasil, klik **Unduh semua (ZIP)**. Setelah selesai, klik **Hapus hasil & file** agar file hilang dari memori browser.';

        return [
            'kompres-pdf' => [
                'intro' => 'Memperkecil PDF agar muat di batas unggah portal (default di bawah 1 MB). Teks dan garis tidak pernah diubah menjadi gambar, jadi tetap tajam.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah, atau klik **Pilih file**. Boleh banyak file sekaligus; semuanya diproses bergiliran.'.$cekPdf],
                    ['title' => 'Atur target ukuran', 'body' => 'Biarkan **Kecilkan sampai di bawah 1 MB** tercentang, atau ubah angkanya sesuai batas portal (mis. 0,5 MB). Level **Seimbang** cocok untuk sebagian besar dokumen. Dua centang tambahan (abu-abu dan di bawah 100 dpi) hanya dipakai bila target tetap tidak tercapai. Klik **Kompres**.'],
                    ['title' => 'Periksa dan unduh', 'body' => 'Hasil menampilkan ukuran sebelum → sesudah, pengaturan yang dipakai, dan nilai SSIM (makin mendekati 1, makin mirip aslinya). Bandingkan pratinjau Sebelum/Sesudah, lalu klik **Unduh**.'],
                ],
                'tips' => [
                    'Bila muncul "Target belum tercapai", aplikasi sudah memberi hasil terkecil yang masih jelas. Coba centang opsi abu-abu, atau pecah PDF lewat Pisah PDF.',
                    'PDF yang isinya hampir semua teks biasanya sudah kecil dan sulit diperkecil lagi; file asli akan dikembalikan bila hasil tidak lebih kecil.',
                    'PDF berpassword harus dibuka kuncinya dulu.',
                ],
            ],
            'kompres-gambar' => [
                'intro' => 'Memperkecil foto atau hasil scan JPG, PNG, dan WebP, misalnya foto KTP atau pas foto untuk formulir online.',
                'steps' => [
                    ['title' => 'Pilih gambar', 'body' => 'Seret satu atau beberapa gambar ke kotak unggah, atau klik **Pilih file**.'.$cekFoto],
                    ['title' => 'Atur target dan format', 'body' => 'Atur target ukuran (default di bawah 1 MB). Aplikasi memperkecil dimensi lebih dulu baru kualitas, supaya tidak muncul kotak-kotak. **Format hasil** bisa dibiarkan "Sama seperti asli"; PNG besar otomatis diubah ke JPG bila perlu. Klik **Kompres**.'],
                    ['title' => 'Periksa dan unduh', 'body' => 'Klik pratinjau untuk membuka gambar ukuran penuh dan pastikan tulisannya terbaca. Lalu klik **Unduh**.'],
                ],
                'tips' => [
                    'Batas bawah: sisi terpanjang 1200 px dan kualitas 50, agar isi tetap jelas.',
                    'Gambar transparan (logo PNG) tidak diubah ke JPG; bila perlu kecil, pilih format WebP.',
                ],
            ],
            'kompres-docx' => [
                'intro' => 'Memperkecil gambar di dalam dokumen Word (juga PowerPoint dan Excel). Teks dan format tidak berubah.',
                'steps' => [
                    ['title' => 'Pilih dokumen', 'body' => 'Seret file DOCX, PPTX, atau XLSX ke kotak unggah.'],
                    ['title' => 'Atur target', 'body' => 'Atur target ukuran (default di bawah 1 MB) dan level awal. Klik **Kompres**.'],
                    ['title' => 'Unduh', 'body' => 'Hasil menyebutkan berapa gambar yang diperkecil dan ukurannya. Buka dokumen di Word untuk memeriksa, lalu kirim. '.$unduh],
                ],
                'tips' => [
                    'Dokumen tanpa gambar tidak bisa diperkecil; ukurannya berasal dari teks atau font.',
                    'Bila target tidak tercapai, ubah dokumen ke PDF lalu pakai Kompres PDF.',
                ],
            ],
            'office-ke-pdf' => [
                'intro' => 'Mengubah Word, Excel, atau PowerPoint menjadi PDF. Dokumen ditampilkan lalu disimpan lewat jendela cetak browser, sehingga teks tetap tajam dan bisa dicari.',
                'steps' => [
                    ['title' => 'Pilih dokumen', 'body' => 'Seret file DOCX, XLSX, atau PPTX ke kotak unggah.'],
                    ['title' => 'Atur kertas', 'body' => 'Pilih ukuran kertas dan orientasi. Untuk Excel, biarkan **Muatkan lebar tabel ke halaman** tercentang agar tabel tidak terpotong. Klik **Konversi**.'],
                    ['title' => 'Simpan sebagai PDF', 'body' => 'Periksa pratinjau, lalu klik **Simpan sebagai PDF**. Pada jendela cetak, pilih tujuan **Simpan sebagai PDF / Save as PDF**, biarkan margin "Default", lalu simpan.'],
                ],
                'tips' => [
                    'Tata letak yang rumit (kolom koran, text box mengambang) bisa sedikit bergeser; periksa pratinjau sebelum menyimpan.',
                    'Di HP, gunakan menu Bagikan → Cetak → Simpan PDF bila jendela cetak berbeda.',
                ],
            ],
            'pdf-ke-word' => [
                'intro' => 'Mengambil teks dan paragraf dari PDF menjadi dokumen Word yang bisa diedit. PDF hasil scan otomatis dibaca dengan OCR.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Pilih bahasa OCR', 'body' => 'Biarkan **Gunakan OCR untuk PDF tanpa lapisan teks** tercentang agar PDF hasil scan tetap terbaca. Bahasa hanya dipakai untuk scan; centang Indonesia dan Inggris untuk dokumen campuran. Klik **Ubah ke Word**.'],
                    ['title' => 'Unduh DOCX', 'body' => 'Klik **Unduh**, buka di Word, lalu rapikan bagian yang perlu. '.$unduh],
                ],
                'tips' => [
                    'Hasil terbaik untuk dokumen berparagraf biasa. Tabel dan kolom kompleks mungkin perlu dirapikan manual.',
                ],
            ],
            'gambar-ke-pdf' => [
                'intro' => 'Menggabungkan beberapa foto atau scan (JPG, PNG, WebP) menjadi satu PDF, misalnya foto halaman ijazah.',
                'steps' => [
                    ['title' => 'Pilih gambar', 'body' => 'Seret semua gambar sekaligus ke kotak unggah.'],
                    ['title' => 'Urutkan dan atur halaman', 'body' => 'Seret thumbnail untuk mengubah urutan; klik tanda silang untuk membuang gambar. Pilih ukuran kertas, orientasi, dan margin. Klik **Buat PDF**.'],
                    ['title' => 'Unduh PDF', 'body' => 'Klik **Unduh**. Bila ukurannya masih besar, lanjutkan dengan Kompres PDF.'],
                ],
                'tips' => ['Orientasi "Otomatis" mengikuti bentuk tiap gambar (tegak atau mendatar).'],
            ],
            'pdf-ke-gambar' => [
                'intro' => 'Mengubah setiap halaman PDF menjadi gambar JPG atau PNG.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Atur format dan resolusi', 'body' => 'Pilih JPG (lebih kecil) atau PNG (paling tajam), resolusi (150 dpi cukup untuk layar, 300 dpi untuk cetak), dan halaman yang diinginkan, mis. `1-3, 5`. Kosongkan untuk semua halaman. Klik **Ubah ke gambar**.'],
                    ['title' => 'Unduh gambar', 'body' => 'Setiap halaman menjadi satu file. '.$unduh],
                ],
                'tips' => [],
            ],
            'pdf-ke-excel' => [
                'intro' => 'Mengambil tabel dari PDF ke lembar Excel. Kolom dikenali dari posisi teks.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret PDF yang berisi tabel ke kotak unggah.'.$cekPdf],
                    ['title' => 'Atur susunan', 'body' => 'Pilih satu sheet per halaman atau semua di satu sheet, dan isi **Halaman** bila hanya sebagian yang berisi tabel. Biarkan **Ubah teks angka menjadi angka** tercentang agar kolom angka bisa dijumlahkan di Excel. Klik **Ubah ke Excel**.'],
                    ['title' => 'Unduh XLSX', 'body' => 'Klik **Unduh** dan periksa kolomnya di Excel.'],
                ],
                'tips' => ['Paling akurat untuk tabel yang rapi (laporan, rekap). PDF hasil scan perlu di-OCR dulu.'],
            ],
            'pdf-ke-powerpoint' => [
                'intro' => 'Mengubah setiap halaman PDF menjadi satu slide PowerPoint dengan tampilan persis seperti PDF.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Pilih resolusi', 'body' => 'Pilih resolusi gambar slide: **Ringan** untuk berbagi, **Standar**, atau **Tajam** untuk layar besar. Centang **Salin teks halaman ke catatan pembicara** bila teksnya ingin disalin atau diedit. Klik **Ubah ke PowerPoint**.'],
                    ['title' => 'Unduh PPTX', 'body' => 'Klik **Unduh** lalu buka di PowerPoint.'],
                ],
                'tips' => ['Isi slide berupa gambar halaman, sehingga teks di slide tidak bisa diedit langsung. Teksnya bisa diambil dari catatan pembicara bila opsi tersebut dicentang.'],
            ],
            'ocr' => [
                'intro' => 'Membaca tulisan dari scan atau foto (bahasa Indonesia dan Inggris) menjadi PDF yang bisa dicari, dokumen Word, atau teks biasa.',
                'steps' => [
                    ['title' => 'Pilih scan atau foto', 'body' => 'Seret PDF hasil scan atau foto JPG/PNG ke kotak unggah. Setiap file tampil dengan gambar kecil; klik **Lihat** untuk memastikan tulisannya cukup jelas.'],
                    ['title' => 'Pilih bahasa dan hasil', 'body' => 'Pilih bahasa dokumen dan bentuk hasil: **PDF searchable** (tampilan asli tetap, teks bisa dicari dan disalin), **Word**, atau **TXT**. Biarkan **Praproses** tercentang agar halaman miring diluruskan. Untuk PDF, isi **Halaman PDF** bila hanya sebagian yang perlu dibaca. Beberapa foto bisa digabung menjadi satu dokumen lewat centang **Gabungkan … gambar**. Klik **Jalankan OCR**.'],
                    ['title' => 'Periksa dan unduh', 'body' => 'Hasil menampilkan tingkat keyakinan OCR. Bila rendah, periksa ulang angka dan nama penting. '.$unduh],
                ],
                'tips' => [
                    'Pemakaian pertama mengunduh data bahasa (sekali saja, lalu tersimpan).',
                    'Foto yang terang, lurus, dan tidak buram memberi hasil terbaik. Tulisan tangan belum didukung.',
                ],
            ],
            'gabung-pdf' => [
                'intro' => 'Menyatukan beberapa PDF menjadi satu, sekaligus memilih dan mengurutkan halaman.',
                'steps' => [
                    ['title' => 'Pilih dua PDF atau lebih', 'body' => 'Seret semua PDF yang ingin digabung ke kotak unggah.'],
                    ['title' => 'Atur halaman', 'body' => 'Semua halaman tampil sebagai thumbnail. Seret thumbnail untuk mengubah urutan, klik untuk memilih atau membuang halaman. Klik **Gabungkan**.'],
                    ['title' => 'Unduh PDF gabungan', 'body' => 'Klik **Unduh**.'],
                ],
                'tips' => [],
            ],
            'pisah-pdf' => [
                'intro' => 'Mengambil halaman tertentu dari PDF atau memecahnya menjadi beberapa file.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu PDF ke kotak unggah.'],
                    ['title' => 'Pilih halaman dan cara pisah', 'body' => 'Klik thumbnail atau ketik halaman, mis. `1-3, 5`. Pilih hasil: satu PDF berisi halaman terpilih, setiap halaman jadi file terpisah, atau pecah tiap N halaman. Klik **Pisahkan**.'],
                    ['title' => 'Unduh', 'body' => $unduh],
                ],
                'tips' => [],
            ],
            'putar-pdf' => [
                'intro' => 'Memutar halaman PDF yang terbalik atau miring 90°.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu PDF ke kotak unggah.'],
                    ['title' => 'Putar halaman', 'body' => 'Klik thumbnail untuk memutar satu halaman 90° searah jarum jam (klik lagi untuk terus memutar), atau pakai tombol **Putar semua**: ↺ 90° kiri, ↻ 90° kanan, atau 180°. Klik **Simpan putaran**; tombol ini menolak bila belum ada halaman yang diputar.'],
                    ['title' => 'Unduh', 'body' => 'Klik **Unduh**.'],
                ],
                'tips' => [],
            ],
            'watermark-pdf' => [
                'intro' => 'Menambahkan teks watermark seperti "SALINAN" atau "Hanya untuk pendaftaran" di setiap halaman, agar dokumen tidak disalahgunakan.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Tulis watermark', 'body' => 'Isi teks watermark, lalu atur posisi, transparansi, warna, dan ukuran huruf. Klik **Tambahkan watermark**.'],
                    ['title' => 'Unduh', 'body' => 'Periksa hasil, lalu klik **Unduh**.'],
                ],
                'tips' => ['Untuk salinan KTP, tulis tujuan dan tanggal, mis. "Hanya untuk pendaftaran PT Contoh, 12/2026".'],
            ],
            'nomor-halaman' => [
                'intro' => 'Menambahkan nomor halaman ke PDF.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Atur nomor', 'body' => 'Pilih posisi, format (mis. "1" atau "Halaman 1 dari 5"), nomor awal, ukuran huruf, dan jarak dari tepi. Centang lewati halaman pertama bila ada sampul. Klik **Tambahkan nomor**.'],
                    ['title' => 'Unduh', 'body' => 'Klik **Unduh**.'],
                ],
                'tips' => [],
            ],
            'kunci-pdf' => [
                'intro' => 'Melindungi PDF dengan password agar tidak bisa dibuka sembarang orang.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu PDF ke kotak unggah.'.$cekPdf],
                    ['title' => 'Buat password', 'body' => 'Isi password dan ulangi sekali lagi. Atur izin: **Boleh dicetak**, **Boleh menyalin teks**, atau **Boleh mengedit / anotasi**. Klik **Kunci PDF**.'],
                    ['title' => 'Unduh', 'body' => 'Klik **Unduh** dan simpan password di tempat aman; password yang lupa tidak bisa dipulihkan.'],
                ],
                'tips' => ['Kirim password lewat jalur berbeda dari file-nya (mis. file lewat email, password lewat chat).'],
            ],
            'tanda-tangan-pdf' => [
                'intro' => 'Menempelkan tanda tangan (atau paraf) Anda di halaman PDF, tanpa mencetak dan memindai ulang.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret PDF yang akan ditandatangani ke kotak unggah.'],
                    ['title' => 'Buat tanda tangan', 'body' => 'Pilih warna tinta (**Hitam** atau **Biru**). Pilih **Gambar** lalu tulis tanda tangan dengan mouse, jari, atau stylus (**Hapus coretan** untuk mengulang). Atau pilih **Unggah foto** lalu **Pilih foto tanda tangan** di kertas putih; latar putih dihapus otomatis dan tinta diwarnai ulang agar rapi.'],
                    ['title' => 'Tempatkan', 'body' => 'Klik di halaman tempat tanda tangan diletakkan. Seret untuk memindahkan, tarik titik sudut untuk mengubah ukuran. Untuk paraf di setiap halaman, klik **Salin ke semua halaman (paraf)**.'],
                    ['title' => 'Simpan & unduh', 'body' => 'Klik **Simpan PDF bertanda tangan**, lalu **Unduh**.'],
                ],
                'tips' => [
                    'Ini tanda tangan berupa gambar, setara tanda tangan basah yang dipindai. Untuk dokumen yang mensyaratkan tanda tangan elektronik tersertifikasi, gunakan penyedia resmi.',
                    'Foto tanda tangan dengan pulpen hitam atau biru tebal di kertas putih polos agar hasilnya bersih.',
                ],
            ],
            'perbaiki-pdf' => [
                'intro' => 'Memulihkan PDF yang rusak: tidak bisa dibuka, terpotong saat diunduh, atau error di aplikasi tertentu.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret satu atau beberapa PDF yang bermasalah ke kotak unggah. File yang tidak bisa dibuka sama sekali ditandai **Tidak terbaca** di daftar; tetap lanjutkan, karena alat ini justru untuk file seperti itu.'],
                    ['title' => 'Perbaiki', 'body' => 'Klik **Perbaiki**. Struktur file dibangun ulang dan halaman yang datanya masih ada dipulihkan.'],
                    ['title' => 'Unduh', 'body' => 'Periksa keterangan jumlah halaman yang terpulihkan, lalu klik **Unduh**.'],
                ],
                'tips' => [
                    'Bila hanya sebagian halaman kembali, sisa datanya memang sudah hilang. Unduh ulang file dari sumbernya bila memungkinkan.',
                    'PDF yang terkunci password perlu dibuka dulu dengan **Buka PDF Terkunci**.',
                ],
            ],
            'bandingkan-pdf' => [
                'intro' => 'Membandingkan dua versi PDF, misalnya kontrak lama dan revisi, untuk menemukan bagian yang berubah.',
                'steps' => [
                    ['title' => 'Pilih dua PDF', 'body' => 'Pilih versi lama dan versi baru sekaligus. Bila urutannya terbalik, klik **Tukar lama & baru**.'],
                    ['title' => 'Pilih cara membandingkan', 'body' => '**Teks** menampilkan kata yang ditambah (hijau) dan dihapus (merah dicoret). **Tampilan** menandai perbedaan visual per halaman, cocok untuk hasil scan. Klik **Bandingkan**.'],
                    ['title' => 'Lihat & unduh laporan', 'body' => 'Perbedaan tampil langsung di halaman. Klik **Unduh** untuk menyimpan laporan (HTML untuk mode Teks, PDF untuk mode Tampilan).'],
                ],
                'tips' => ['Mode Teks tidak bisa membaca PDF hasil scan. Jalankan **OCR** dulu, atau pakai mode Tampilan.'],
            ],
            'ganti-background-foto' => [
                'intro' => 'Mengganti latar foto menjadi merah, biru, putih, warna lain, atau transparan, misalnya untuk pas foto CPNS, sekolah, dan instansi. Orang dipisahkan dari latar oleh AI yang berjalan di perangkat ini; foto tidak diunggah.',
                'steps' => [
                    ['title' => 'Pilih foto', 'body' => 'Seret satu atau beberapa foto (JPG, PNG, WebP, atau HEIC dari iPhone). Hasil terbaik: setengah badan, wajah menghadap depan, latar tidak ramai.'.$cekFoto],
                    ['title' => 'Pilih warna latar', 'body' => 'Pilih **Merah**, **Biru**, atau **Putih**. **Warna lain** membuka pemilih warna. **Transparan** menghapus latar dan menyimpan PNG. Klik **Ganti latar**. Pemakaian pertama mengunduh model AI ±10 MB sekali saja.'],
                    ['title' => 'Periksa dan unduh', 'body' => 'Periksa tepi rambut dan bahu di pratinjau, lalu klik **Unduh**. Untuk ukuran 3×4 atau 4×6 cm, lanjutkan ke **Pas Foto & Ubah Ukuran**.'],
                ],
                'tips' => [
                    'Foto dengan latar polos dan cahaya rata memberi tepi paling rapi.',
                    'Rambut yang sangat tipis atau benda yang dipegang kadang ikut terpotong; coba foto lain bila hasilnya kurang pas.',
                    'Pemrosesan memakai memori cukup besar. Di HP lama, tutup aplikasi lain bila proses terasa lambat.',
                ],
            ],
            'ubah-ukuran-foto' => [
                'intro' => 'Membuat pas foto ukuran 2×3, 3×4, atau 4×6 cm, atau mengubah ukuran foto ke piksel dan batas KB tertentu untuk formulir online.',
                'steps' => [
                    ['title' => 'Pilih foto', 'body' => 'Seret satu foto (JPG, PNG, WebP, atau HEIC dari iPhone).'.$cekFoto],
                    ['title' => 'Atur potongan', 'body' => 'Geser kotak ke wajah, lalu tarik titik di sudut kanan bawah untuk mengatur besar potongan. Sisakan sedikit ruang di atas kepala. Klik **↺ Putar kiri** atau **↻ Putar kanan** bila foto miring, dan **Atur ulang kotak** untuk mengulang potongan.'],
                    ['title' => 'Pilih ukuran & batas file', 'body' => 'Pilih **Pas foto** dan ukurannya (mis. 3 × 4 cm), atau **Ukuran bebas** dan isi lebar/tinggi piksel. Bila latar harus merah/biru/putih, pilih di **Warna latar**. Bila portal membatasi ukuran (mis. maksimal 200 KB), isi **Ukuran file maksimal**. Klik **Buat foto**.'],
                    ['title' => 'Unduh', 'body' => 'Unduh foto. Untuk pas foto tersedia juga **lembar cetak 4R** berisi beberapa foto, siap dicetak di studio foto.'],
                ],
                'tips' => [
                    'Pas foto dibuat pada 300 dpi, standar cetak foto.',
                    'Warna latar diganti oleh AI di perangkat ini; pemakaian pertama mengunduh model ±10 MB sekali. Periksa tepi rambut pada hasilnya.',
                    'Untuk mengganti latar tanpa memotong ukuran, pakai alat Ganti Background Foto.',
                ],
            ],
            'ktp-satu-halaman' => [
                'intro' => 'Menyusun foto depan dan belakang KTP, SIM, NPWP, atau kartu lain di satu halaman A4/F4 dengan ukuran asli, seperti hasil fotokopi.',
                'steps' => [
                    ['title' => 'Pilih foto kartu', 'body' => 'Pilih foto depan lalu belakang. Bisa beberapa kartu sekaligus; setiap dua foto dianggap satu kartu.'],
                    ['title' => 'Paskan potongan', 'body' => 'Geser dan tarik kotak di setiap foto sampai pas dengan tepi kartu. Klik ↻ bila foto miring.'],
                    ['title' => 'Pilih kertas & ukuran', 'body' => 'Pilih A4 atau F4. **Asli (100%)** sama dengan ukuran kartu sebenarnya; pilih 150% atau 200% bila diminta lebih besar. Pada **Hasil**, pilih **PDF + JPG** bila portal meminta gambar. Klik **Susun di satu halaman**.'],
                    ['title' => 'Unduh & cetak', 'body' => 'Unduh PDF (dan JPG bila dipilih), lalu cetak PDF dengan skala **100% / Ukuran sebenarnya**, bukan "Sesuaikan dengan halaman".'],
                ],
                'tips' => ['Untuk berkas yang dikirim online, tambahkan watermark tujuan dengan **Watermark PDF** agar salinan KTP tidak disalahgunakan.'],
            ],
            'heic-ke-jpg' => [
                'intro' => 'Mengubah foto iPhone berformat HEIC/HEIF menjadi JPG yang bisa dibuka dan diunggah di mana saja.',
                'steps' => [
                    ['title' => 'Pilih foto HEIC', 'body' => 'Seret satu atau banyak foto .heic sekaligus.'.$cekFoto],
                    ['title' => 'Ubah', 'body' => 'Pilih JPG (paling umum) atau PNG, lalu klik **Ubah ke JPG**. Pemakaian pertama mengunduh mesin pembaca HEIC sekali.'],
                    ['title' => 'Unduh', 'body' => $unduh],
                ],
                'tips' => ['Di iPhone, foto bisa langsung tersimpan sebagai JPG lewat Pengaturan → Kamera → Format → **Paling Kompatibel**.'],
            ],
            'ubah-format-gambar' => [
                'intro' => 'Mengubah format gambar: JPG, PNG, WebP, HEIC, GIF, BMP, atau AVIF menjadi JPG, PNG, atau WebP.',
                'steps' => [
                    ['title' => 'Pilih gambar', 'body' => 'Seret satu atau banyak gambar sekaligus.'.$cekFoto],
                    ['title' => 'Pilih format', 'body' => '**JPG** paling umum, **PNG** tanpa penurunan mutu dan mendukung transparan, **WebP** paling kecil. Atur kualitas bila perlu, lalu klik **Ubah format**.'],
                    ['title' => 'Unduh', 'body' => $unduh],
                ],
                'tips' => ['Data EXIF seperti lokasi foto tidak ikut tersimpan di hasil, jadi lebih aman dibagikan.'],
            ],
            'buka-kunci-pdf' => [
                'intro' => 'Menghapus password dan batasan (tidak boleh dicetak, disalin, atau diedit) dari PDF milik Anda, sehingga file bisa dibuka dan diolah tanpa password lagi.',
                'steps' => [
                    ['title' => 'Pilih PDF', 'body' => 'Seret PDF yang terkunci ke kotak unggah. PDF yang perlu password untuk dibuka ditandai **Terkunci · PDF berpassword** di daftar; isinya baru bisa dilihat setelah kuncinya dibuka.'],
                    ['title' => 'Isi password', 'body' => 'Isi password untuk membuka PDF. Bila PDF bisa dibuka tanpa password dan hanya dibatasi (tidak bisa dicetak/disalin), kosongkan saja. Klik **Buka kunci**.'],
                    ['title' => 'Unduh', 'body' => 'Klik **Unduh**. Hasilnya PDF biasa tanpa password dan tanpa batasan.'],
                ],
                'tips' => [
                    'Password tidak bisa ditebak atau dibobol oleh alat ini: tanpa password yang benar, PDF yang perlu password untuk dibuka tetap terkunci.',
                    'Hasil tanpa password bisa dibuka siapa pun. Simpan atau kirim dengan hati-hati, atau kunci lagi dengan **Kunci PDF**.',
                ],
            ],
        ];
    }
}
