# TheSolutionID-Tools — Konversi, Kompresi & OCR

Website pribadi (Laravel 12) untuk mengubah format dokumen, mengompres tanpa buram, dan OCR.
**Semua file diproses di browser** (JavaScript + WebAssembly di Web Worker). Server hanya menyajikan
halaman, login, dan riwayat tugas (metadata saja: nama file, ukuran, status, waktu).

## Fitur

| Alat | Prioritas | Mesin |
|---|---|---|
| Word/Excel/PowerPoint → PDF | P0 | docx-preview, ExcelJS, renderer PPTX sendiri → cetak browser (teks vektor) |
| PDF → Word | P0 | PDF.js + docx (OCR otomatis bila PDF hasil scan) |
| Gambar ↔ PDF (urutan, orientasi, margin) | P0 | pdf-lib, PDF.js |
| Kompres PDF (3 level, uji SSIM, file asli dikembalikan bila hasil lebih besar) | P0 | Ghostscript WASM |
| OCR → PDF searchable / DOCX / TXT (Indonesia + Inggris, praproses lurus/bersih/kontras) | P0 | Tesseract.js |
| Gabung & pisah PDF lewat thumbnail | P0 | pdf-lib |
| Kompres gambar, kompres DOCX/PPTX/XLSX | P1 | Canvas, JSZip |
| PDF → Excel / PowerPoint | P1 | PDF.js, ExcelJS, PptxGenJS |
| Putar, watermark, nomor halaman, kunci PDF | P1 | pdf-lib, Ghostscript |
| Proses massal (bergiliran) | P2 | kompres PDF/gambar/DOCX, PDF→Word/Excel/PPT/gambar, watermark, nomor |

**Target ukuran (default aktif: di bawah 1 MB)** di Kompres PDF, Kompres Gambar, dan Kompres DOCX:
sistem mencoba pengaturan dari yang paling jelas ke yang lebih kecil dan berhenti di pengaturan pertama
yang muat. Batas bawah agar tetap terbaca: PDF 100 dpi (opsional abu-abu atau di bawah 100 dpi bila
dicentang), gambar sisi terpanjang 1200 px & kualitas 50, gambar dalam DOCX 1000 px. Jika target tetap
tidak tercapai, hasil terkecil yang masih jelas diberikan beserta saran. Hasil uji: scan 33 MB → 876 KB
(target 1 MB, SSIM 0,96) dan → 278 KB (target 0,3 MB, teks tetap terbaca); foto PNG 22 MB → 820 KB;
DOCX 26 MB → 711 KB.

Level kompresi PDF: Kualitas tinggi (220 dpi, JPEG 85), **Seimbang** (150 dpi, JPEG 75, SSIM ≥ 0,95), Ukuran terkecil (110 dpi, JPEG 60).
Teks dan vektor tidak pernah dirasterisasi; hanya gambar di atas target resolusi yang diturunkan.

## Hasil uji (lokal, Chrome headless)

- Kompres PDF PRD (186 KB) → 103 KB (−44,5%), SSIM 0,995.
- OCR halaman cetak 300 dpi: akurasi karakter **99,0%** (target ≥ 95%), baik TXT maupun lapisan teks PDF searchable.
- DOCX → PDF: 4.262 dari 4.262 karakter teks tampil (diperiksa otomatis di setiap konversi).
- File rusak dan PDF berpassword menampilkan pesan error yang jelas.
- `php artisan test`: login wajib, tanpa pendaftaran publik, pembatasan percobaan login, riwayat.

## Menjalankan lokal

```bash
composer install
npm install
cp .env.example .env && php artisan key:generate
php artisan migrate
php artisan owner:create            # buat akun pemilik (email + password ≥ 8 karakter)
npm run build                       # menyalin WASM/data bahasa ke public/vendor lalu build aset
php artisan serve
```

## Deploy ke shared hosting

