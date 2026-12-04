<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

/*
 * Membuat atau memperbarui akun pemilik (satu-satunya pengguna).
 * Contoh: php artisan owner:create --email=saya@contoh.com
 * Otomatis (GitHub Actions): printf '%s' "$PASSWORD" | php artisan owner:create --email=... --password-stdin
 *   (password lewat stdin: tidak terlihat di daftar proses server maupun di log)
 */
Artisan::command('owner:create {--email=} {--name=Pemilik} {--password=} {--password-stdin}', function () {
    $fromStdin = (bool) $this->option('password-stdin');
    $email = $this->option('email') ?: ($fromStdin ? null : $this->ask('Email pemilik'));
    $email = trim((string) $email, " \t\r\n\"'");
    $password = $fromStdin
        ? rtrim((string) stream_get_contents(STDIN), "\r\n")
        : ($this->option('password') ?: $this->secret('Password (minimal 8 karakter)'));

    $validator = Validator::make(compact('email', 'password'), [
        'email' => ['required', 'email'],
        'password' => ['required', 'string', 'min:8'],
    ]);
    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $error) {
            $this->error($error);
        }

        return 1;
    }

    $existing = User::where('email', $email)->first();
    if ($existing && Hash::check($password, $existing->password)) {
        $this->info('Akun pemilik sudah sesuai, tidak ada perubahan.');

        return 0;
    }

    $others = User::where('email', '!=', $email)->count();
    if ($others > 0 && ! $this->confirm("Sudah ada {$others} akun lain. Lanjutkan tetap membuat/memperbarui akun ini?", true)) {
        return 1;
    }

    $user = User::updateOrCreate(
        ['email' => $email],
        ['name' => $this->option('name'), 'password' => Hash::make($password)],
    );

    // Mode otomatis berjalan di log yang bisa publik: email tidak dicetak
    $this->info(($existing ? 'Password akun pemilik diperbarui' : 'Akun pemilik dibuat').($fromStdin ? '.' : ": {$user->email}"));

    return 0;
})->purpose('Buat atau perbarui akun pemilik website');

/*
 * Cadangan database SQLite (salinan konsisten lewat VACUUM INTO) ke storage/app/backups.
 * Dijalankan harian oleh scheduler; di hosting pasang cron: * * * * * php artisan schedule:run
 */
Artisan::command('db:backup {--keep=14 : Jumlah cadangan yang disimpan}', function () {
    if (config('database.default') !== 'sqlite') {
        $this->warn('Perintah ini hanya untuk SQLite. Gunakan alat cadangan bawaan hosting untuk MySQL.');

        return 0;
    }

    $dir = storage_path('app/backups');
    if (! is_dir($dir)) {
        mkdir($dir, 0750, true);
    }
    $file = $dir.'/database-'.now()->format('Ymd-His').'.sqlite';
    \Illuminate\Support\Facades\DB::statement('VACUUM INTO ?', [$file]);

    $all = glob($dir.'/database-*.sqlite') ?: [];
    rsort($all);
    foreach (array_slice($all, max(1, (int) $this->option('keep'))) as $old) {
        @unlink($old);
    }

    $this->info('Cadangan dibuat: '.basename($file).' ('.round(filesize($file) / 1024).' KB)');

    return 0;
})->purpose('Cadangkan database SQLite');

\Illuminate\Support\Facades\Schedule::command('db:backup')->dailyAt('02:00');

/*
 * Halaman publik statis (dijalankan otomatis oleh "php artisan optimize").
 * Wajib dijalankan ulang setiap selesai mengunggah versi baru / "npm run build",
 * karena nama file CSS/JS hasil build ikut berubah.
 */
Artisan::command('halaman:cache', function () {
    \App\Support\PageCache::clear();
    if (! \App\Support\PageCache::enabled()) {
        $this->warn('PAGE_CACHE tidak aktif: halaman publik dilayani PHP seperti biasa.');

        return 0;
    }

    $kernel = app(\Illuminate\Contracts\Http\Kernel::class);
    $base = rtrim((string) config('app.url'), '/');
    $ok = 0;
    foreach (\App\Support\PageCache::paths() as $path) {
        app('auth')->forgetGuards(); // selalu dirender sebagai pengunjung
        $request = \Illuminate\Http\Request::create($base.$path, 'GET', server: ['HTTPS' => str_starts_with($base, 'https://') ? 'on' : 'off']);
        $response = $kernel->handle($request);
        if ($response->getStatusCode() === 200 && \App\Support\PageCache::store($path, $response->getContent())) {
            $ok++;
        } else {
            $this->error("Gagal: {$path} (HTTP {$response->getStatusCode()})");
        }
        $kernel->terminate($request, $response);
    }
    $this->info("{$ok} halaman publik disimpan sebagai HTML statis untuk {$base}.");

    return 0;
})->purpose('Buat ulang halaman publik statis (tanpa PHP)');

Artisan::command('halaman:clear', function () {
    \App\Support\PageCache::clear();
    $this->info('Halaman statis dihapus.');
})->purpose('Hapus halaman publik statis');
