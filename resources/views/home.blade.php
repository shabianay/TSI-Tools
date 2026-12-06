@extends('layouts.app', [
    'fullTitle' => 'TheSolutionID Tools (The Solution ID) – Kompres PDF, Konversi & OCR Gratis',
    'description' => 'TheSolutionID Tools dari The Solution ID: kompres PDF di bawah 1 MB, Word ke PDF, PDF ke Word, OCR, pas foto, gabung & pisah PDF. Gratis, tanpa daftar, file tidak diunggah.',
])

@push('head')
{{-- WebSite + Organization: dipakai Google untuk nama situs di hasil pencarian & mengaitkan merek --}}
<script type="application/ld+json">{!! json_encode([
    '@context' => 'https://schema.org',
    '@graph' => [
        [
            '@type' => 'WebSite',
            '@id' => route('home').'#website',
            'name' => 'TheSolutionID Tools',
            'alternateName' => ['The Solution ID Tools', 'Tools The Solution ID', 'TheSolutionID-Tools', 'TSI Tools'],
            'url' => route('home'),
            'inLanguage' => 'id',
            'publisher' => ['@id' => 'https://thesolutionid.my.id/#organization'],
        ],
        [
            '@type' => 'Organization',
            '@id' => 'https://thesolutionid.my.id/#organization',
            'name' => 'The Solution ID',
            'alternateName' => ['TheSolutionID', 'The Solution ID Indonesia'],
            'url' => 'https://thesolutionid.my.id/',
            'logo' => asset('apple-touch-icon.png'),
        ],
    ],
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
<script type="application/ld+json">{!! json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'WebApplication',
    'name' => 'TheSolutionID Tools',
    'alternateName' => 'The Solution ID Tools',
    'url' => route('home'),
    'publisher' => ['@id' => 'https://thesolutionid.my.id/#organization'],
    'applicationCategory' => 'UtilitiesApplication',
    'operatingSystem' => 'Semua (berjalan di browser)',
    'inLanguage' => 'id',
    'isAccessibleForFree' => true,
    'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'IDR'],
    'featureList' => collect(\App\Support\Tools::all())->pluck('name')->values(),
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
@endpush

@section('content')
<div class="mb-8 sm:mb-10">
    <p class="mb-1.5 text-[13px] font-semibold tracking-wide text-accent">TheSolutionID Tools</p>
    <h1 class="font-display text-[28px] leading-tight sm:text-[34px]">Mau mengerjakan apa?</h1>
    <p class="mt-2 max-w-2xl text-muted">Dari The Solution ID: kompres PDF sampai di bawah 1 MB, ubah Word ke PDF atau PDF ke Word, buat pas foto, dan baca teks dari hasil scan. Gratis, tanpa daftar, dan file diproses di browser ini tanpa diunggah.</p>

    <div class="mt-6 max-w-2xl">
        <label for="cari-alat" class="sr-only">Cari alat</label>
        <div class="relative">
            <svg viewBox="0 0 24 24" class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
            <input id="cari-alat" type="search" autocomplete="off" enterkeyhint="search" data-tool-search
                   placeholder="Cari alat, mis. kompres, KTP, pas foto, gabung"
                   class="input h-12 pl-11 sm:text-[15px]">
        </div>
        <p class="mt-2 text-[13px] text-muted" data-tool-search-status aria-live="polite"></p>
    </div>

    <nav class="-mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0" aria-label="Kelompok alat" data-group-chips>
        <ul class="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            @foreach ($groupNames as $key => $label)
                @continue(empty($groups[$key]))
                <li><a href="#grp-{{ $key }}" class="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3.5 py-1.5 text-sm font-medium text-ink shadow-panel transition-colors hover:border-accent/50 hover:text-accent">{{ $label }} <span class="text-[12px] font-normal text-muted tabular-nums">{{ count($groups[$key]) }}</span></a></li>
            @endforeach
        </ul>
    </nav>
</div>

<div class="space-y-9" data-tool-groups>
    @foreach ($groupNames as $key => $label)
        @continue(empty($groups[$key]))
        <section id="grp-{{ $key }}" class="scroll-mt-20" aria-labelledby="grp-{{ $key }}-h" data-tool-group>
            <div class="mb-3 flex items-baseline gap-2">
                <h2 id="grp-{{ $key }}-h" class="text-base font-semibold">{{ $label }}</h2>
                <span class="text-[13px] text-muted tabular-nums" data-group-count>{{ count($groups[$key]) }} alat</span>
            </div>
            <ul class="grid gap-2.5 md:grid-cols-2 md:gap-3">
                @foreach ($groups[$key] as $tool)
                    <li data-tool-item data-search="{{ \Illuminate\Support\Str::lower($tool['name'].' '.$tool['desc'].' '.$label.' '.(\App\Support\Tools::KEYWORDS[$tool['slug']] ?? '')) }}">
                        <a href="{{ route('tool', $tool['slug']) }}" class="group flex h-full items-start gap-3.5 rounded-lg border border-line bg-white px-4 py-3.5 shadow-panel transition-[border-color,box-shadow] hover:border-accent/40 hover:shadow-raise sm:px-5 sm:py-4">
                            <span class="mt-0.5 shrink-0 text-slate transition-colors group-hover:text-accent">
                                @include('partials.icon', ['name' => $tool['icon'], 'class' => 'size-[22px]'])
                            </span>
                            <span class="min-w-0 flex-1">
                                <span class="block font-semibold leading-snug group-hover:text-accent">{{ $tool['name'] }}</span>
                                <span class="mt-0.5 block text-sm leading-snug text-muted">{{ $tool['desc'] }}</span>
                            </span>
                            <svg viewBox="0 0 24 24" class="mt-1 size-4 shrink-0 text-line-strong transition-[color,translate] group-hover:translate-x-0.5 group-hover:text-accent" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                        </a>
                    </li>
                @endforeach
            </ul>
        </section>
    @endforeach

    <div class="hidden rounded-lg border border-dashed border-line-strong bg-white px-6 py-10 text-center" data-tool-empty>
        <p class="font-semibold">Alat tidak ditemukan</p>
        <p class="mt-1 text-sm text-muted">Coba kata lain, misalnya <q>pdf</q>, <q>foto</q>, atau <q>word</q>.</p>
        <button type="button" class="btn-ghost btn-sm mt-4" data-tool-search-clear>Tampilkan semua alat</button>
    </div>
</div>

@if ($recent->isNotEmpty())
    <section class="mt-12" aria-labelledby="recent">
        <div class="mb-3 flex items-baseline justify-between">
            <h2 id="recent" class="text-[15px] font-semibold">Terakhir dikerjakan</h2>
            <a href="{{ route('history') }}" class="text-sm font-medium text-accent hover:underline">Semua riwayat</a>
        </div>
        <ul class="card divide-y divide-line">
            @foreach ($recent as $log)
                <li class="flex items-center gap-3 px-4 py-3 text-sm sm:px-5">
                    @include('partials.status', ['status' => $log->status])
                    <span class="min-w-0 flex-1 truncate font-medium" title="{{ $log->file_name }}">{{ $log->file_name }}</span>
                    <span class="hidden text-muted md:inline">{{ $log->toolName() }}</span>
                    <span class="shrink-0 text-[13px] text-muted">{{ $log->created_at->diffForHumans() }}</span>
                </li>
            @endforeach
        </ul>
    </section>
@endif
@endsection
