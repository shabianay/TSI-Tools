<?php

namespace Tests\Feature;

use App\Models\TaskLog;
use App\Models\User;
use App\Support\Tools;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AppTest extends TestCase
{
    use RefreshDatabase;

    private function owner(): User
    {
        return User::factory()->create(['email' => 'pemilik@contoh.test', 'password' => bcrypt('password-rahasia')]);
    }

    private function loginUrl(): string
    {
        return '/'.config('app.admin_path');
    }

    public function test_alat_dan_panduan_terbuka_tanpa_login(): void
    {
        $this->get('/')->assertOk()->assertSee('Kompres PDF')->assertDontSee('Riwayat')->assertDontSee($this->loginUrl());
        foreach (array_keys(Tools::all()) as $slug) {
            $this->get("/alat/{$slug}")->assertOk()->assertSee("data-tool=\"{$slug}\"", false);
        }
        $this->get('/alat/tidak-ada')->assertNotFound();
        $this->assertGuest();
    }

    public function test_halaman_pengelola_tersembunyi_dari_pengunjung(): void
    {
        // Tidak ada redirect yang membocorkan alamat login
        $this->get('/riwayat')->assertNotFound();
        $this->delete('/riwayat')->assertNotFound();
        $this->get('/login')->assertNotFound();
        $this->get($this->loginUrl())->assertOk()->assertSee('Masuk');
    }

    public function test_tidak_ada_pendaftaran_publik(): void
    {
        $this->get('/register')->assertNotFound();
        $this->post('/register')->assertStatus(404);
    }

    public function test_login_pengelola(): void
    {
        $this->owner();
        $this->post($this->loginUrl(), ['email' => 'pemilik@contoh.test', 'password' => 'password-rahasia'])->assertRedirect('/riwayat');
        $this->get('/')->assertOk()->assertSee('Riwayat')->assertSee('Keluar');
        $this->post('/keluar')->assertRedirect('/');
        $this->assertGuest();
    }

    public function test_percobaan_login_dibatasi(): void
    {
        $this->owner();
        for ($i = 0; $i < 5; $i++) {
            $this->post($this->loginUrl(), ['email' => 'pemilik@contoh.test', 'password' => 'salah'])->assertSessionHasErrors('email');
        }
        $this->post($this->loginUrl(), ['email' => 'pemilik@contoh.test', 'password' => 'password-rahasia'])
            ->assertSessionHasErrors(['email' => 'Terlalu banyak percobaan login. Coba lagi dalam 5 menit.']);
        $this->assertGuest();
    }

    public function test_pengunjung_tercatat_tanpa_nama_file(): void
    {
        $this->postJson('/riwayat', ['tool' => 'ocr', 'file_name' => 'a.pdf', 'status' => 'success'])->assertNotFound();
        $this->postJson('/catat', [
            'tool' => 'kompres-pdf', 'file_name' => 'KTP Budi.pdf', 'size_before' => 2000000, 'size_after' => 800000, 'status' => 'success',
        ])->assertCreated();
        $log = TaskLog::sole();
        $this->assertFalse($log->by_owner);
        $this->assertSame('File pengunjung (.pdf)', $log->file_name);
    }

    public function test_riwayat_hanya_menyimpan_metadata(): void
    {
        $this->actingAs($this->owner());
        $this->postJson('/riwayat', [
            'tool' => 'kompres-pdf', 'file_name' => 'ijazah.pdf', 'size_before' => 2000000, 'size_after' => 800000,
            'status' => 'success', 'duration_ms' => 1500,
        ])->assertCreated();
        $this->postJson('/riwayat', ['tool' => 'bukan-alat', 'file_name' => 'x', 'status' => 'success'])->assertUnprocessable();
        $this->postJson('/riwayat', ['tool' => 'ocr', 'file_name' => 'x', 'status' => 'aneh'])->assertUnprocessable();

        $log = TaskLog::sole();
        $this->assertSame(60.0, $log->savingPercent());
        $this->get('/riwayat')->assertOk()->assertSee('ijazah.pdf')->assertSee('−60,0%', false);

        $this->delete("/riwayat/{$log->id}")->assertRedirect();
        $this->assertDatabaseCount('task_logs', 0);
    }

    public function test_header_keamanan(): void
    {
        $this->get('/')->assertHeader('X-Frame-Options', 'SAMEORIGIN')->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_panduan_tersedia_untuk_setiap_alat(): void
    {
        $this->get('/panduan')->assertOk()->assertSee('Panduan pemakaian');
        foreach (array_keys(\App\Support\Tools::all()) as $slug) {
            $this->assertNotNull(\App\Support\Guide::for($slug), "Panduan untuk $slug belum ada");
            $this->get("/panduan/$slug")->assertOk()->assertSee('Buka alat');
        }
        $this->get('/panduan/tidak-ada')->assertNotFound();
    }

    public function test_seo_halaman_publik_terindeks_halaman_pengelola_tidak(): void
    {
        $this->get('/alat/kompres-pdf')->assertOk()
            ->assertSee('content="index, follow', false)->assertSee('rel="canonical"', false)
            ->assertSee('<title>Kompres PDF di Bawah 1 MB', false);
        $this->get('/panduan/ocr')->assertOk()->assertSee('"@type":"HowTo"', false);

        $this->get('/robots.txt')->assertOk()->assertSee('Sitemap:')->assertDontSee(config('app.admin_path'));
        $sitemap = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $this->assertSame(2 + 2 * count(Tools::all()), substr_count($sitemap->getContent(), '<url>'));
        $this->assertStringNotContainsString(config('app.admin_path'), $sitemap->getContent());

        $this->get('/'.config('app.admin_path'))->assertHeader('X-Robots-Tag', 'noindex, nofollow')->assertSee('content="noindex, nofollow"', false);
    }

    public function test_setiap_alat_punya_penjelasan_unik(): void
    {
        $tools = Tools::all();
        $all = \App\Support\ToolContent::all();
        $this->assertSame([], array_diff(array_keys($tools), array_keys($all)), 'Alat tanpa penjelasan');
        $this->assertSame([], array_diff(array_keys($all), array_keys($tools)), 'Penjelasan tanpa alat');

        foreach (['title', 'meta', 'guide', 'heading'] as $key) {
            $this->assertCount(count($all), array_unique(array_column($all, $key)), "$key ada yang kembar");
        }

        foreach ($all as $slug => $c) {
            $this->assertLessThanOrEqual(48, mb_strlen($c['title']), "Judul $slug terlalu panjang");
            $this->assertLessThanOrEqual(160, mb_strlen($c['meta']), "Deskripsi $slug terlalu panjang");
            $this->assertNotContains($slug, $c['next']);
            $this->assertSame([], array_diff($c['next'], array_keys($tools)), "Tautan $slug ke alat yang tidak ada");

            $html = $this->get("/alat/$slug")->assertOk()->assertSee($c['heading'])->assertSee($c['faq'][0][0])->getContent();
            $this->assertSame(1, substr_count($html, '<h1'), "$slug harus punya satu h1");
            $this->assertStringNotContainsString('**', strip_tags($html), "Markdown mentah di $slug");
            preg_match('~<script type="application/ld\+json">(.*?)</script>~s', $html, $m);
            $ld = json_decode($m[1] ?? '', true);
            $this->assertSame(['WebApplication', 'BreadcrumbList'], array_column($ld['@graph'] ?? [], '@type'));

            $this->get("/panduan/$slug")->assertOk()->assertSee($c['guide']);
        }
    }

    public function test_form_login_mengirim_ke_alamat_rahasia(): void
    {
        $this->owner();
        $html = $this->get($this->loginUrl())->assertOk()->getContent();
        preg_match('/<form method="POST" action="([^"]+)"/', $html, $m);
        $this->assertSame(url($this->loginUrl()), $m[1] ?? null);

        $this->post(parse_url($m[1], PHP_URL_PATH), ['email' => 'pemilik@contoh.test', 'password' => 'password-rahasia'])
            ->assertRedirect('/riwayat');
        $this->assertAuthenticated();
    }

    public function test_ip_palsu_di_x_forwarded_for_tidak_mengakali_batas_login(): void
    {
        for ($i = 1; $i <= 6; $i++) {
            $res = $this->withHeader('X-Forwarded-For', "10.9.{$i}.1")
                ->post($this->loginUrl(), ['email' => 'target@contoh.test', 'password' => "salah{$i}"]);
        }
        $res->assertSessionHasErrors(['email' => 'Terlalu banyak percobaan login. Coba lagi dalam 5 menit.']);
    }

    public function test_batas_login_per_email_berlaku_walau_ip_berbeda(): void
    {
        for ($i = 1; $i <= 11; $i++) {
            $res = $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.{$i}"])
                ->post($this->loginUrl(), ['email' => 'target@contoh.test', 'password' => "salah{$i}"]);
        }
        $res->assertSessionHasErrors('email');
        $this->assertStringContainsString('Terlalu banyak', session('errors')->first('email'));
    }

    public function test_catatan_pengunjung_dibatasi_walau_ip_dipalsukan(): void
    {
        $codes = [];
        for ($i = 1; $i <= 32; $i++) {
            $codes[] = $this->withHeader('X-Forwarded-For', "10.8.0.{$i}")->postJson('/catat', [
                'tool' => 'ocr', 'file_name' => 'a.pdf', 'status' => 'success',
            ])->status();
        }
        $this->assertSame(30, count(array_keys($codes, 201)));
        $this->assertContains(429, $codes);
    }

    public function test_csp_dan_tanpa_handler_inline(): void
    {
        $csp = $this->get('/')->assertOk()->headers->get('Content-Security-Policy');
        $this->assertStringContainsString("script-src 'self' 'wasm-unsafe-eval'", $csp);
        $this->assertStringContainsString("object-src 'none'", $csp);
        $this->assertStringNotContainsString("'unsafe-eval'", str_replace("'wasm-unsafe-eval'", '', $csp));

        foreach (glob(resource_path('views/**/*.blade.php')) + glob(resource_path('views/*.blade.php')) as $view) {
            $this->assertDoesNotMatchRegularExpression('/\son[a-z]+="/', file_get_contents($view), basename($view));
        }
    }

    public function test_cache_halaman_publik_dan_pengelola(): void
    {
        $this->get('/')->assertHeader('Cache-Control', 'no-cache, private');
        $sitemap = $this->get('/sitemap.xml')->assertOk();
        $this->assertStringContainsString('public', $sitemap->headers->get('Cache-Control'));
        $this->assertSame([], $sitemap->headers->getCookies());
        $this->assertFalse($sitemap->headers->has('X-Public-Cache'));

        $this->actingAs($this->owner())->get('/riwayat')->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_gambar_panduan_punya_ukuran(): void
    {
        $html = $this->get('/panduan/kompres-pdf')->assertOk()->getContent();
        preg_match_all('/<img [^>]*src="[^"]*panduan[^"]*"[^>]*>/', $html, $m);
        $this->assertNotEmpty($m[0]);
        foreach ($m[0] as $img) {
            $this->assertMatchesRegularExpression('/width="\d+" height="\d+"/', $img);
        }
    }

    public function test_halaman_publik_identik_untuk_semua_pengunjung(): void
    {
        $html = $this->get('/alat/ocr')->assertOk()->getContent();
        $this->assertStringNotContainsString('csrf-token', $html);
        $this->assertStringContainsString('data-log-url="'.route('task.log').'"', $html);

        $this->actingAs($this->owner());
        $html = $this->get('/alat/ocr')->getContent();
        $this->assertStringContainsString('csrf-token', $html);
        $this->assertStringContainsString('data-log-url="'.route('history.store').'"', $html);
    }

    public function test_catat_tanpa_sesi_dan_bisa_dimatikan(): void
    {
        $res = $this->postJson('/catat', ['tool' => 'ocr', 'file_name' => 'a.pdf', 'status' => 'success'])->assertCreated();
        $this->assertSame([], $res->headers->getCookies());

        config(['app.guest_task_log' => false]);
        $this->postJson('/catat', ['tool' => 'ocr', 'file_name' => 'a.pdf', 'status' => 'success'])->assertNoContent();
        $this->assertDatabaseCount('task_logs', 1);
        $this->assertStringContainsString('data-log-url=""', $this->get('/alat/ocr')->getContent());
    }

    public function test_host_palsu_tidak_mengubah_url_dan_tidak_disimpan(): void
    {
        config(['app.page_cache' => true]);
        $dir = \App\Support\PageCache::dir();
        \Illuminate\Support\Facades\File::deleteDirectory($dir);

        try {
            // Host lain / port lain / X-Forwarded-Host: halaman tidak pernah disimpan untuk semua pengunjung
            $this->get('http://evil.example/alat/kompres-pdf')->assertOk();
            $this->get('http://localhost:8443/alat/kompres-pdf')->assertOk();
            // Seperti di produksi: proxy (Cloudflare) dipercaya, tetapi X-Forwarded-Host tidak
            \Illuminate\Http\Middleware\TrustProxies::at('*');
            $this->withHeaders(['X-Forwarded-Host' => 'evil.example', 'X-Forwarded-Port' => '8443'])->get('http://localhost/alat/kompres-gambar')->assertOk();
            $this->assertFileDoesNotExist("{$dir}/alat/kompres-pdf.html");
            $this->assertFileExists("{$dir}/alat/kompres-gambar.html");
            $this->assertStringNotContainsString('evil.example', file_get_contents("{$dir}/alat/kompres-gambar.html"));
        } finally {
            \Illuminate\Http\Middleware\TrustProxies::at([]);
            \Illuminate\Support\Facades\File::deleteDirectory($dir);
        }
    }

    public function test_riwayat_tahan_parameter_array(): void
    {
        $this->actingAs($this->owner())->get('/riwayat?tool[]=x&status[]=y&who[]=z')->assertOk();
    }

    public function test_cache_halaman_statis(): void
    {
        config(['app.page_cache' => true]);
        $dir = \App\Support\PageCache::dir();
        \Illuminate\Support\Facades\File::deleteDirectory($dir);

        try {
            // Pengunjung baru (tanpa cookie sesi) → disimpan
            $this->get('/alat/kompres-pdf')->assertOk();
            $this->assertFileExists("{$dir}/alat/kompres-pdf.html");
            // Query string, 404, halaman pengelola → tidak disimpan
            $this->get('/panduan?x=1')->assertOk();
            $this->get('/alat/tidak-ada')->assertNotFound();
            $this->get($this->loginUrl())->assertOk();
            $this->assertFileDoesNotExist("{$dir}/panduan.html");
            $this->assertFileDoesNotExist("{$dir}/alat/tidak-ada.html");
            $this->assertFileDoesNotExist($dir.'/'.config('app.admin_path').'.html');
            // Pengunjung dengan sesi (mis. ada pesan flash) → tidak disimpan
            $this->withCookie(config('session.cookie'), 'x')->get('/panduan')->assertOk();
            $this->assertFileDoesNotExist("{$dir}/panduan.html");
            // Pengelola → tidak disimpan
            $this->actingAs($this->owner())->get('/panduan/ocr')->assertOk();
            $this->assertFileDoesNotExist("{$dir}/panduan/ocr.html");

            // Perintah membuat semua halaman publik + header keamanan yang sama dengan PHP
            $this->artisan('halaman:cache')->assertSuccessful();
            $this->assertCount(count(\App\Support\PageCache::paths()), \Illuminate\Support\Facades\File::allFiles($dir, false)
                ? array_filter(\Illuminate\Support\Facades\File::allFiles($dir), fn ($f) => $f->getExtension() === 'html') : []);
            $this->assertStringNotContainsString('csrf-token', file_get_contents("{$dir}/index.html"));
            $this->assertStringContainsString(\App\Http\Middleware\SecurityHeaders::policy(false), file_get_contents("{$dir}/.htaccess"));

            $this->artisan('halaman:clear')->assertSuccessful();
            $this->assertFileDoesNotExist("{$dir}/index.html");
        } finally {
            \Illuminate\Support\Facades\File::deleteDirectory($dir);
        }
    }

    public function test_cookie_penanda_pengelola(): void
    {
        $this->owner();
        $res = $this->post($this->loginUrl(), ['email' => 'pemilik@contoh.test', 'password' => 'password-rahasia']);
        $cookie = collect($res->headers->getCookies())->first(fn ($c) => $c->getName() === \App\Support\PageCache::ADMIN_COOKIE);
        $this->assertNotNull($cookie);
        // Token acak, tidak dienkripsi (dibaca Apache), dengan file pasangannya di folder token
        $token = $cookie->getValue();
        $this->assertMatchesRegularExpression('/^[a-f0-9]{64}$/', $token);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertFileExists(\App\Support\PageCache::tokenDir().'/'.$token);
        $this->assertFileExists(\App\Support\PageCache::tokenDir().'/.htaccess');

        // Keluar → token dicabut, cookie dihapus
        $res = $this->withUnencryptedCookie(\App\Support\PageCache::ADMIN_COOKIE, $token)->post('/keluar');
        $cookie = collect($res->headers->getCookies())->first(fn ($c) => $c->getName() === \App\Support\PageCache::ADMIN_COOKIE);
        $this->assertTrue($cookie->isCleared());
        $this->assertFileDoesNotExist(\App\Support\PageCache::tokenDir().'/'.$token);
    }

    public function test_proxy_cloudflare(): void
    {
        $old = [$_SERVER['TRUSTED_PROXIES'] ?? null, $_ENV['TRUSTED_PROXIES'] ?? null];
        $_SERVER['TRUSTED_PROXIES'] = $_ENV['TRUSTED_PROXIES'] = 'cloudflare';
        $proxies = (require config_path('app.php'))['trusted_proxies'];
        [$_SERVER['TRUSTED_PROXIES'], $_ENV['TRUSTED_PROXIES']] = $old;
        $this->assertContains('173.245.48.0/20', $proxies);
        $this->assertNotContains('cloudflare', $proxies);
    }

    public function test_saklar_env_kosong_memakai_default(): void
    {
        $read = function (array $env) {
            $old = [];
            foreach ($env as $k => $v) {
                $old[$k] = [$_SERVER[$k] ?? null, $_ENV[$k] ?? null];
                $_SERVER[$k] = $_ENV[$k] = $v;
            }
            $cfg = require config_path('app.php');
            foreach ($old as $k => [$s, $e]) {
                [$_SERVER[$k], $_ENV[$k]] = [$s, $e];
            }

            return [$cfg['page_cache'], $cfg['guest_task_log']];
        };

        $this->assertSame([true, true], $read(['APP_ENV' => 'production', 'PAGE_CACHE' => '', 'GUEST_TASK_LOG' => '']));
        $this->assertSame([false, true], $read(['APP_ENV' => 'local', 'PAGE_CACHE' => '', 'GUEST_TASK_LOG' => '']));
        $this->assertSame([false, false], $read(['APP_ENV' => 'production', 'PAGE_CACHE' => 'false', 'GUEST_TASK_LOG' => 'false']));
    }

    public function test_alamat_admin_kosong_atau_bentrok_tidak_menimpa_halaman_publik(): void
    {
        $read = function (string $value) {
            $old = [$_SERVER['ADMIN_PATH'] ?? null, $_ENV['ADMIN_PATH'] ?? null];
            $_SERVER['ADMIN_PATH'] = $_ENV['ADMIN_PATH'] = $value;
            $path = (require config_path('app.php'))['admin_path'];
            [$_SERVER['ADMIN_PATH'], $_ENV['ADMIN_PATH']] = $old;

            return $path;
        };

        foreach (['', '/', 'alat', 'panduan/x', 'riwayat', 'catat', '../x', 'a b'] as $bad) {
            $this->assertSame('kelola', $read($bad), "ADMIN_PATH='{$bad}'");
        }
        $this->assertSame('kelola-abc123', $read('/kelola-abc123/'));
    }
}
