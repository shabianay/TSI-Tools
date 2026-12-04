<?php

namespace App\Http\Middleware;

use App\Support\PageCache;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Simpan halaman publik yang baru dirender sebagai file statis (lihat App\Support\PageCache). */
class CachePublicPage
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (PageCache::cacheable($request, $response)) {
            try {
                PageCache::store($request->path(), $response->getContent());
            } catch (\Throwable $e) {
                report($e); // gagal menulis cache tidak boleh menggagalkan halaman
            }
        }

        return $response;
    }
}
