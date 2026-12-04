<?php

use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [SecurityHeaders::class]);
        // Penanda pengelola dibaca Apache, jadi tidak dienkripsi (isinya hanya "1")
        $middleware->encryptCookies(except: [\App\Support\PageCache::ADMIN_COOKIE]);
        // Jangan arahkan pengunjung ke halaman login: alamatnya rahasia.
        $middleware->redirectGuestsTo(fn () => abort(404));
        $middleware->redirectUsersTo(fn () => route('home'));
        // Proxy tepercaya diatur lewat TRUSTED_PROXIES (lihat AppServiceProvider).
        // Jangan '*': header X-Forwarded-For bisa dipalsukan untuk mengakali batas percobaan.
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Halaman pengelola selalu "tidak ditemukan" bagi tamu, juga untuk request JSON (bukan 401)
        $exceptions->render(fn (\Illuminate\Auth\AuthenticationException $e, \Illuminate\Http\Request $request) => $request->expectsJson()
            ? response()->json(['message' => 'Not Found.'], 404)
            : response()->view('errors.404', [], 404));
    })->create();
