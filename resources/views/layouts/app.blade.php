<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @auth
        <meta name="csrf-token" content="{{ csrf_token() }}">
    @endauth
    @php
        // Nama merek untuk mesin pencari: "TheSolutionID Tools" (dengan spasi, bukan tanda hubung) agar cocok
        // dengan pencarian "tools thesolutionid" maupun "the solution id tools".
        $siteName = 'TheSolutionID Tools';
        $pageTitle = $fullTitle ?? (isset($title) ? $title.' · '.$siteName : $siteName);
        $pageDesc = $description ?? 'Kompres PDF di bawah 1 MB, ubah Word ke PDF, PDF ke Word, OCR scan, gabung dan pisah PDF. Gratis, tanpa daftar, dan file diproses di perangkat Anda tanpa diunggah.';
        $canonical = url()->current();
    @endphp
    <meta name="robots" content="{{ ($noindex ?? false) ? 'noindex, nofollow' : 'index, follow, max-image-preview:large' }}">
    <meta name="description" content="{{ $pageDesc }}">
    @unless ($noindex ?? false)
        <link rel="canonical" href="{{ $canonical }}">
    @endunless
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{{ $siteName }}">
    <meta property="og:locale" content="id_ID">
    <meta property="og:title" content="{{ $pageTitle }}">
    <meta property="og:description" content="{{ $pageDesc }}">
    <meta property="og:url" content="{{ $canonical }}">
    <meta property="og:image" content="{{ asset('img/og.png') }}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="theme-color" content="#ffffff">
    <meta name="asset-base" content="{{ rtrim(asset('/'), '/') }}/">
    <title>{{ $pageTitle }}</title>
    <link rel="icon" href="{{ asset('favicon.svg') }}" type="image/svg+xml">
    <link rel="icon" href="{{ asset('favicon-96.png') }}" type="image/png" sizes="96x96">
    <link rel="apple-touch-icon" href="{{ asset('apple-touch-icon.png') }}">
    @stack('head')
    <link rel="preload" href="/fonts/poppins-700-latin.woff2" as="font" type="font/woff2" crossorigin>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body class="flex min-h-screen flex-col">
        <header class="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur-sm">
            <div class="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:h-16 sm:gap-8 sm:px-6">
                <a href="{{ route('home') }}" class="flex min-w-0 items-center gap-2 sm:gap-2.5" aria-label="TheSolutionID Tools, ke beranda">
                    @include('partials.brand', ['size' => 24])
                    <span class="font-display whitespace-nowrap text-[15px] leading-none sm:text-[17px]">TheSolutionID<span class="text-muted max-[359px]:hidden">-Tools</span></span>
                </a>
                <nav class="ml-auto flex h-full items-stretch gap-0.5 text-sm sm:ml-0 sm:flex-1 sm:gap-2" aria-label="Utama">
                    @foreach (array_filter([['home', 'Alat', ['home', 'tool']], ['guide', 'Panduan', ['guide', 'guide.show']], auth()->check() ? ['history', 'Riwayat', ['history']] : null]) as [$r, $label, $active])
                        <a href="{{ route($r) }}"
                           @if (request()->routeIs(...$active)) aria-current="page" @endif
                           @class([
                               'relative flex items-center px-2 font-medium transition-colors sm:px-2.5',
                               'text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand sm:after:inset-x-2.5' => request()->routeIs(...$active),
                               'text-muted hover:text-ink' => ! request()->routeIs(...$active),
                           ])>{{ $label }}</a>
                    @endforeach
                </nav>
                @auth
                <form method="POST" action="{{ route('logout') }}">
                    @csrf
                    <button class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-canvas hover:text-ink" aria-label="Keluar">
                        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/></svg>
                        <span class="hidden sm:inline">Keluar</span>
                    </button>
                </form>
                @endauth
            </div>
        </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        @if (session('status'))
            <div class="mb-6 rounded-md border border-ok/25 bg-ok-soft px-4 py-3 text-sm text-ok" role="status">{{ session('status') }}</div>
        @endif
        @yield('content')
    </main>

        <footer class="mt-6 border-t border-line bg-white">
            <div class="mx-auto grid max-w-6xl gap-4 px-4 py-6 text-[13px] text-muted sm:grid-cols-[1fr_auto] sm:items-center sm:px-6">
                <p class="flex items-start gap-2">
                    <svg viewBox="0 0 24 24" class="mt-px size-4 shrink-0 text-slate" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                    <span>File diproses di perangkat ini dan tidak pernah diunggah ke server.</span>
                </p>
                <p class="sm:text-right">© {{ date('Y') }} <a href="https://thesolutionid.my.id/" class="font-medium text-ink underline decoration-line underline-offset-2 transition-colors hover:text-accent hover:decoration-accent">The Solution ID</a> · Butuh website untuk bisnis? <a href="https://thesolutionid.my.id/" class="whitespace-nowrap font-medium text-accent hover:underline">Kunjungi kami</a></p>
            </div>
        </footer>
</body>
</html>
