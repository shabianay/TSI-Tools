# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Pengunjung umum memakai semua alat dan panduan tanpa daftar/login (diputuskan pemilik, 2026-12-04).
Pemilik/pengelola login lewat alamat rahasia (ADMIN_PATH, tanpa tautan) untuk melihat riwayat.
Satu pengguna: pemilik website, untuk kebutuhan dokumen pribadi sehari-hari. Situasi khas: harus mengunggah
dokumen (ijazah, KTP, CV, surat, hasil scan) ke portal kampus, lamaran kerja, atau instansi yang batas ukurannya
lebih kecil dari file yang dimiliki, atau perlu mengubah format / mengambil teks dari scan. Dipakai di HP dan
laptop dengan porsi seimbang (dikonfirmasi pemilik), meski file besar sebaiknya diproses di laptop.

## Product Purpose
Mengubah format dokumen, mengompres tanpa membuat teks/tanda tangan/stempel buram, dan menjalankan OCR —
semuanya gratis, tanpa kuota. Sukses = satu tugas selesai dalam tiga langkah (unggah, atur, unduh), hasil
kompresi tetap terbaca dan muat di batas portal (default target di bawah 1 MB), PDF scan Indonesia/Inggris
bisa jadi Word yang dapat diedit.

## Positioning
File diproses di browser (JavaScript + WebAssembly) dan tidak pernah diunggah ke server. Kompresi tidak pernah
merasterisasi teks/vektor dan memilih pengaturan paling jelas yang masih muat di target ukuran; mutu diuji SSIM.

## Operating Context
Laravel 12 di shared hosting hanya menyajikan halaman, login pemilik, dan riwayat tugas (metadata). Alur:
pilih alat dari beranda → seret file → atur opsi → pantau progres → unduh atau hapus hasil.

## Capabilities and Constraints
- Alat: Office→PDF (lewat cetak browser), PDF→Word, Gambar↔PDF, Kompres PDF/Gambar/DOCX dengan target ukuran,
  OCR (PDF searchable/DOCX/TXT), Gabung/Pisah PDF lewat thumbnail, PDF→Excel/PowerPoint, Putar, Watermark,
  Nomor halaman, Kunci PDF, proses massal.
- Halaman: login (tanpa pendaftaran), beranda daftar alat, satu halaman per alat, riwayat tugas & error.
- Bahasa antarmuka: Indonesia.
- Batas ukuran mengikuti RAM perangkat; tulisan tangan di luar MVP.

## Brand Commitments
- Nama produk: **TheSolutionID-Tools** (dari pemilik).
- Logo TheSolutionID: `public/brand/logo-tsi.webp` (asli: D:\THE SOLUTION ID\Logo TSI.webp, 696×360, latar transparan).
  Tanda: susunan kotak 2×3 berwarna slate #40505F dengan satu kotak biru #3398DA di kiri bawah; wordmark
  "The Solution ID" hitam, sans geometris tebal (mirip Poppins). Pemilik: warna bebas atau disamakan dengan logo —
  dipilih: disamakan.
- Pemilik meminta tampilan rapi dan tidak terlihat seperti desain generik buatan AI.
- Preferensi tetap (2026-12-03): setelah dua putaran arah berkonsep ditolak ("terlalu berkonsep"), pemilik memilih
  tampilan standar kategori yang bersih-profesional tanpa tema/metafora. Patokan kerapian: Smallpdf / iLovePDF dan
  Stripe Dashboard.

## Evidence on Hand
Hasil uji nyata: kompres PRD −44,5% (SSIM 0,995); scan 33 MB → 876 KB di target 1 MB; OCR 99,0% pada scan
300 dpi. Tidak ada testimoni atau pengguna lain; jangan dibuat-buat.

## Product Principles
1. File pemilik tidak meninggalkan perangkat; katakan ini dengan tenang, bukan sebagai slogan.
2. Tiga langkah: unggah, atur, unduh — opsi lanjutan tidak menghalangi jalur utama.
3. Jujur soal batasan: bila target ukuran tidak tercapai atau layout bisa bergeser, sebutkan dan beri jalan keluar.
4. Terbaca lebih penting daripada sekecil mungkin.