Tidak perlu Docker, Redis, Node, atau akses root di server.

1. Di komputer: `composer install --no-dev --optimize-autoloader` dan `npm run build`.
2. Unggah seluruh proyek **kecuali** `node_modules/`. Pastikan `public/build/`, `public/vendor/`
   (±63 MB: Ghostscript & Tesseract) dan `public/workers/` ikut terunggah.
3. Arahkan document root domain ke folder `public/` (atau pindahkan isi `public/` ke `public_html`
   dan sesuaikan path di `index.php`).
4. `.env` produksi:
   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://domain-anda
   SESSION_SECURE_COOKIE=true
   ```
   Lalu `php artisan migrate --force` dan `php artisan owner:create` (via SSH/terminal cPanel).
5. Syarat hosting: **PHP ≥ 8.2**, SSL aktif. `public/.htaccess` sudah memaksa HTTPS dan mengirim
   `.wasm` sebagai `application/wasm` (jika server bukan Apache/LiteSpeed, atur MIME type ini manual).

## Batasan yang perlu diketahui

- **Office → PDF** memakai mesin cetak browser: klik "Simpan sebagai PDF" lalu pilih tujuan
  *Save as PDF*. Kemiripan layout bergantung pada font yang terpasang; grafik/SmartArt PowerPoint
  belum didukung. Format lama (.doc/.xls/.ppt) harus disimpan ulang sebagai format modern.
  Alternatif fidelitas tinggi (LibreOffice WASM, unduhan ±50 MB+) belum dipasang.
- **PDF → Word** mengutamakan teks & paragraf; multi-kolom, tabel, dan posisi gambar bisa bergeser.
- **OCR**: teks cetak saja (tulisan tangan di luar MVP). Diproses per halaman agar hemat memori.
- **Kunci PDF** memakai enkripsi standar PDF RC4 128-bit (Ghostscript 9.56).
- **Buka PDF Terkunci** menulis ulang PDF tanpa enkripsi (RC4, AES-128, AES-256). PDF yang perlu password untuk dibuka hanya bisa dibuka dengan password yang benar (tidak ada penebakan); batasan cetak/salin bisa dihapus tanpa password.
- **Tanda Tangan PDF** menyisipkan tanda tangan sebagai gambar (bukan tanda tangan elektronik tersertifikasi).
- **Perbaiki PDF** menulis ulang file lewat Ghostscript (cadangan: pdf-lib) dan melaporkan jumlah halaman yang terpulihkan.
- **Bandingkan PDF**: mode Teks (diff kata, laporan HTML) dan Tampilan (beda piksel per halaman, laporan PDF).
- **Pas Foto & KTP 1 Halaman** dicetak pada 300 dpi; ukuran kartu ID-1 85,6 × 54 mm.
- **Ganti Background Foto** (dan pilihan latar di Pas Foto): model MODNet (portrait matting) lewat onnxruntime-web, di perangkat. Model ±6,6 MB + mesin ±3,8 MB (gzip) diunduh sekali dari `public/vendor`. Tepi rambut dibersihkan dari warna latar lama; potongan kecil terpisah dibuang.
- **HEIC**: dekoder bawaan browser bila ada (Safari), selain itu libheif WASM (±0,8 MB gzip) yang dimuat saat dibutuhkan.
- Batas ukuran file mengikuti RAM perangkat; aplikasi memberi peringatan untuk file besar.

## Lisensi pihak ketiga

Ghostscript WebAssembly berlisensi **AGPL-3.0**. Untuk pemakaian pribadi tidak masalah; tinjau ulang
kewajiban AGPL (menyediakan kode sumber) bila website dibuka untuk orang lain.
Pustaka lain: pdf-lib (MIT), PDF.js (Apache-2.0), Tesseract.js (Apache-2.0), docx (MIT),
docx-preview (Apache-2.0), ExcelJS (MIT), PptxGenJS (MIT), JSZip (MIT/GPLv3), SortableJS (MIT).
onnxruntime-web (MIT) dan model MODNet (Apache-2.0, `resources/models/modnet`) untuk Ganti Background Foto, jsdiff (BSD-3-Clause, Bandingkan PDF), heic-to (LGPL-3.0, berisi libheif; dipakai tanpa modifikasi dan
dimuat terpisah hanya di alat yang membaca HEIC).

## Panduan pemakaian

Menu **Panduan** (`/panduan`) berisi cara pakai setiap alat, langkah demi langkah dengan gambar.
Teks panduan ada di `app/Support/Guide.php`; gambarnya di `public/img/panduan/{slug}-{1,2,3}.jpg`
(screenshot aplikasi memakai dokumen contoh fiktif). Bila tampilan alat berubah, ganti gambar dengan
nama yang sama; langkah tanpa gambar tetap tampil sebagai teks.

## Akses publik & pengelola

- Semua alat dan panduan terbuka untuk umum tanpa daftar/login.
- Login pengelola ada di alamat rahasia `https://domain-anda/<ADMIN_PATH>` (atur `ADMIN_PATH` di `.env`).
  Tidak ada tautan ke halaman ini; `/login` dan halaman khusus pengelola (Riwayat) memberi 404 bagi pengunjung.
