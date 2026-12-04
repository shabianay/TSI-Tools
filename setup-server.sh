#!/usr/bin/env bash
# Setup / pembaruan TheSolutionID-Tools di hosting. Jalankan dari folder aplikasi:
#   bash setup-server.sh
# Aman dijalankan berulang (setiap kali mengunggah versi baru).
# Bila perintah "php" di server bukan PHP 8.2+, jalankan mis.: PHP=/opt/alt/php82/usr/bin/php bash setup-server.sh
set -euo pipefail
cd "$(dirname "$0")"
PHP="${PHP:-php}"

echo "== Memeriksa PHP"
"$PHP" -r 'exit(version_compare(PHP_VERSION, "8.2.0", ">=") ? 0 : 1);' || {
    echo "PHP $("$PHP" -r 'echo PHP_VERSION;') terlalu lama (butuh 8.2+)."
    echo "Cari PHP 8.2+: ls /opt/alt/php8*/usr/bin/php /usr/local/php8*/bin/php 2>/dev/null"
    echo "Lalu jalankan: PHP=/path/ke/php bash setup-server.sh"
    exit 1
}
for ext in pdo_sqlite mbstring openssl fileinfo; do
    "$PHP" -m | grep -qi "^$ext$" || { echo "Ekstensi PHP '$ext' belum aktif (aktifkan di DirectAdmin → Select PHP Version)."; exit 1; }
done
echo "PHP $("$PHP" -r 'echo PHP_VERSION;') OK"

if [ ! -f .env ]; then
    echo "== Membuat .env dari .env.server"
    cp .env.server .env
    chmod 600 .env
fi
if ! grep -q '^APP_KEY=base64:' .env; then
    "$PHP" artisan key:generate --force
fi
if grep -q '^ADMIN_PATH=$' .env; then
    path="kelola-$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' | cut -c1-10)"
    sed -i "s/^ADMIN_PATH=$/ADMIN_PATH=${path}/" .env
    NEW_ADMIN=1
fi

echo "== Database"
[ -f database/database.sqlite ] || { touch database/database.sqlite; chmod 600 database/database.sqlite; }
"$PHP" artisan migrate --force

if [ "$("$PHP" artisan tinker --execute 'echo \App\Models\User::count();' 2>/dev/null | tail -1)" = "0" ]; then
    if [ -t 0 ]; then
        echo "== Membuat akun pengelola (password minimal 10 karakter; disarankan 16+ campuran)"
        "$PHP" artisan owner:create || echo "!! Akun belum dibuat. Ulangi nanti: $PHP artisan owner:create"
    else
        echo "!! Belum ada akun pengelola. Jalankan: $PHP artisan owner:create"
    fi
fi

echo "== Izin folder"
chmod -R u+rwX storage bootstrap/cache database

echo "== Optimasi + halaman statis"
"$PHP" artisan optimize

echo
if [ -t 1 ]; then
    echo "Selesai. Alamat login pengelola: $(grep '^APP_URL=' .env | cut -d= -f2)/$(grep '^ADMIN_PATH=' .env | cut -d= -f2)"
    [ "${NEW_ADMIN:-0}" = 1 ] && echo "(Alamat login baru dibuat — simpan baik-baik, tidak ada tautan ke halaman ini.)"
    echo "Bila memakai Cloudflare: Caching → Configuration → Purge Everything."
else
    # Berjalan otomatis (mis. GitHub Actions, yang lognya bisa publik): alamat login tidak dicetak
    echo "Selesai. Lihat alamat login lewat SSH: grep ADMIN_PATH .env"
fi
