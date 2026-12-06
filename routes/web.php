<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\GuideController;
use App\Http\Controllers\TaskLogController;
use App\Http\Controllers\ToolController;
use App\Http\Middleware\CachePublicPage;
use Illuminate\Support\Facades\Route;

// Publik: semua alat & panduan bisa dipakai tanpa daftar/login.
// Hasilnya disimpan sebagai HTML statis agar pengunjung berikutnya dilayani tanpa PHP.
Route::middleware(CachePublicPage::class)->group(function () {
    Route::get('/', [ToolController::class, 'home'])->name('home');
    Route::get('/alat/{slug}', [ToolController::class, 'show'])->name('tool');
    Route::get('/panduan', [GuideController::class, 'index'])->name('guide');
    Route::get('/panduan/{slug}', [GuideController::class, 'show'])->name('guide.show');
});
// sitemap & robots tidak butuh sesi/cookie, sehingga aman di-cache publik (CDN)
$noSession = [
    \Illuminate\Cookie\Middleware\EncryptCookies::class,
    \Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse::class,
    \Illuminate\Session\Middleware\StartSession::class,
    \Illuminate\View\Middleware\ShareErrorsFromSession::class,
    \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
];
Route::get('/sitemap.xml', function () {
    $urls = collect([route('home'), route('guide')])
        ->merge(collect(\App\Support\Tools::all())->keys()->flatMap(fn ($s) => [route('tool', $s), route('guide.show', $s)]));

    // Tanggal deploy terakhir (manifest build berubah setiap deploy)
    $manifest = public_path('build/manifest.json');
    $lastmod = date('Y-m-d', is_file($manifest) ? filemtime($manifest) : time());

    return response()->view('sitemap', ['urls' => $urls, 'lastmod' => $lastmod])
        ->header('Content-Type', 'application/xml; charset=UTF-8')
        ->header('Cache-Control', 'public, max-age=3600')->header('X-Public-Cache', '1');
})->name('sitemap')->withoutMiddleware($noSession);
Route::get('/robots.txt', fn () => response("User-agent: *\nAllow: /\nDisallow: /riwayat\n\nSitemap: ".route('sitemap')."\n")
    ->header('Content-Type', 'text/plain; charset=UTF-8')
    ->header('Cache-Control', 'public, max-age=3600')->header('X-Public-Cache', '1'))->withoutMiddleware($noSession);

// Catatan pemakaian oleh pengunjung: tanpa sesi/cookie (halaman statis tidak punya token CSRF).
// Aman tanpa CSRF: endpoint ini hanya bisa menambah catatan "pengunjung" (nama file disamarkan), dibatasi per IP & total.
Route::post('/catat', [TaskLogController::class, 'store'])
    ->withoutMiddleware($noSession)->middleware('throttle:task-log')->name('task.log');

// Login pengelola di alamat rahasia (config app.admin_path). Tidak ada pendaftaran.
Route::middleware('guest')->group(function () {
    Route::get('/'.config('app.admin_path'), [AuthController::class, 'show'])->name('login');
    Route::post('/'.config('app.admin_path'), [AuthController::class, 'login'])->middleware('throttle:20,1');
});

// Khusus pengelola. Pengunjung yang belum login mendapat 404 (alamat login tidak dibocorkan).
Route::middleware('auth')->group(function () {
    Route::post('/riwayat', [TaskLogController::class, 'store'])->middleware('throttle:task-log')->name('history.store');
    Route::post('/keluar', [AuthController::class, 'logout'])->name('logout');
    Route::get('/riwayat', [TaskLogController::class, 'index'])->name('history');
    Route::delete('/riwayat/{taskLog}', [TaskLogController::class, 'destroy'])->name('history.destroy');
    Route::delete('/riwayat', [TaskLogController::class, 'clear'])->name('history.clear');
});
