<?php

namespace App\Support;

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cache halaman publik sebagai file HTML statis di public/page-cache.
 * Apache (public/.htaccess) menyajikan file ini langsung ke pengunjung tanpa menjalankan PHP,
 * sehingga lonjakan pengunjung hampir tidak memakai proses PHP / RAM hosting.
 *
 * Pengelola (cookie penanda ADMIN_COOKIE) selalu dilayani Laravel agar menu Riwayat/Keluar tampil.
 */
class PageCache
{
    public const ADMIN_COOKIE = 'tsi_admin';

    /** Umur token pengelola (hari), sama dengan umur cookie-nya. */
    public const ADMIN_DAYS = 30;

    /** Nama route yang boleh disimpan sebagai halaman statis. */
    public const ROUTES = ['home', 'tool', 'guide', 'guide.show'];

    public static function enabled(): bool
    {
        return (bool) config('app.page_cache');
    }

    public static function dir(): string
    {
        return public_path('page-cache');
    }

    /**
     * Folder token pengelola. Apache (public/.htaccess) melewati halaman statis hanya bila nilai cookie
     * ADMIN_COOKIE adalah nama file di sini, jadi cookie palsu tidak bisa memaksa halaman diproses PHP.
     * Tidak bisa diakses dari web (.htaccess "Require all denied", nama file acak 64 karakter).
     */
    public static function tokenDir(): string
    {
        return public_path('.tsi-admin');
    }

    /** Buat token baru untuk pengelola yang baru login (dan buang token kedaluwarsa). */
    public static function issueAdminToken(): string
    {
        $dir = self::tokenDir();
        File::ensureDirectoryExists($dir, 0750);
        if (! is_file($dir.'/.htaccess')) {
            File::put($dir.'/.htaccess', "Require all denied
");
        }
        foreach (File::files($dir) as $f) {
            if (preg_match('/^[a-f0-9]{64}$/', $f->getFilename()) && $f->getMTime() < time() - self::ADMIN_DAYS * 86400) {
                @unlink($f->getPathname());
            }
        }
        $token = bin2hex(random_bytes(32));
        File::put($dir.'/'.$token, '');

        return $token;
    }

    public static function revokeAdminToken(?string $token): void
    {
        if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
            @unlink(self::tokenDir().'/'.$token);
        }
    }

    /** "/" → index.html, "/alat/kompres-pdf" → alat/kompres-pdf.html */
    public static function fileFor(string $path): ?string
    {
        $path = trim($path, '/');
        if ($path === '') {
            return self::dir().'/index.html';
        }
        // Hanya huruf kecil, angka, tanda hubung, dan garis miring — tidak mungkin keluar dari folder cache
        if (! preg_match('#^[a-z0-9-]+(/[a-z0-9-]+)*$#', $path)) {
            return null;
        }

        return self::dir().'/'.$path.'.html';
    }

    /** Apakah respons ini boleh disimpan untuk semua pengunjung? */
    public static function cacheable(Request $request, Response $response): bool
    {
        return self::enabled()
            && $request->isMethod('GET')
            // Hanya request ke alamat resmi (APP_URL): halaman dari Host/port lain tidak pernah disimpan
            && self::sameHost($request)
            && $request->getQueryString() === null
            && $request->route()?->named(...self::ROUTES)
            && ! $request->user()
            // Hanya dari pengunjung tanpa cookie sesi: tidak mungkin ada pesan flash/milik sesi di halaman
            && ! $request->cookies->has(config('session.cookie'))
            && $response->getStatusCode() === 200
            && str_starts_with((string) $response->headers->get('Content-Type'), 'text/html');
    }

    private static function sameHost(Request $request): bool
    {
        $app = parse_url((string) config('app.url'));
        $port = $app['port'] ?? (($app['scheme'] ?? 'http') === 'https' ? 443 : 80);

        return strcasecmp($request->getHost(), $app['host'] ?? '') === 0 && $request->getPort() === $port;
    }

    public static function store(string $path, string $html): bool
    {
        $file = self::fileFor($path);
        if (! $file) {
            return false;
        }
        File::ensureDirectoryExists(dirname($file));
        // Tulis atomik: pengunjung lain tidak pernah menerima file setengah jadi
        $tmp = $file.'.'.bin2hex(random_bytes(4)).'.tmp';
        file_put_contents($tmp, $html, LOCK_EX);

        return rename($tmp, $file);
    }

    /** Hapus semua halaman statis (aturan .htaccess di folder cache dibuat ulang). */
    public static function clear(): void
    {
        File::deleteDirectory(self::dir());
        self::writeHeaders();
    }

    /**
     * Header keamanan untuk halaman statis. Dibuat dari SecurityHeaders agar CSP tidak pernah
     * berbeda antara halaman dari PHP dan halaman statis.
     */
    public static function writeHeaders(): void
    {
        File::ensureDirectoryExists(self::dir());
        $csp = SecurityHeaders::policy(str_starts_with((string) config('app.url'), 'https://'));
        $hsts = str_starts_with((string) config('app.url'), 'https://')
            ? "    Header always set Strict-Transport-Security \"max-age=31536000; includeSubDomains\"\n" : '';

        File::put(self::dir().'/.htaccess', <<<HTACCESS
# Dibuat otomatis oleh "php artisan halaman:cache" — jangan diubah manual.
Options -Indexes
<IfModule mod_headers.c>
    Header always set Content-Security-Policy "{$csp}"
    Header always set X-Content-Type-Options "nosniff"
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set Referrer-Policy "same-origin"
    Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
    Header always set Cross-Origin-Opener-Policy "same-origin"
{$hsts}    Header set Cache-Control "no-cache"
    Header set X-Page-Cache "HIT"
</IfModule>
<IfModule mod_mime.c>
    AddType "text/html; charset=UTF-8" .html
</IfModule>

HTACCESS);
    }

    /** Semua URL publik yang dibuat statis. */
    public static function paths(): array
    {
        $slugs = array_keys(Tools::all());

        return array_merge(
            ['/', '/panduan'],
            array_map(fn ($s) => "/alat/{$s}", $slugs),
            array_map(fn ($s) => "/panduan/{$s}", $slugs),
        );
    }
}