- Setelah mengubah `ADMIN_PATH` di server, jalankan `php artisan config:clear` (dan `route:clear` bila memakai cache).
- Riwayat mencatat tugas pengunjung tanpa nama file (hanya jenis file, ukuran, status), dan bisa difilter Saya/Pengunjung.

## Muncul di Google

- Halaman publik (beranda, setiap alat, panduan) bisa diindeks dan sudah punya judul, deskripsi, URL kanonik,
  gambar pratinjau (`public/img/og.png`), serta data terstruktur (WebApplication & HowTo).
- `/sitemap.xml` dan `/robots.txt` dibuat otomatis mengikuti domain. Halaman login dan Riwayat diberi `noindex`
  dan tidak tercantum di sitemap/robots (alamat login tetap rahasia).
- Setelah online: daftarkan domain di Google Search Console, verifikasi, lalu kirim `https://domain-anda/sitemap.xml`.
  Pastikan `APP_URL` di `.env` berisi alamat https domain Anda.

## Checklist sebelum online (produksi)

Syarat hosting: **document root domain = folder `public`**, Apache dengan `mod_rewrite` & `mod_headers` (standar cPanel).

Isi `.env` di hosting:

```
APP_ENV=production
APP_DEBUG=false
APP_URL=https://domain-anda
LOG_LEVEL=warning
SESSION_DRIVER=file
CACHE_STORE=file
SESSION_SECURE_COOKIE=true
TRUSTED_PROXIES=cloudflare   # bila memakai Cloudflare; kosongkan bila tidak
PAGE_CACHE=true              # halaman publik tanpa PHP
GUEST_TASK_LOG=true          # false = pemakaian pengunjung tidak dicatat (beban server lebih kecil lagi)
```

Langkah unggah versi baru:

1. Di komputer: `npm run build` (menyalin & mengompres mesin pemroses ke `public/vendor`, membangun `public/build`).
2. Unggah proyek (termasuk `public/build` dan `public/vendor`, tanpa `node_modules`).
3. Di hosting: `php artisan migrate --force`, lalu **`php artisan optimize`**.
   Perintah ini juga membuat ulang halaman statis (`public/page-cache`). **Wajib setiap kali unggah versi baru**,
   karena nama file CSS/JS hasil build berubah. Bila memakai Cloudflare, lanjutkan dengan *Purge Everything*.
4. Pertama kali saja: `php artisan key:generate` (jika `APP_KEY` kosong), `php artisan owner:create --email=...`
   dengan password minimal 8 karakter.
