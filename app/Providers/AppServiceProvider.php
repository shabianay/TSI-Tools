<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        \Illuminate\Support\Carbon::setLocale(config('app.locale'));

        // "php artisan optimize" ikut membuat ulang halaman statis; "optimize:clear" menghapusnya
        $this->optimizes(optimize: 'halaman:cache', clear: 'halaman:clear', key: 'halaman');

        $proxies = config('app.trusted_proxies');
        TrustProxies::at($proxies === ['*'] ? '*' : $proxies);

        // Catatan riwayat: per IP, ditambah batas total untuk semua pengunjung
        RateLimiter::for('task-log', function (Request $request) {
            if ($request->user()) {
                return Limit::perMinute(120)->by('owner:'.$request->user()->id);
            }

            return [
                Limit::perMinute(30)->by('ip:'.$request->ip()),
                Limit::perMinute(300)->by('guests'),
            ];
        });

        // PRD: HTTPS wajib. Di produksi semua URL dibuat dengan https.
        if ($this->app->environment('production') || config('app.force_https')) {
            URL::forceScheme('https');
        }
    }
}
