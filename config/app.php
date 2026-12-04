<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Application Name
    |--------------------------------------------------------------------------
    |
    | This value is the name of your application, which will be used when the
    | framework needs to place the application's name in a notification or
    | other UI elements where an application name needs to be displayed.
    |
    */

    'name' => env('APP_NAME', 'Laravel'),

    /*
    |--------------------------------------------------------------------------
    | Application Environment
    |--------------------------------------------------------------------------
    |
    | This value determines the "environment" your application is currently
    | running in. This may determine how you prefer to configure various
    | services the application utilizes. Set this in your ".env" file.
    |
    */

    'env' => env('APP_ENV', 'production'),

    /*
    |--------------------------------------------------------------------------
    | Application Debug Mode
    |--------------------------------------------------------------------------
    |
    | When your application is in debug mode, detailed error messages with
    | stack traces will be shown on every error that occurs within your
    | application. If disabled, a simple generic error page is shown.
    |
    */

    'debug' => (bool) env('APP_DEBUG', false),

    /*
    |--------------------------------------------------------------------------
    | Application URL
    |--------------------------------------------------------------------------
    |
    | This URL is used by the console to properly generate URLs when using
    | the Artisan command line tool. You should set this to the root of
    | the application so that it's available within Artisan commands.
    |
    */

    'url' => env('APP_URL', 'http://localhost'),

    'force_https' => env('FORCE_HTTPS', false),

    // Alamat halaman login pengelola. Tidak ditautkan di mana pun; ganti di .env agar hanya pemilik yang tahu.
    // Alamat IP proxy/CDN di depan aplikasi (pisahkan dengan koma). Kosong = tidak ada.
    // Hanya isi bila hosting memakai reverse proxy/CDN; '*' hanya bila server TIDAK bisa diakses langsung.
    // Isi "cloudflare" bila domain memakai Cloudflare (daftar IP resminya dipakai otomatis).
    'trusted_proxies' => (function () {
        $list = array_values(array_filter(array_map('trim', explode(',', (string) env('TRUSTED_PROXIES', '')))));
        if (in_array('cloudflare', $list, true)) {
            // Sumber: https://www.cloudflare.com/ips/ — periksa sesekali bila ada perubahan
            $list = array_merge(array_diff($list, ['cloudflare']), [
                '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
                '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
                '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
                '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
                '2a06:98c0::/29', '2c0f:f248::/32',
            ]);
        }

        return $list;
    })(),

    // Halaman publik disimpan sebagai HTML statis dan disajikan Apache tanpa PHP (lihat App\Support\PageCache).
    // Kosong / tidak diisi = aktif hanya di production.
    'page_cache' => in_array(env('PAGE_CACHE'), [null, ''], true) ? env('APP_ENV') === 'production' : (bool) env('PAGE_CACHE'),

    // Catat pemakaian alat oleh pengunjung di Riwayat (1 request kecil per pemakaian). false = tidak dicatat.
    'guest_task_log' => in_array(env('GUEST_TASK_LOG'), [null, ''], true) ? true : (bool) env('GUEST_TASK_LOG'),

    // Kosong atau bentrok dengan alamat publik → "kelola" (setup-server.sh mengisi alamat acak di server).
    'admin_path' => (function () {
        $path = trim((string) env('ADMIN_PATH', ''), '/');
        $reserved = ['', 'alat', 'panduan', 'riwayat', 'catat', 'keluar', 'sitemap.xml', 'robots.txt', 'up',
            'build', 'vendor', 'img', 'fonts', 'brand', 'workers', 'page-cache'];
        $first = strtolower(explode('/', $path)[0]);

        return in_array($first, $reserved, true) || ! preg_match('#^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*$#', $path) ? 'kelola' : $path;
    })(),

    /*
    |--------------------------------------------------------------------------
    | Application Timezone
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default timezone for your application, which
    | will be used by the PHP date and date-time functions. The timezone
    | is set to "UTC" by default as it is suitable for most use cases.
    |
    */

    'timezone' => 'UTC',

    /*
    |--------------------------------------------------------------------------
    | Application Locale Configuration
    |--------------------------------------------------------------------------
    |
    | The application locale determines the default locale that will be used
    | by Laravel's translation / localization methods. This option can be
    | set to any locale for which you plan to have translation strings.
    |
    */

    'locale' => env('APP_LOCALE', 'en'),

    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),

    'faker_locale' => env('APP_FAKER_LOCALE', 'en_US'),

    /*
    |--------------------------------------------------------------------------
    | Encryption Key
    |--------------------------------------------------------------------------
    |
    | This key is utilized by Laravel's encryption services and should be set
    | to a random, 32 character string to ensure that all encrypted values
    | are secure. You should do this prior to deploying the application.
    |
    */

    'cipher' => 'AES-256-CBC',

    'key' => env('APP_KEY'),

    'previous_keys' => [
        ...array_filter(
            explode(',', env('APP_PREVIOUS_KEYS', ''))
        ),
    ],

    /*
    |--------------------------------------------------------------------------
    | Maintenance Mode Driver
    |--------------------------------------------------------------------------
    |
    | These configuration options determine the driver used to determine and
    | manage Laravel's "maintenance mode" status. The "cache" driver will
    | allow maintenance mode to be controlled across multiple machines.
    |
    | Supported drivers: "file", "cache"
    |
    */

    'maintenance' => [
        'driver' => env('APP_MAINTENANCE_DRIVER', 'file'),
        'store' => env('APP_MAINTENANCE_STORE', 'database'),
    ],

];
