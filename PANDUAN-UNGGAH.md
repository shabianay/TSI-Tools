# Unggah TheSolutionID-Tools ke DirectAdmin (tools.thesolutionid.my.id)

Aplikasi diletakkan **di luar** `public_html`, lalu folder subdomain diarahkan ke `tsi-tools/public`
lewat symlink. Dengan cara ini `.env`, database, dan kode tidak pernah bisa dibuka dari browser.

Di bawah ini `USER` = nama pengguna DirectAdmin Anda. Cek dengan perintah `whoami` di SSH.

## 1. Persiapan di DirectAdmin (sekali)

1. **Subdomain:** Account Manager → Subdomain Management → pastikan `tools` sudah ada untuk `thesolutionid.my.id`.
2. **Versi PHP:** pilih **PHP 8.2 atau lebih baru** (menu *Select PHP Version* / *PHP Version Selector*).
   Aktifkan ekstensi `pdo_sqlite`, `sqlite3`, `mbstring`, `fileinfo`, `openssl`, dan **`opcache`**.
3. **SSL:** Security → SSL Certificates → *Free & automatic certificate from Let's Encrypt*.
   Centang `thesolutionid.my.id` dan `tools.thesolutionid.my.id`, lalu Save.
   Setelah sertifikat terbit, ubah Cloudflare **SSL/TLS → Full (strict)**.

## 2. Unggah & ekstrak

1. File Manager → buka folder **home** (`/home/USER`, **bukan** `public_html`) → Upload `tsi-tools.zip`.
2. SSH ke server, lalu:

```bash
cd ~
unzip -q tsi-tools.zip          # menghasilkan folder ~/tsi-tools
cd tsi-tools
php -v                          # harus 8.2+; bila tidak, lihat catatan di bawah
bash setup-server.sh            # membuat .env, kunci aplikasi, database, akun pengelola, halaman statis
```

`setup-server.sh` akan:
- menanyakan **email dan password akun pengelola**. Gunakan password baru, minimal 16 karakter campuran.
- menampilkan **alamat login rahasia** di akhir. Simpan alamat itu.

**Bila `php -v` di bawah 8.2:** cari PHP yang lebih baru dengan `ls /opt/alt/php8*/usr/bin/php /usr/local/php8*/bin/php`,
lalu jalankan misalnya `PHP=/opt/alt/php83/usr/bin/php bash setup-server.sh`.

## 3. Arahkan subdomain ke folder `public`

```bash
cd ~/domains/thesolutionid.my.id/public_html
ls tools                        # berisi index.html bawaan ("This is a placeholder...")
mv tools tools-lama             # simpan dulu, jangan dihapus
ln -s ~/tsi-tools/public tools
ls -l tools                     # harus: tools -> /home/USER/tsi-tools/public
```

Buka https://tools.thesolutionid.my.id. Jika situs sudah tampil, folder `tools-lama` boleh dihapus.

## 4. Cron untuk cadangan database harian

DirectAdmin → Advanced Features → **Cron Jobs**, buat dengan jadwal `* * * * *` dan perintah:

```
cd /home/USER/tsi-tools && php artisan schedule:run >/dev/null 2>&1
```

Ganti `php` dengan path PHP 8.2+ bila langkah 2 memakai path khusus.
Cadangan tersimpan di `~/tsi-tools/storage/app/backups` (14 terakhir).
Sesekali unduh salinannya ke komputer Anda.

## 5. Cek hasil

- Buka situs di jendela penyamaran (incognito), tekan F12 → Network → muat ulang halaman.
  Pada header halaman harus ada `x-page-cache: HIT`, artinya halaman dilayani tanpa PHP.
- Buka `https://tools.thesolutionid.my.id/vendor/gs/gs.wasm` dua kali.
  Pada kali kedua, header `cf-cache-status` harus `HIT`, artinya file dikirim dari Cloudflare.
- Login lewat alamat rahasia, lalu pastikan menu Riwayat muncul.

## Mengunggah versi baru (pembaruan)

1. Buat ZIP baru di komputer, lalu unggah ke `/home/USER`.
2. Jalankan:

```bash
cd ~ && unzip -oq tsi-tools.zip && cd tsi-tools && bash setup-server.sh
```

`.env` dan database **tidak ada di ZIP**, jadi data dan pengaturan Anda tidak tertimpa.

3. Di Cloudflare: **Caching → Configuration → Purge Everything**. Langkah ini wajib setiap kali memperbarui.

## Bila ada masalah

| Gejala | Penyebab / solusi |
|---|---|
| Halaman putih atau 500 | Lihat `~/tsi-tools/storage/logs/laravel.log`. Biasanya versi PHP < 8.2 atau ekstensi `pdo_sqlite` belum aktif. |
| 403 Forbidden | Symlink belum benar. Cek `ls -l ~/domains/thesolutionid.my.id/public_html/tools`. |
| Tampilan rusak (CSS hilang) setelah pembaruan | `bash setup-server.sh` belum dijalankan, atau Cloudflare belum di-*Purge Everything*. |
| Redirect berulang | Cloudflare SSL masih *Flexible*. Ubah ke Full / Full (strict). |
| Lupa alamat login | `grep ADMIN_PATH ~/tsi-tools/.env` |
| Lupa password | `cd ~/tsi-tools && php artisan owner:create --email=EMAIL-ANDA` |
