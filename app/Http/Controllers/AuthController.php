<?php

namespace App\Http\Controllers;

use App\Support\PageCache;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;

    private const DECAY_SECONDS = 300;

    public function show()
    {
        return view('auth.login');
    }

    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $email = Str::lower($credentials['email']);
        $key = 'login:'.$email.'|'.$request->ip();
        // Batas per email & total tetap berlaku walau penyerang berganti-ganti IP
        $limits = [
            $key => self::MAX_ATTEMPTS,
            'login-ip:'.$request->ip() => self::MAX_ATTEMPTS * 4,
            'login-email:'.$email => self::MAX_ATTEMPTS * 2,
            'login-all' => 100,
        ];

        $blocked = array_filter($limits, fn ($max, $k) => RateLimiter::tooManyAttempts($k, $max), ARRAY_FILTER_USE_BOTH);
        if ($blocked) {
            $seconds = max(array_map(fn ($k) => RateLimiter::availableIn($k), array_keys($blocked)));
            throw ValidationException::withMessages([
                'email' => 'Terlalu banyak percobaan login. Coba lagi dalam '.ceil($seconds / 60).' menit.',
            ]);
        }

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            foreach (array_keys($limits) as $k) {
                RateLimiter::hit($k, $k === 'login-all' ? 3600 : self::DECAY_SECONDS);
            }
            throw ValidationException::withMessages([
                'email' => 'Email atau password salah.',
            ]);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();

        // Token acak agar Apache melewati halaman statis (menu pengelola tampil). Cookie palsu tidak berlaku:
        // Apache memeriksa token ini di folder PageCache::tokenDir().
        return redirect()->intended(route('history'))
            ->withCookie(cookie(PageCache::ADMIN_COOKIE, PageCache::issueAdminToken(), 60 * 24 * PageCache::ADMIN_DAYS));
    }

    public function logout(Request $request)
    {
        PageCache::revokeAdminToken($request->cookie(PageCache::ADMIN_COOKIE));
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home')->withCookie(cookie()->forget(PageCache::ADMIN_COOKIE));
    }
}
