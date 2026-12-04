---
version: 1
slug: "resources-views-layouts-app-blade-php"
primary_target: "resources/views/layouts/app.blade.php"
related_targets: ["resources/views/home.blade.php","resources/views/tools/show.blade.php","resources/views/history.blade.php","resources/views/auth/login.blade.php"]
---

Scope: semua halaman aplikasi (login, beranda alat, halaman alat, riwayat). Mode: operate.
Audiens: pemilik tunggal, HP dan laptop seimbang. Tugas: pilih alat → unggah → atur → unduh.

## Direction contract
THESIS: Standar kategori (Smallpdf/iLovePDF untuk alur alat, Stripe Dashboard untuk kerapian formulir & tabel), dikerjakan presisi dengan identitas logo TSI. Menolak: kartu ikon-dalam-kotak-biru-muda seragam, gradien, eyebrow, glow.
OWN-WORLD: Latar #F6F8FA, panel putih bergaris #E3E8EE radius 8px, tinta #111418, slate logo #40505F untuk navigasi & ikon, biru logo #3398DA untuk fokus/progres/penanda aktif, biru aksi gelap #1D74B3 untuk tombol berteks putih. Poppins 700 hanya untuk judul & wordmark; teks UI system sans. Tanda logo (kotak 2×3) digambar ulang sebagai SVG.
STORY: Pemilik langsung melihat semua alat dikelompokkan (Kompresi dulu), memilih satu, menjatuhkan file ke zona unggah besar, mengatur sedikit opsi, mengunduh, dan tahu file tidak pernah diunggah.
FIRST VIEWPORT: Header putih 64px: tanda+wordmark kiri, navigasi Alat/Riwayat, Keluar kanan. Beranda: judul H1 + satu kalimat, lalu panel per kelompok berisi baris alat (ikon slate garis, nama, deskripsi, chevron) dalam 2 kolom di desktop, 1 kolom di HP. Halaman alat: breadcrumb, judul, stepper 3 langkah, zona unggah putih bergaris putus-putus setinggi ±260px sebagai aksi utama.
FORM: canon (standing exit), seed: ba77e0d205121c34
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