5. Aktifkan **OPcache** di pengaturan PHP hosting (cPanel → Select PHP Version → Extensions).
6. Pasang cron `* * * * * cd /path/ke/proyek && php artisan schedule:run >/dev/null 2>&1`
   untuk cadangan database harian (`storage/app/backups`, 14 terakhir disimpan). Cadangan manual: `php artisan db:backup`.
   Sesekali unduh salinan cadangan ke tempat lain.

## Ringan untuk shared hosting

Semua pemrosesan file berjalan di perangkat pengunjung. Yang tersisa untuk server dibuat seringan mungkin:

| Bagian | Cara | Beban di hosting |
|---|---|---|
| Halaman alat & panduan | HTML statis di `public/page-cache`, dikirim Apache langsung | Tanpa PHP, tanpa database, tanpa sesi |
| Mesin pemroses (Ghostscript ±15 MB, Tesseract) | Versi `.gz` siap pakai + cache browser 30 hari (+ Cloudflare) | Tanpa CPU untuk kompresi; 30% lebih kecil |
| CSS/JS hasil build | Cache 1 tahun (nama file ber-hash) | Sekali per pengunjung |
| Catatan pemakaian pengunjung | `POST /catat` tanpa sesi, dibatasi 30/menit per IP & 300/menit total | 1 request kecil per pemakaian, bisa dimatikan (`GUEST_TASK_LOG=false`) |
| Login & Riwayat pengelola | PHP biasa (hanya Anda) | Sangat kecil |

Pengelola mendapat cookie penanda `tsi_admin` saat login, sehingga Apache melayani halaman lewat PHP
(menu Riwayat/Keluar tampil). Cookie ini bukan rahasia dan dihapus saat keluar.

Hasil uji di Apache lokal (XAMPP, komputer pengembang — bukan angka hosting):
halaman statis ±1.200 request/detik (p95 60 ms pada 50 request bersamaan) vs lewat PHP ±30 request/detik (p95 ±2 detik).

## Cloudflare (gratis) — agar file besar tidak membebani hosting

1. Daftar di cloudflare.com → **Add a site** → masukkan domain → pilih paket **Free**.
2. Periksa daftar DNS yang terdeteksi (record A ke IP hosting harus **Proxied**/awan oranye). Record email (MX)
   biarkan apa adanya.
3. Ganti **nameserver** domain di tempat Anda membeli domain ke dua nameserver yang diberikan Cloudflare.
   Tunggu sampai status domain *Active* (biasanya < 1 jam, maksimal 24 jam).
4. **SSL/TLS → Overview**: pilih **Full (strict)** (hosting sudah punya SSL, mis. AutoSSL cPanel).
   Jangan pakai *Flexible* (bisa membuat redirect berulang).
5. **Caching → Cache Rules → Create rule** "Aset statis":
   - *When incoming requests match*: URI Path starts with `/vendor/` **OR** `/build/` **OR** `/img/` **OR** `/fonts/` **OR** `/brand/`
   - *Cache eligibility*: **Eligible for cache**; *Edge TTL*: **Use cache-control header if present** (sudah diatur aplikasi).
   File HTML sengaja **tidak** di-cache Cloudflare (sudah statis di hosting, dan selalu segar setelah unggah versi baru).
6. Matikan fitur yang menyisipkan skrip (bertabrakan dengan Content-Security-Policy):
   **Scrape Shield → Email Address Obfuscation: Off**, **Speed → Rocket Loader: Off**.
7. Di `.env` hosting: `TRUSTED_PROXIES=cloudflare`, lalu `php artisan optimize`.
   Tanpa ini semua pengunjung terlihat ber-IP sama (IP Cloudflare) sehingga batas login/catatan berlaku bersama.
8. Opsional (perlindungan lonjakan): **Security → Bots → Bot Fight Mode: On**.
   Bila ada serangan, **Security → Settings → Security Level: I'm Under Attack** untuk sementara.
