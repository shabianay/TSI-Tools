<?php

namespace App\Support;

/**
 * Teks penjelasan di bawah setiap alat (dirender server, jadi terbaca mesin pencari tanpa JavaScript).
 *
 * title   judul tab & hasil pencarian, tanpa nama situs (maks. ±45 huruf)
 * meta    deskripsi di hasil pencarian (maks. 160 huruf)
 * guide   judul halaman panduannya
 * heading judul bagian penjelasan
 * body    paragraf penjelasan
 * faq     [pertanyaan, jawaban]
 * next    slug alat yang biasa dipakai bersama
 *
 * Tulis hanya yang benar-benar dilakukan alatnya. Bila perilaku alat berubah, ubah juga di sini dan di Guide.
 * Teks mendukung markdown satu baris (**tebal**).
 */
class ToolContent
{
    public static function for(string $slug): ?array
    {
        return self::all()[$slug] ?? null;
    }

    public static function all(): array
    {
        return [
            'kompres-pdf' => [
                'title' => 'Kompres PDF di Bawah 1 MB, Teks Tetap Tajam',
                'meta' => 'Kompres PDF sampai di bawah 1 MB, 500 KB, atau batas lain tanpa membuat teks buram. Gratis, tanpa daftar, dan file tidak diunggah ke server.',
                'guide' => 'Cara Kompres PDF di Bawah 1 MB',
                'heading' => 'Kompres PDF agar lolos batas ukuran unggah',
                'body' => [
                    'Banyak portal pendaftaran hanya menerima PDF di bawah 1 MB, bahkan ada yang membatasi 500 KB atau 200 KB. Isi batas itu sebagai target, lalu alat ini mencoba beberapa tingkat kompresi sampai ukurannya masuk.',
                    'Yang diperkecil adalah gambar di dalam PDF. Teks dan garis tidak diubah menjadi gambar, sehingga tulisan tetap tajam saat diperbesar dan tetap bisa dicari atau disalin. Setelah selesai Anda bisa membandingkan tampilan sebelum dan sesudah sebelum mengunduh.',
                ],
                'faq' => [
                    ['Bagaimana kalau target ukuran tidak tercapai?', 'Anda tetap mendapat hasil terkecil yang masih jelas dibaca, disertai keterangan bahwa target belum tercapai. Coba centang opsi abu-abu, atau pecah dokumennya dengan Pisah PDF.'],
                    ['Kenapa ukuran PDF saya hampir tidak berubah?', 'PDF yang isinya hampir semua teks memang sudah kecil. Bila hasil kompresi tidak lebih kecil, file asli yang dikembalikan.'],
                    ['Bisa kompres banyak PDF sekaligus?', 'Bisa. Pilih beberapa file sekaligus, semuanya diproses bergiliran dan bisa diunduh dalam satu ZIP.'],
                    ['Apakah PDF berpassword bisa dikompres?', 'Buka dulu kuncinya dengan alat Buka PDF Terkunci, lalu kompres hasilnya.'],
                ],
                'next' => ['pisah-pdf', 'gabung-pdf', 'buka-kunci-pdf'],
            ],
            'kompres-gambar' => [
                'title' => 'Kompres Foto JPG & PNG Sesuai Batas KB/MB',
                'meta' => 'Perkecil ukuran foto JPG, PNG, dan WebP sesuai batas KB atau MB formulir online. Bisa banyak foto sekaligus, gratis, dan foto tidak diunggah.',
                'guide' => 'Cara Mengecilkan Ukuran Foto JPG dan PNG',
                'heading' => 'Mengecilkan ukuran foto tanpa membuatnya pecah',
                'body' => [
                    'Foto dari kamera HP biasanya berukuran beberapa MB, sedangkan formulir online sering meminta jauh lebih kecil. Tentukan ukuran maksimalnya, dan setiap foto diperkecil sampai masuk batas itu.',
                    'Dimensi foto dikurangi lebih dulu, baru kualitasnya. Urutan ini membuat hasil tidak cepat muncul kotak-kotak, dan tulisan pada foto KTP atau ijazah tetap terbaca. Batas bawahnya 1200 piksel di sisi terpanjang agar isinya tidak hilang.',
                ],
                'faq' => [
                    ['Format apa saja yang didukung?', 'JPG, PNG, dan WebP. Foto iPhone berformat HEIC bisa diubah dulu lewat alat HEIC ke JPG.'],
                    ['Apakah PNG berubah menjadi JPG?', 'PNG yang besar bisa diubah ke JPG bila itu diperlukan untuk mencapai target. Gambar dengan latar transparan, misalnya logo, tidak diubah ke JPG. Untuk gambar seperti itu pilih WebP.'],
                    ['Bagaimana kalau harus tepat ukuran pas foto?', 'Pakai alat Pas Foto & Ubah Ukuran. Di sana Anda bisa mengatur 3×4 cm atau ukuran piksel sekaligus batas KB-nya.'],
                ],
                'next' => ['ubah-ukuran-foto', 'heic-ke-jpg', 'gambar-ke-pdf'],
            ],
            'kompres-docx' => [
                'title' => 'Kompres Word, PowerPoint & Excel Online',
                'meta' => 'Perkecil ukuran file Word (DOCX), PowerPoint (PPTX), dan Excel (XLSX) yang berisi banyak gambar. Teks dan format tidak berubah. Gratis.',
                'guide' => 'Cara Mengecilkan Ukuran File Word',
                'heading' => 'Mengecilkan file Word yang penuh gambar',
                'body' => [
                    'Skripsi, laporan kegiatan, atau proposal sering membengkak karena foto di dalamnya disimpan dalam ukuran asli kamera. Alat ini mengecilkan gambar di dalam dokumen, sedangkan teks, tabel, dan tata letaknya dibiarkan seperti semula.',
                    'Hasilnya tetap file Word, PowerPoint, atau Excel biasa yang bisa diedit lagi. Setelah selesai, jumlah gambar yang diperkecil dan ukuran barunya ditampilkan.',
                ],
                'faq' => [
                    ['Kenapa dokumen saya tidak bertambah kecil?', 'Dokumen tanpa gambar tidak punya bagian yang bisa diperkecil. Ukurannya berasal dari teks, font, atau objek lain, jadi file asli yang dikembalikan.'],
                    ['Apakah format lama seperti .doc didukung?', 'Belum. Buka file .doc di Word, simpan sebagai .docx, lalu kompres.'],
                    ['Target ukurannya masih belum tercapai, apa solusinya?', 'Ubah dokumen ke PDF lebih dulu, kemudian kecilkan dengan Kompres PDF.'],
                ],
                'next' => ['office-ke-pdf', 'kompres-pdf'],
            ],
            'office-ke-pdf' => [
                'title' => 'Ubah Word, Excel & PowerPoint ke PDF Gratis',
                'meta' => 'Ubah Word ke PDF, Excel ke PDF, dan PowerPoint ke PDF langsung di browser. Teks tetap tajam dan bisa dicari. Tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Mengubah Word, Excel, dan PowerPoint ke PDF',
                'heading' => 'Word ke PDF, Excel ke PDF, dan PowerPoint ke PDF dalam satu alat',
                'body' => [
                    'Surat lamaran, laporan, dan presentasi lebih aman dikirim sebagai PDF karena tampilannya sama di setiap perangkat. Pilih file DOCX, XLSX, atau PPTX, periksa pratinjaunya, lalu simpan sebagai PDF.',
                    'Dokumen disimpan lewat jendela cetak browser, sehingga tulisan di PDF tetap berupa teks: tajam saat dicetak dan bisa dicari. Untuk Excel tersedia pilihan agar lebar tabel dimuatkan ke halaman, supaya kolom paling kanan tidak terpotong.',
                ],
                'faq' => [
                    ['Kenapa muncul jendela cetak?', 'Jendela itu dipakai untuk menyimpan PDF. Pilih tujuan **Simpan sebagai PDF** (bukan printer), biarkan margin Default, lalu simpan.'],
                    ['Apakah tata letaknya sama persis dengan Word?', 'Dokumen biasa umumnya sama. Tata letak rumit seperti kolom koran atau kotak teks mengambang bisa sedikit bergeser, jadi periksa pratinjau sebelum menyimpan.'],
                    ['Apakah perlu Microsoft Office?', 'Tidak. Dokumen dibuka dan ditampilkan langsung di browser.'],
                ],
                'next' => ['kompres-pdf', 'gabung-pdf', 'tanda-tangan-pdf'],
            ],
            'pdf-ke-word' => [
                'title' => 'PDF ke Word Gratis, Termasuk PDF Hasil Scan',
                'meta' => 'Ubah PDF ke Word (DOCX) yang bisa diedit, termasuk PDF hasil scan dengan OCR bahasa Indonesia. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Mengubah PDF ke Word',
                'heading' => 'Mengubah PDF menjadi Word yang bisa diedit',
                'body' => [
                    'Alat ini mengambil teks dan paragraf dari PDF, lalu menyusunnya menjadi dokumen DOCX. Cocok bila Anda perlu memperbaiki surat, menyalin isi laporan, atau memakai ulang dokumen yang file Word-nya sudah hilang.',
                    'PDF hasil scan sebenarnya berisi foto halaman, bukan teks. Untuk file seperti itu tulisan dibaca dulu dengan OCR dalam bahasa Indonesia dan Inggris. Tingkat keyakinan pembacaannya ikut ditampilkan, supaya Anda tahu apakah hasilnya perlu diperiksa lebih teliti.',
                ],
                'faq' => [
                    ['Apakah tampilannya sama persis dengan PDF?', 'Tidak selalu. Yang diutamakan adalah teks dan paragrafnya. Tabel dan halaman berkolom mungkin perlu dirapikan di Word.'],
                    ['Bagaimana kalau isi PDF-nya tabel?', 'Gunakan PDF ke Excel agar setiap nilai masuk ke kolomnya sendiri.'],
                    ['Kenapa pemakaian pertama lebih lama?', 'Untuk PDF hasil scan, browser mengunduh data bahasa OCR satu kali. Pemakaian berikutnya langsung memakai data yang sudah tersimpan.'],
                ],
                'next' => ['ocr', 'pdf-ke-excel', 'office-ke-pdf'],
            ],
            'gambar-ke-pdf' => [
                'title' => 'Gabungkan Foto JPG Menjadi Satu PDF',
                'meta' => 'Ubah foto JPG, PNG, atau WebP menjadi satu file PDF. Atur urutan, ukuran kertas A4 atau F4, dan margin. Gratis, foto tidak diunggah.',
                'guide' => 'Cara Mengubah Foto JPG Menjadi PDF',
                'heading' => 'Menyatukan foto dokumen menjadi satu file PDF',
                'body' => [
                    'Foto ijazah, transkrip, sertifikat, atau nota sering diminta dalam satu PDF. Pilih semua fotonya sekaligus, seret untuk mengatur urutan, lalu jadikan satu file yang halamannya rapi.',
                    'Setiap gambar menjadi satu halaman. Ukuran kertas bisa A4, F4, Letter, atau mengikuti ukuran gambar. Pada orientasi **Otomatis**, foto tegak dan foto mendatar masing-masing mendapat halaman yang sesuai bentuknya.',
                ],
                'faq' => [
                    ['Bagaimana kalau PDF-nya terlalu besar?', 'Foto kamera memang berukuran besar. Setelah PDF jadi, perkecil dengan Kompres PDF sampai masuk batas unggah.'],
                    ['Bisakah foto iPhone langsung dipakai?', 'Foto HEIC perlu diubah dulu lewat HEIC ke JPG, lalu hasilnya dimasukkan ke alat ini.'],
                    ['Apakah tulisan di foto bisa dicari?', 'Tidak, karena isinya tetap gambar. Bila perlu teks yang bisa dicari dan disalin, pakai OCR Scan / Foto.'],
                ],
                'next' => ['kompres-pdf', 'ktp-satu-halaman', 'ocr'],
            ],
            'pdf-ke-gambar' => [
                'title' => 'PDF ke JPG atau PNG, Semua Halaman',
                'meta' => 'Ubah PDF ke JPG atau PNG per halaman. Pilih resolusi sampai 300 dpi dan halaman tertentu saja. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Mengubah PDF ke JPG atau PNG',
                'heading' => 'Mengubah halaman PDF menjadi gambar',
                'body' => [
                    'Ada formulir yang hanya menerima foto, ada pula dokumen yang lebih mudah dibagikan di grup chat sebagai gambar. Alat ini menyimpan setiap halaman PDF menjadi satu file JPG atau PNG.',
                    'Untuk dilihat di layar, 150 dpi sudah cukup. Untuk dicetak, pilih 300 dpi. JPG menghasilkan file yang lebih kecil, sedangkan PNG paling tajam untuk halaman yang berisi teks dan garis tipis.',
                ],
                'faq' => [
                    ['Bisa mengambil beberapa halaman saja?', 'Bisa. Tulis nomornya, misalnya **1-3, 5**. Kosongkan bila ingin semua halaman.'],
                    ['Bagaimana mengunduh banyak halaman sekaligus?', 'Klik **Unduh semua (ZIP)**. Semua gambar masuk ke satu file ZIP.'],
                    ['Gambarnya masih terlalu besar untuk diunggah?', 'Pilih JPG dengan resolusi lebih rendah, atau kecilkan hasilnya dengan Kompres Gambar.'],
                ],
                'next' => ['kompres-gambar', 'gambar-ke-pdf', 'pdf-ke-powerpoint'],
            ],
            'pdf-ke-excel' => [
                'title' => 'PDF ke Excel: Ambil Tabel dari PDF',
                'meta' => 'Ubah tabel di PDF menjadi Excel (XLSX) dengan angka yang bisa langsung dijumlahkan. Gratis, tanpa daftar, dan file tidak diunggah ke server.',
                'guide' => 'Cara Mengubah PDF ke Excel',
                'heading' => 'Memindahkan tabel PDF ke Excel tanpa mengetik ulang',
                'body' => [
                    'Rekap keuangan, daftar harga, dan laporan sering dibagikan sebagai PDF, padahal datanya masih perlu dihitung. Alat ini membaca posisi teks di halaman untuk mengenali baris dan kolomnya, lalu menyimpannya ke XLSX.',
                    'Teks berbentuk angka diubah menjadi angka sungguhan, jadi rumus seperti SUM langsung berfungsi. Tiap halaman bisa dibuat sheet sendiri, atau semuanya disatukan di satu sheet.',
                ],
                'faq' => [
                    ['Tabel seperti apa yang hasilnya paling akurat?', 'Tabel rapi dengan jarak antarkolom yang jelas. Bila ada dua nilai menyatu dalam satu sel, pisahkan di Excel.'],
                    ['Apakah PDF hasil scan bisa diubah?', 'Tidak langsung, karena scan tidak punya teks. Jalankan OCR Scan / Foto dengan hasil PDF searchable, lalu pakai hasilnya di sini.'],
                    ['Bisa memilih halaman yang ada tabelnya saja?', 'Bisa. Isi kolom Halaman, misalnya **2-4**.'],
                ],
                'next' => ['ocr', 'pdf-ke-word', 'pisah-pdf'],
            ],
            'pdf-ke-powerpoint' => [
                'title' => 'PDF ke PowerPoint (PPTX) Gratis',
                'meta' => 'Ubah PDF ke PowerPoint: setiap halaman menjadi satu slide dengan tampilan sama seperti aslinya. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Mengubah PDF ke PowerPoint',
                'heading' => 'Menampilkan PDF sebagai slide presentasi',
                'body' => [
                    'Bila materi hanya tersedia dalam PDF tetapi harus ditampilkan lewat PowerPoint, alat ini membuat satu slide untuk setiap halaman. Tampilan dan font tidak berubah karena halaman dipasang sebagai gambar.',
                    'Teks setiap halaman bisa disalin ke catatan pembicara. Anda dapat membacanya saat presentasi, atau menyalinnya ke slide baru bila perlu diedit.',
                ],
                'faq' => [
                    ['Apakah tulisan di slide bisa diedit?', 'Tidak langsung, karena isi slide berupa gambar halaman. Centang **Salin teks halaman ke catatan pembicara** agar teksnya bisa diambil.'],
                    ['Resolusi mana yang sebaiknya dipilih?', '**Ringan** untuk dikirim lewat chat atau email, **Standar** untuk presentasi biasa, dan **Tajam** untuk layar besar atau proyektor.'],
                    ['Saya butuh teks yang bisa diedit. Pakai alat apa?', 'Gunakan PDF ke Word, lalu salin teksnya ke PowerPoint.'],
                ],
                'next' => ['pdf-ke-word', 'pdf-ke-gambar', 'office-ke-pdf'],
            ],
            'ocr' => [
                'title' => 'OCR Online Bahasa Indonesia: Scan ke Teks',
                'meta' => 'Ubah foto atau scan menjadi teks dengan OCR bahasa Indonesia dan Inggris. Hasil PDF yang bisa dicari, Word, atau TXT. Gratis dan tidak diunggah.',
                'guide' => 'Cara Mengubah Foto atau Scan Menjadi Teks (OCR)',
                'heading' => 'Menyalin tulisan dari foto dan hasil scan',
                'body' => [
                    'OCR membaca tulisan di dalam gambar dan mengubahnya menjadi teks yang bisa disalin. Anda tidak perlu mengetik ulang surat, halaman buku, atau dokumen lama yang hanya ada dalam bentuk scan.',
                    'Hasilnya bisa dipilih. **PDF searchable** mempertahankan tampilan asli, tetapi tulisannya bisa dicari. **Word** cocok untuk diedit, dan **TXT** bila Anda hanya perlu teks polosnya. Halaman yang difoto sedikit miring diluruskan lebih dulu.',
                ],
                'faq' => [
                    ['Seberapa akurat hasilnya?', 'Tergantung kualitas foto. Tingkat keyakinan ditampilkan di setiap hasil. Foto yang terang, lurus, dan tajam memberi hasil terbaik. Tetap periksa ulang angka dan nama penting.'],
                    ['Apakah tulisan tangan bisa dibaca?', 'Belum. Alat ini dibuat untuk huruf cetak.'],
                    ['Bisa untuk beberapa foto sekaligus?', 'Bisa. Beberapa foto juga dapat digabung menjadi satu dokumen.'],
                    ['Apakah dokumen saya dikirim ke server untuk dibaca?', 'Tidak. Pembacaan berlangsung di perangkat Anda. Yang diunduh hanya data bahasa, satu kali pada pemakaian pertama.'],
                ],
                'next' => ['pdf-ke-word', 'gambar-ke-pdf', 'pdf-ke-excel'],
            ],
            'gabung-pdf' => [
                'title' => 'Gabung PDF Online, Atur Urutan Halaman',
                'meta' => 'Gabungkan beberapa file PDF menjadi satu dan atur urutan halamannya dengan seret. Gratis, tanpa daftar, tanpa watermark, file tidak diunggah.',
                'guide' => 'Cara Menggabungkan File PDF',
                'heading' => 'Menjadikan beberapa PDF satu berkas',
                'body' => [
                    'Berkas lamaran, persyaratan beasiswa, atau lampiran laporan biasanya terpisah di banyak file. Di sini semuanya bisa disatukan, dan setiap halaman terlihat sebagai gambar kecil sehingga urutannya mudah diperiksa.',
                    'Anda tidak harus memakai semua halaman. Klik halaman yang tidak diperlukan, misalnya halaman kosong, agar tidak ikut digabung. Isi halaman disalin apa adanya, jadi kualitasnya tidak turun.',
                ],
                'faq' => [
                    ['Bisa menggabungkan halaman dari file yang berbeda secara selang-seling?', 'Bisa. Seret gambar halaman ke posisi mana pun, termasuk di antara halaman milik file lain.'],
                    ['Apakah hasilnya diberi watermark?', 'Tidak. Hasilnya hanya berisi halaman yang Anda pilih.'],
                    ['Salah satu berkas saya berupa foto. Bagaimana?', 'Ubah dulu fotonya dengan Gambar ke PDF, kemudian gabungkan di sini.'],
                    ['Bagaimana kalau hasil gabungannya terlalu besar?', 'Lanjutkan dengan Kompres PDF dan isi batas ukuran yang diminta.'],
                ],
                'next' => ['kompres-pdf', 'nomor-halaman', 'gambar-ke-pdf'],
            ],
            'pisah-pdf' => [
                'title' => 'Pisah PDF: Ambil Halaman Tertentu',
                'meta' => 'Pisahkan PDF atau ambil halaman tertentu saja menjadi file baru. Bisa per halaman atau setiap beberapa halaman. Gratis, file tidak diunggah.',
                'guide' => 'Cara Memisahkan Halaman PDF',
                'heading' => 'Mengambil sebagian halaman dari PDF',
                'body' => [
                    'Kadang yang diminta hanya satu halaman dari dokumen panjang, misalnya halaman pengesahan atau satu bab. Klik halaman yang diperlukan pada gambar kecilnya, atau ketik nomornya, lalu simpan sebagai file baru.',
                    'Ada tiga cara memisahkan: satu PDF berisi semua halaman terpilih, satu file untuk setiap halaman, atau dipecah setiap sekian halaman. File aslinya tidak berubah.',
                ],
                'faq' => [
                    ['Bagaimana cara menghapus satu halaman?', 'Pilih semua halaman kecuali yang ingin dibuang, lalu simpan sebagai satu PDF.'],
                    ['Bagaimana menulis nomor halaman yang dipilih?', 'Pakai tanda hubung untuk rentang dan koma untuk pemisah, misalnya **1-3, 5, 8-10**.'],
                    ['Apakah kualitas halamannya turun?', 'Tidak. Halaman disalin langsung dari PDF asli, tidak dirender ulang.'],
                ],
                'next' => ['gabung-pdf', 'kompres-pdf', 'putar-pdf'],
            ],
            'putar-pdf' => [
                'title' => 'Putar PDF Miring atau Terbalik & Simpan',
                'meta' => 'Putar halaman PDF yang miring atau terbalik lalu simpan permanen. Bisa semua halaman atau satu halaman saja. Gratis, file tidak diunggah.',
                'guide' => 'Cara Memutar Halaman PDF',
                'heading' => 'Meluruskan halaman PDF yang miring',
                'body' => [
                    'Hasil scan sering masuk dalam posisi terbalik atau menyamping. Memutar tampilan di aplikasi pembaca PDF biasanya hanya sementara. Di sini arah halamannya disimpan ke dalam file, jadi penerima langsung melihat posisi yang benar.',
                    'Klik satu halaman untuk memutarnya 90 derajat searah jarum jam, dan klik lagi untuk terus memutar. Bila seluruh dokumen miring ke arah yang sama, pakai tombol **Putar semua**.',
                ],
                'faq' => [
                    ['Apakah kualitas dokumen berubah?', 'Tidak. Hanya arah halaman yang diubah, isinya tidak dibuat ulang.'],
                    ['Bisakah hanya satu halaman yang diputar?', 'Bisa. Setiap halaman diputar sendiri-sendiri lewat gambar kecilnya.'],
                    ['Halaman saya hanya miring sedikit. Bisa diluruskan?', 'Alat ini memutar per 90 derajat. Untuk hasil scan yang miring beberapa derajat, OCR Scan / Foto dapat meluruskan halaman saat membaca teksnya.'],
                ],
                'next' => ['pisah-pdf', 'gabung-pdf', 'ocr'],
            ],
            'watermark-pdf' => [
                'title' => 'Watermark PDF untuk KTP & Dokumen Penting',
                'meta' => 'Tambahkan watermark teks ke semua halaman PDF, misalnya pada salinan KTP agar tidak disalahgunakan. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Memberi Watermark pada PDF',
                'heading' => 'Melindungi salinan dokumen dengan tanda air',
                'body' => [
                    'Salinan KTP atau KK yang dikirim lewat internet bisa dipakai orang lain untuk keperluan yang tidak Anda setujui. Watermark berisi tujuan dan tanggal membuat salinan itu jauh lebih sulit dipakai ulang.',
                    'Contoh teks yang jelas: "Hanya untuk pendaftaran PT Contoh, 12/2026". Posisi, warna, ukuran huruf, dan transparansinya bisa diatur agar tanda air terbaca tanpa menutupi isi dokumen.',
                ],
                'faq' => [
                    ['Apakah watermark dipasang di semua halaman?', 'Ya, teks yang sama ditambahkan di setiap halaman.'],
                    ['Bisakah memakai logo sebagai watermark?', 'Belum. Saat ini watermark berupa teks.'],
                    ['Dokumen saya masih berupa foto. Bagaimana?', 'Untuk kartu, susun dulu dengan KTP Bolak-balik 1 Halaman. Untuk foto lain, pakai Gambar ke PDF. Setelah itu beri watermark di sini.'],
                ],
                'next' => ['ktp-satu-halaman', 'kunci-pdf', 'gambar-ke-pdf'],
            ],
            'nomor-halaman' => [
                'title' => 'Tambah Nomor Halaman PDF Online',
                'meta' => 'Beri nomor halaman pada PDF yang sudah jadi. Atur posisi, format, nomor awal, dan lewati sampul. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Memberi Nomor Halaman pada PDF',
                'heading' => 'Memberi nomor halaman tanpa kembali ke Word',
                'body' => [
                    'Setelah beberapa PDF digabung, penomorannya sering hilang atau tidak berurutan. Alat ini menambahkan nomor baru ke PDF yang sudah jadi, tanpa perlu membuka file aslinya.',
                    'Nomor bisa ditulis sebagai angka saja atau dengan jumlah halamannya, misalnya "Halaman 1 dari 5". Nomor awal dapat diubah bila dokumen ini merupakan lanjutan dari berkas sebelumnya.',
                ],
                'faq' => [
                    ['Bagaimana agar sampul tidak diberi nomor?', 'Centang pilihan untuk melewati halaman pertama. Penomoran dimulai dari halaman berikutnya.'],
                    ['Apakah nomor lama akan terhapus?', 'Tidak. Nomor baru ditambahkan di atas halaman yang ada. Pilih posisi yang berbeda bila dokumennya sudah bernomor.'],
                    ['Bisa untuk beberapa PDF sekaligus?', 'Bisa, tetapi tiap file diberi nomor sendiri. Bila ingin nomornya berlanjut, gabungkan dulu dengan Gabung PDF.'],
                ],
                'next' => ['gabung-pdf', 'watermark-pdf', 'office-ke-pdf'],
            ],
            'kunci-pdf' => [
                'title' => 'Kunci PDF dengan Password Gratis',
                'meta' => 'Beri password pada PDF agar tidak bisa dibuka sembarang orang, dan atur izin cetak atau salin. Gratis, password dan file tidak dikirim ke server.',
                'guide' => 'Cara Mengunci PDF dengan Password',
                'heading' => 'Memberi password pada file PDF',
                'body' => [
                    'Slip gaji, rekening koran, dan data pribadi sebaiknya tidak dikirim dalam keadaan terbuka. Dengan password, isi PDF hanya bisa dilihat oleh orang yang Anda beri tahu kuncinya.',
                    'Anda juga dapat mengatur apakah penerima boleh mencetak, menyalin teks, atau mengedit dokumen. Penguncian berlangsung di browser, jadi password yang Anda ketik tidak dikirim atau disimpan di mana pun.',
                ],
                'faq' => [
                    ['Bagaimana kalau saya lupa password-nya?', 'Password tidak bisa dipulihkan karena tidak disimpan. Simpan juga file asli yang tidak terkunci di tempat aman.'],
                    ['Seberapa kuat perlindungannya?', 'Cukup untuk mencegah file dibuka sembarang orang, tetapi tidak ditujukan untuk rahasia tingkat tinggi. Pakai password yang panjang dan sulit ditebak.'],
                    ['Bagaimana cara aman mengirim password?', 'Kirim lewat jalur lain. Misalnya file lewat email dan password lewat chat.'],
                ],
                'next' => ['buka-kunci-pdf', 'watermark-pdf'],
            ],
            'tanda-tangan-pdf' => [
                'title' => 'Tanda Tangan PDF Online Tanpa Cetak',
                'meta' => 'Tanda tangani PDF langsung di HP atau laptop: gambar atau unggah foto tanda tangan, lalu tempel di halaman. Gratis, dokumen tidak diunggah.',
                'guide' => 'Cara Menandatangani PDF di HP dan Laptop',
                'heading' => 'Menandatangani dokumen tanpa mencetak dan memindai',
                'body' => [
                    'Tulis tanda tangan dengan jari, mouse, atau stylus, lalu klik bagian halaman tempat tanda tangan diletakkan. Ukuran dan posisinya bisa digeser sampai pas di atas nama.',
                    'Punya tanda tangan di kertas? Foto saja di atas kertas putih polos. Latar putihnya dihapus otomatis dan warna tintanya dirapikan. Untuk kontrak yang setiap halamannya harus diparaf, satu paraf bisa disalin ke semua halaman sekaligus.',
                ],
                'faq' => [
                    ['Apakah ini tanda tangan elektronik tersertifikasi?', 'Bukan. Ini gambar tanda tangan, setara dengan tanda tangan basah yang dipindai. Bila dokumen mensyaratkan sertifikat elektronik, gunakan penyedia resmi.'],
                    ['Apakah tanda tangan saya disimpan?', 'Tidak dikirim ke server. Gambarnya hanya dipakai di browser Anda selama halaman terbuka.'],
                    ['Bagaimana agar foto tanda tangan bersih?', 'Pakai pulpen hitam atau biru yang tebal, kertas polos, dan cahaya yang merata.'],
                ],
                'next' => ['office-ke-pdf', 'kunci-pdf', 'gabung-pdf'],
            ],
            'perbaiki-pdf' => [
                'title' => 'Perbaiki PDF Rusak yang Tidak Bisa Dibuka',
                'meta' => 'Pulihkan PDF rusak, terpotong saat diunduh, atau error saat dibuka. Halaman yang datanya masih ada dikembalikan. Gratis, file tidak diunggah.',
                'guide' => 'Cara Memperbaiki PDF yang Rusak',
                'heading' => 'Memulihkan PDF yang tidak bisa dibuka',
                'body' => [
                    'PDF bisa rusak karena unduhan terputus, flashdisk dicabut sebelum selesai menyalin, atau file tidak tersimpan dengan benar. Alat ini membangun ulang struktur file dan mengembalikan halaman yang datanya masih utuh.',
                    'Setelah selesai, jumlah halaman yang berhasil dipulihkan ditampilkan. Bandingkan dengan jumlah halaman dokumen aslinya sebelum file dipakai.',
                ],
                'faq' => [
                    ['Apakah semua PDF rusak bisa dipulihkan?', 'Tidak. Data yang sudah hilang dari file tidak bisa dikembalikan. Kalau hanya sebagian halaman yang pulih, coba unduh ulang dari sumbernya.'],
                    ['File saya ditandai "Tidak terbaca". Tetap lanjut?', 'Ya. Tanda itu hanya berarti pratinjaunya tidak bisa ditampilkan. Justru file seperti itu yang ditangani alat ini.'],
                    ['PDF saya meminta password, apakah itu rusak?', 'Tidak, file itu terkunci. Buka dengan Buka PDF Terkunci memakai password yang benar.'],
                ],
                'next' => ['buka-kunci-pdf', 'kompres-pdf'],
            ],
            'bandingkan-pdf' => [
                'title' => 'Bandingkan 2 PDF & Temukan Perbedaannya',
                'meta' => 'Bandingkan dua versi PDF dan lihat kata yang ditambah atau dihapus, cocok untuk revisi kontrak. Gratis, tanpa daftar, file tidak diunggah.',
                'guide' => 'Cara Membandingkan Dua File PDF',
                'heading' => 'Mencari perubahan di antara dua versi dokumen',
                'body' => [
                    'Saat menerima kontrak yang sudah direvisi, bagian yang berubah tidak selalu diberi tahu. Masukkan versi lama dan versi baru, lalu kata yang ditambahkan ditandai hijau dan yang dihapus ditandai merah.',
                    'Selain membandingkan teks, ada mode **Tampilan** yang membandingkan gambar setiap halaman. Mode ini berguna untuk hasil scan, denah, atau dokumen yang perubahannya bukan pada tulisan.',
                ],
                'faq' => [
                    ['Bisakah membandingkan PDF hasil scan?', 'Pakai mode Tampilan. Bila ingin membandingkan per kata, jalankan OCR pada kedua file lebih dulu.'],
                    ['Apakah hasil perbandingannya bisa disimpan?', 'Bisa. Mode Teks menghasilkan laporan HTML, sedangkan mode Tampilan menghasilkan PDF.'],
                    ['Urutan file saya terbalik. Harus diulang?', 'Tidak perlu. Klik **Tukar lama & baru**.'],
                ],
                'next' => ['ocr', 'pdf-ke-word', 'tanda-tangan-pdf'],
            ],
            'ubah-ukuran-foto' => [
                'title' => 'Pas Foto Online 3×4, 4×6, 2×3 Siap Cetak',
                'meta' => 'Buat pas foto 2×3, 3×4, dan 4×6 cm, ganti latar merah atau biru, lengkap dengan lembar cetak 4R. Bisa atur batas KB. Gratis, foto tidak diunggah.',
                'guide' => 'Cara Membuat Pas Foto 3×4 dan 4×6 Sendiri',
                'heading' => 'Membuat pas foto sendiri dari foto HP',
                'body' => [
                    'Potong foto ke ukuran 2×3, 3×4, atau 4×6 cm, pilih latar merah, biru, atau putih, lalu unduh. Pas foto dibuat pada 300 dpi sehingga tajam saat dicetak. Tersedia juga lembar 4R berisi beberapa foto sekaligus yang bisa langsung dibawa ke studio foto.',
                    'Untuk formulir online, pilih **Ukuran bebas** dan isi lebar serta tinggi dalam piksel. Bila portal membatasi ukuran file, misalnya maksimal 200 KB, isi batasnya dan foto akan menyesuaikan.',
                ],
                'faq' => [
                    ['Berapa piksel pas foto 3×4?', 'Pada 300 dpi, pas foto 3×4 cm berukuran 354×472 piksel. Ukuran ini dihitung otomatis saat Anda memilih 3 × 4 cm.'],
                    ['Bagaimana cara mencetak lembar 4R?', 'Minta studio foto mencetak pada kertas 4R dengan ukuran asli, tanpa "fit" atau "crop", supaya ukuran tiap foto tetap tepat.'],
                    ['Apakah bisa dipakai untuk foto dari iPhone?', 'Bisa. Foto HEIC dari iPhone dapat langsung dipilih.'],
                    ['Apakah foto saya dikirim ke server?', 'Tidak. Pemotongan dan penggantian latar berlangsung di perangkat Anda.'],
                ],
                'next' => ['kompres-gambar', 'gambar-ke-pdf'],
            ],
            'ganti-background-foto' => [
                'title' => 'Ganti Background Foto Merah, Biru, Putih',
                'meta' => 'Ganti background foto jadi merah, biru, putih, atau transparan otomatis dengan AI di perangkat Anda. Gratis, tanpa daftar, foto tidak diunggah.',
                'guide' => 'Cara Mengganti Background Foto Jadi Merah atau Biru',
                'heading' => 'Mengganti latar foto tanpa Photoshop',
                'body' => [
                    'Latar foto untuk melamar kerja, mendaftar sekolah, atau mengurus berkas instansi sering ditentukan warnanya. AI memisahkan orang dari latarnya secara otomatis, lalu Anda tinggal memilih merah, biru, putih, atau warna lain.',
                    'Kebanyakan layanan sejenis meminta foto diunggah ke server mereka. Di sini modelnya yang diunduh ke browser, sekitar 10 MB dan hanya sekali, lalu foto diolah di perangkat Anda sendiri.',
                ],
                'faq' => [
                    ['Foto seperti apa yang hasilnya paling rapi?', 'Foto setengah badan, wajah menghadap depan, cahaya merata, dan latar yang tidak ramai.'],
                    ['Bagaimana membuat latar transparan?', 'Pilih **Transparan**. Hasilnya disimpan sebagai PNG agar latarnya tetap tembus.'],
                    ['Kenapa ada rambut yang ikut terpotong?', 'Helai rambut yang sangat tipis sulit dipisahkan dari latar. Coba foto lain dengan latar polos yang warnanya berbeda dari rambut.'],
                    ['Saya perlu ukuran 3×4 sekaligus. Bisa?', 'Lanjutkan ke Pas Foto & Ubah Ukuran. Di alat itu latar dan ukuran bisa diatur bersamaan.'],
                ],
                'next' => ['kompres-gambar', 'gambar-ke-pdf'],
            ],
            'ktp-satu-halaman' => [
                'title' => 'Gabung KTP Depan Belakang Jadi 1 Halaman',
                'meta' => 'Satukan foto KTP depan dan belakang di satu halaman A4 atau F4 dengan ukuran asli, siap cetak seperti fotokopi. Gratis, foto tidak diunggah.',
                'guide' => 'Cara Membuat KTP Bolak-balik Jadi Satu Halaman',
                'heading' => 'Fotokopi KTP bolak-balik dari foto HP',
                'body' => [
                    'Syarat berkas sering berbunyi "fotokopi KTP bolak-balik dalam satu lembar". Foto kedua sisi kartu dengan HP, paskan kotak ke tepi kartu, lalu keduanya disusun di satu halaman A4 atau F4.',
                    'Pada pilihan **Asli (100%)**, kartu tercetak 85,6 × 54 mm, sama dengan ukuran kartu sebenarnya. Bila diminta diperbesar, tersedia 150% dan 200%. Cara yang sama berlaku untuk SIM, NPWP, dan kartu pelajar.',
                ],
                'faq' => [
                    ['Apakah aman memproses foto KTP di sini?', 'Foto KTP diolah di browser dan tidak dikirim ke server. Bila memakai komputer bersama, klik **Hapus hasil & file** setelah selesai dan hapus juga hasil unduhannya.'],
                    ['Kenapa hasil cetaknya lebih kecil dari kartu asli?', 'Biasanya karena printer memakai "Sesuaikan dengan halaman". Cetak dengan skala **100%** atau "Ukuran sebenarnya".'],
                    ['Bisa untuk beberapa KTP sekaligus?', 'Bisa. Pilih foto secara berurutan, depan lalu belakang. Setiap dua foto dihitung sebagai satu kartu.'],
                    ['Portal meminta JPG, bukan PDF. Bagaimana?', 'Pada bagian Hasil, pilih **PDF + JPG**.'],
                ],
                'next' => ['watermark-pdf', 'kompres-pdf', 'gabung-pdf'],
            ],
            'heic-ke-jpg' => [
                'title' => 'HEIC ke JPG: Ubah Foto iPhone Sekaligus',
                'meta' => 'Ubah foto iPhone HEIC ke JPG atau PNG, bisa banyak sekaligus. Gratis, tanpa aplikasi tambahan, tanpa daftar, dan foto tidak diunggah.',
                'guide' => 'Cara Mengubah Foto HEIC iPhone ke JPG',
                'heading' => 'Membuka foto iPhone yang ditolak formulir',
                'body' => [
                    'iPhone menyimpan foto sebagai HEIC karena ukurannya lebih hemat, tetapi banyak situs pendaftaran dan komputer lama tidak mengenalinya. Setelah diubah ke JPG, foto bisa dibuka dan diunggah di hampir semua tempat.',
                    'Pilih satu foto atau banyak sekaligus, lalu unduh semuanya dalam satu ZIP. Keterangan tersembunyi seperti lokasi pengambilan foto tidak ikut tersimpan di hasilnya.',
                ],
                'faq' => [
                    ['Bagaimana agar iPhone langsung menyimpan JPG?', 'Buka Pengaturan → Kamera → Format, lalu pilih **Paling Kompatibel**. Foto berikutnya tersimpan sebagai JPG.'],
                    ['Kenapa ukuran JPG-nya lebih besar dari HEIC?', 'HEIC memakai kompresi yang lebih hemat. Bila perlu lebih kecil, lanjutkan dengan Kompres Gambar.'],
                    ['Pilih JPG atau PNG?', 'JPG untuk hampir semua keperluan. Pilih PNG hanya bila diminta, karena ukurannya jauh lebih besar.'],
                ],
                'next' => ['gambar-ke-pdf', 'kompres-gambar'],
            ],
            'ubah-format-gambar' => [
                'title' => 'Ubah PNG ke JPG, WebP ke PNG, dan Lainnya',
                'meta' => 'Ubah format gambar: PNG ke JPG, WebP ke JPG, JPG ke PNG, HEIC, GIF, BMP, dan AVIF. Bisa banyak gambar sekaligus. Gratis, tidak diunggah.',
                'guide' => 'Cara Mengubah Format Gambar ke JPG, PNG, atau WebP',
                'heading' => 'Mengganti format gambar sesuai yang diminta',
                'body' => [
                    'Gambar yang disimpan dari internet sering berformat WebP atau AVIF dan ditolak saat diunggah ke formulir atau dibuka di aplikasi lama. Ubah ke JPG atau PNG agar bisa dipakai di mana saja.',
                    'Pilih JPG untuk foto, PNG untuk logo dan gambar dengan latar transparan, atau WebP bila gambarnya untuk website dan perlu sekecil mungkin.',
                ],
                'faq' => [
                    ['Apa yang terjadi pada latar transparan bila diubah ke JPG?', 'JPG tidak mendukung transparan. Pilih PNG atau WebP bila latar transparannya harus dipertahankan.'],
                    ['Apakah GIF bergerak tetap bergerak?', 'Tidak. Hasilnya gambar diam.'],
                    ['Apakah lokasi foto ikut tersimpan?', 'Tidak. Data EXIF, termasuk lokasi, tidak disalin ke hasil.'],
                ],
                'next' => ['kompres-gambar', 'gambar-ke-pdf'],
            ],
            'buka-kunci-pdf' => [
                'title' => 'Buka Kunci PDF: Hapus Password PDF',
                'meta' => 'Hapus password PDF yang Anda ketahui, atau buka batasan cetak dan salin. Gratis, tanpa daftar, password dan file tidak dikirim ke server.',
                'guide' => 'Cara Membuka dan Menghapus Password PDF',
                'heading' => 'Menghapus password agar PDF tidak perlu dibuka berulang',
                'body' => [
                    'E-statement bank dan slip gaji biasanya terkunci dengan password. Aman, tetapi merepotkan bila file harus sering dibuka atau dilampirkan. Masukkan password-nya sekali, lalu simpan salinan tanpa kunci.',
                    'Ada juga PDF yang bisa dibuka tetapi tidak boleh dicetak atau disalin. Untuk dokumen seperti itu kolom password bisa dikosongkan, dan batasannya dilepas. Gunakan hanya untuk dokumen milik Anda atau yang Anda berhak buka.',
                ],
                'faq' => [
                    ['Saya lupa password-nya, apakah bisa dibuka?', 'Tidak. Alat ini tidak menebak password. PDF yang meminta password hanya bisa dibuka dengan password yang benar.'],
                    ['Apa password e-statement saya?', 'Tiap bank punya aturannya sendiri, dan biasanya dijelaskan di email pengantar file itu.'],
                    ['Apakah aman mengetik password di sini?', 'Password dipakai di browser Anda untuk membuka file, tidak dikirim ke server.'],
                ],
                'next' => ['kunci-pdf', 'kompres-pdf', 'gabung-pdf'],
            ],
        ];
    }
}
