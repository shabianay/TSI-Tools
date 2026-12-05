<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        $response->headers->set('Referrer-Policy', 'same-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        $response->headers->set('Cross-Origin-Opener-Policy', 'same-origin');
        $response->headers->set('Content-Security-Policy', $this->csp($request));

        if ($request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        // Halaman pengelola tidak boleh muncul di mesin pencari
        $private = $request->user() || $request->routeIs('login', 'history', 'history.*');
        if ($private) {
            $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        }

        // Halaman pengelola tidak disimpan sama sekali. Halaman publik boleh disimpan browser
        // (tombol Kembali jadi instan) tetapi selalu diperiksa ulang dan tidak disimpan cache bersama,
        // karena berisi token CSRF milik sesi pengunjung.
        if (! $response->headers->has('X-Public-Cache')) {
            $response->headers->set('Cache-Control', $private ? 'no-store, private' : 'private, no-cache');
        }
        $response->headers->remove('X-Public-Cache');

        return $response;
    }

    /**
     * Semua kode dimuat dari domain sendiri. Pengecualian yang diperlukan:
     * - 'wasm-unsafe-eval': Ghostscript/Tesseract/PDF.js memakai WebAssembly;
     * - style 'unsafe-inline': pratinjau dokumen Office menyisipkan gaya dokumen;
     * - data:/blob:: gambar pratinjau, unduhan hasil, dan font yang tertanam di dokumen;
     * - Cloudflare Web Analytics: skrip beacon disisipkan Cloudflare dan mengirim data kunjungan
     *   (tanpa cookie, tanpa isi dokumen) ke cloudflareinsights.com.
     * Dipakai juga untuk halaman statis (App\Support\PageCache).
     */
    public static function policy(bool $secure, string $dev = ''): string
    {
        $policy = [
            "default-src 'self'",
            "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com".$dev,
            "style-src 'self' 'unsafe-inline'".$dev,
            "img-src 'self' data: blob:",
            "font-src 'self' data: blob:",
            "connect-src 'self' data: blob: https://cloudflareinsights.com".$dev,
            "worker-src 'self' blob:",
            "frame-src 'self' blob:",
            "media-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'",
        ];
        if ($secure) {
            $policy[] = 'upgrade-insecure-requests';
        }

        return implode('; ', $policy);
    }

    private function csp(Request $request): string
    {
        $dev = '';
        $hot = public_path('hot');
        if (app()->environment('local') && is_file($hot)) {
            $origin = rtrim(trim((string) file_get_contents($hot)), '/');
            $dev = ' '.$origin.' '.preg_replace('#^http#', 'ws', $origin);
        }

        return self::policy($request->isSecure(), $dev);
    }
}