9. Setiap selesai unggah versi baru: **Caching → Configuration → Purge Everything**.

### Keamanan yang sudah diterapkan

- Content-Security-Policy ketat (semua skrip dari domain sendiri; tidak ada `eval`), HSTS di HTTPS, nosniff, anti-iframe.
- Batas percobaan login per email+IP, per IP, per email, dan total — header `X-Forwarded-For` hanya dipercaya dari `TRUSTED_PROXIES`.
- Pratinjau Office berjalan di iframe `sandbox` tanpa izin skrip; tautan `javascript:` di dokumen dibuang.
- Catatan riwayat pengunjung dibatasi (30/menit per IP, 300/menit total) dan dipangkas otomatis (90 hari / 5.000 baris).

## Deploy otomatis (GitHub Actions)

Workflow `.github/workflows/deploy.yml`:
- **Setiap push / pull request:** build, tes, audit dependency, buat paket produksi.
- **Push ke `main` yang lolos tes:**
  1. Paket dikirim lewat SSH ke `~/tsi-tools`, lalu `setup-server.sh` dijalankan.
  2. Cache Cloudflare di-purge.
  3. Situs dicek (HTTP 200 dan `x-page-cache: HIT`).

`.env`, database, dan isi `storage` di server tidak pernah ditimpa. Repo ini publik, sehingga log Actions juga publik.
Karena itu `setup-server.sh` tidak mencetak alamat login saat berjalan otomatis.

**Persiapan sekali saja:**

1. **Kunci SSH khusus deploy** (di komputer Anda):
   `ssh-keygen -t ed25519 -C "github-actions-tsi" -f tsi_deploy -N ""`
   Ini menghasilkan `tsi_deploy` (privat) dan `tsi_deploy.pub` (publik).
2. **Pasang kunci publik di server:** DirectAdmin → *SSH Keys* → *Paste key* → isi `tsi_deploy.pub`.
   Atau lewat SSH: tambahkan isinya ke `~/.ssh/authorized_keys`.
3. **Ambil sidik server:** `ssh-keyscan -p PORT IP-SERVER`. Salin seluruh hasilnya.
4. **GitHub → repo → Settings → Secrets and variables → Actions → New repository secret:**
   - `SSH_HOST`: IP server (bukan domain yang lewat Cloudflare)
   - `SSH_PORT`
   - `SSH_USER`
   - `SSH_PRIVATE_KEY`: isi file `tsi_deploy`
   - `SSH_KNOWN_HOSTS`: hasil langkah 3
   - Opsional, untuk purge otomatis:
     - `CLOUDFLARE_ZONE_ID`: Cloudflare → domain → Overview → *Zone ID*
     - `CLOUDFLARE_API_TOKEN`: Cloudflare → My Profile → API Tokens → Create Token → *Custom*,
       izin **Zone → Cache Purge → Purge**, hanya untuk zona `thesolutionid.my.id`
5. Bila `php` di SSH versinya < 8.2, buat **Variable** `PHP_BIN`, misalnya `/opt/alt/php83/usr/bin/php`.
6. **Akun pengelola otomatis:** tambahkan secret `OWNER_EMAIL` dan `OWNER_PASSWORD` (minimal 8 karakter).
   Setiap deploy, akun dibuat bila belum ada dan password diperbarui bila secret diganti.
   Password dikirim lewat stdin SSH sehingga tidak muncul di log ataupun daftar proses server.
   Alternatif tanpa secret: sekali lewat SSH `cd ~/tsi-tools && php artisan owner:create`.
7. Arahkan subdomain ke `~/tsi-tools/public` dengan symlink (lihat `PANDUAN-UNGGAH.md` langkah 3).

Setelah itu cukup `git push` ke `main`. Deploy manual: tab **Actions** → *Tes & Deploy* → **Run workflow**.
Hapus file `tsi_deploy` dari komputer setelah isinya disalin ke GitHub.
