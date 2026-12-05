<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @auth
        <meta name="csrf-token" content="{{ csrf_token() }}">
    @endauth
    @php
        $siteName = config('app.name');
        $pageTitle = isset($title) ? $title.' · '.$siteName : $siteName;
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
            <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 sm:h-16 sm:flex-nowrap sm:gap-8 sm:px-6">
                <a href="{{ route('home') }}" class="flex h-14 flex-1 items-center gap-2.5 sm:h-auto sm:flex-none" aria-label="TheSolutionID-Tools, ke beranda">
                    @include('partials.brand', ['size' => 26])
                    <span class="font-display whitespace-nowrap text-[15px] leading-none sm:text-[17px]">TheSolutionID<span class="text-muted">-Tools</span></span>
                </a>
                <nav class="order-last -mx-1 flex h-11 w-full items-stretch gap-1 text-sm sm:order-none sm:mx-0 sm:h-full sm:w-auto sm:flex-1 sm:gap-2" aria-label="Utama">
                    @foreach (array_filter([['home', 'Alat', ['home', 'tool']], ['guide', 'Panduan', ['guide', 'guide.show']], auth()->check() ? ['history', 'Riwayat', ['history']] : null]) as [$r, $label, $active])
                        <a href="{{ route($r) }}"
                           @if (request()->routeIs(...$active)) aria-current="page" @endif
                           @class([
                               'relative flex items-center px-2 font-medium transition-colors sm:px-2.5',
                               'text-ink after:absolute after:inset-x-2.5 after:bottom-0 after:h-0.5 after:bg-brand' => request()->routeIs(...$active),
                               'text-muted hover:text-ink' => ! request()->routeIs(...$active),
                           ])>{{ $label }}</a>
                    @endforeach
                </nav>
                @auth
                <form method="POST" action="{{ route('logout') }}">
                    @csrf
                    <button class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-canvas hover:text-ink">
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

        <footer class="border-t border-line">
            <div class="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-[13px] text-muted sm:flex-row sm:items-start sm:px-6">
                <span class="flex items-start gap-2">
                    <svg viewBox="0 0 24 24" class="mt-px size-4 shrink-0 text-slate" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                    <span>File diproses di perangkat ini dan tidak pernah diunggah ke server.</span>
                </span>
                <span class="shrink-0 sm:ml-auto">© {{ date('Y') }} <a href="https://thesolutionid.my.id/" class="font-medium text-ink underline decoration-line underline-offset-2 transition-colors hover:text-brand hover:decoration-brand">TheSolutionID</a> · Butuh website untuk bisnis? <a href="https://thesolutionid.my.id/" class="whitespace-nowrap font-medium text-brand hover:underline">Kunjungi kami</a></span>
            </div>
        </footer>
</body>
</html>
