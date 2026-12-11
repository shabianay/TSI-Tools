@extends('layouts.app', [
    'title' => $content['title'] ?? $tool['name'].' Online Gratis',
    'description' => $content['meta'] ?? $tool['desc'].' Gratis, tanpa daftar, file tidak diunggah ke server.',
])

@push('head')
<script type="application/ld+json">{!! json_encode([
    '@context' => 'https://schema.org',
    '@graph' => [
        [
            '@type' => 'WebApplication',
            'name' => $tool['name'],
            'description' => $content['meta'] ?? $tool['desc'],
            'url' => route('tool', $tool['slug']),
            'applicationCategory' => 'UtilitiesApplication',
            'operatingSystem' => 'Semua (berjalan di browser)',
            'browserRequirements' => 'Membutuhkan JavaScript',
            'inLanguage' => 'id',
            'isAccessibleForFree' => true,
            'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'IDR'],
            'isPartOf' => ['@id' => route('home').'#website'],
            'publisher' => ['@id' => 'https://thesolutionid.my.id/#organization'],
        ],
        [
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'TheSolutionID Tools', 'item' => route('home')],
                ['@type' => 'ListItem', 'position' => 2, 'name' => $tool['name'], 'item' => route('tool', $tool['slug'])],
            ],
        ],
    ],
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
@endpush

@section('content')
<div class="mb-5 flex items-center gap-3 text-sm">
    <nav class="flex min-w-0 items-center gap-1.5 text-muted" aria-label="Breadcrumb">
        <a href="{{ route('home') }}" class="hover:text-ink hover:underline">Alat</a>
        <svg viewBox="0 0 24 24" class="size-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        <a href="{{ route('home') }}#grp-{{ $tool['group'] }}" class="truncate hover:text-ink hover:underline">{{ $groupName }}</a>
    </nav>
    <a href="{{ route('guide.show', $tool['slug']) }}" class="-mr-2 ml-auto inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium text-accent transition-colors hover:bg-accent-soft lg:hidden">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h5"/></svg>
        Cara pakai
    </a>
</div>

<div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
    <div class="min-w-0">
        <header class="mb-6">
            <h1 class="flex items-center gap-3 font-display text-[26px] leading-tight sm:text-[30px]">
                <span class="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-slate shadow-panel sm:size-11">@include('partials.icon', ['name' => $tool['icon'], 'class' => 'size-[22px] sm:size-6'])</span>
                <span class="min-w-0">{{ $tool['name'] }}</span>
            </h1>
            <p class="mt-2.5 max-w-2xl text-muted">{{ $tool['desc'] }}</p>
        </header>

        {{-- Antarmuka alat dibangun oleh resources/js/tools/{{ $tool['slug'] }}.js --}}
        <div id="tool-root"
             data-tool="{{ $tool['slug'] }}"
             data-log-url="{{ auth()->check() ? route('history.store') : (config('app.guest_task_log') ? route('task.log') : '') }}">
            <div class="card px-6 py-16 text-center text-sm text-muted">Memuat alat…</div>
        </div>

        <noscript>
            <p class="mt-4 rounded-md border border-bad/20 bg-bad-soft p-4 text-sm text-bad">Alat ini membutuhkan JavaScript karena semua file diproses di browser.</p>
        </noscript>

        @if ($content)
            @include('tools._penjelasan')
        @endif
    </div>

    <aside class="space-y-5 lg:pt-1" aria-label="Bantuan dan alat terkait">
        @if ($steps->isNotEmpty())
            <section class="hidden rounded-lg border border-line bg-white p-5 shadow-panel lg:block" aria-labelledby="ringkas">
                <h2 id="ringkas" class="text-sm font-semibold">Cara pakai singkat</h2>
                <ol class="mt-3 space-y-2.5">
                    @foreach ($steps as $i => $title)
                        <li class="flex gap-2.5 text-sm">
                            <span class="grid size-5 shrink-0 place-items-center rounded-full bg-canvas text-[11px] font-semibold text-slate ring-1 ring-line" aria-hidden="true">{{ $i + 1 }}</span>
                            <span class="leading-5">{{ $title }}</span>
                        </li>
                    @endforeach
                </ol>
                <a href="{{ route('guide.show', $tool['slug']) }}" class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                    Panduan lengkap bergambar
                    <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                </a>
            </section>
        @endif

        @if ($related->isNotEmpty())
            <section aria-labelledby="terkait">
                <h2 id="terkait" class="mb-2 text-sm font-semibold">Alat lain di {{ $groupName }}</h2>
                <ul class="overflow-hidden rounded-lg border border-line bg-white shadow-panel divide-y divide-line">
                    @foreach ($related as $t)
                        <li>
                            <a href="{{ route('tool', $t['slug']) }}" class="group flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-canvas">
                                <span class="shrink-0 text-slate group-hover:text-accent">@include('partials.icon', ['name' => $t['icon'], 'class' => 'size-[18px]'])</span>
                                <span class="min-w-0 flex-1 truncate font-medium group-hover:text-accent">{{ $t['name'] }}</span>
                            </a>
                        </li>
                    @endforeach
                </ul>
            </section>
        @endif
    </aside>
</div>
@endsection
