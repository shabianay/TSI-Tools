@extends('layouts.app', ['title' => 'Kompres PDF, Konversi & OCR Dokumen Gratis'])

@push('head')
<script type="application/ld+json">{!! json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'WebApplication',
    'name' => config('app.name'),
    'url' => route('home'),
    'applicationCategory' => 'UtilitiesApplication',
    'operatingSystem' => 'Semua (berjalan di browser)',
    'inLanguage' => 'id',
    'isAccessibleForFree' => true,
    'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'IDR'],
    'featureList' => collect(\App\Support\Tools::all())->pluck('name')->values(),
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
@endpush

@section('content')
<div class="mb-8 max-w-2xl">
    <h1 class="font-display text-[28px] leading-tight sm:text-[32px]">Mau mengerjakan apa?</h1>
    <p class="mt-2 text-muted">Kompres PDF sampai di bawah 1 MB, ubah Word ke PDF atau PDF ke Word, dan baca teks dari hasil scan. Gratis, tanpa daftar, dan file diproses di browser ini tanpa diunggah.</p>
</div>

<div class="space-y-8">
    @foreach ($groupNames as $key => $label)
        @continue(empty($groups[$key]))
        <section aria-labelledby="grp-{{ $key }}">
            <div class="mb-3 flex items-baseline gap-2">
                <h2 id="grp-{{ $key }}" class="text-[15px] font-semibold">{{ $label }}</h2>
                <span class="text-[13px] text-muted tabular-nums">{{ count($groups[$key]) }} alat</span>
            </div>
            <ul class="card grid divide-y divide-line overflow-hidden md:grid-cols-2 md:divide-y-0">
                @foreach ($groups[$key] as $i => $tool)
                    <li @class(['md:border-line', 'md:border-t' => $loop->index >= 2, 'md:border-l' => $loop->index % 2 === 1, 'md:col-span-2' => $loop->last && $loop->count % 2 === 1])>
                        <a href="{{ route('tool', $tool['slug']) }}" class="group flex h-full items-start gap-3.5 px-4 py-4 transition-colors hover:bg-canvas sm:px-5">
                            <span class="mt-0.5 text-slate transition-colors group-hover:text-accent">
                                @include('partials.icon', ['name' => $tool['icon'], 'class' => 'size-[22px]'])
                            </span>
                            <span class="min-w-0 flex-1">
                                <span class="block font-semibold group-hover:text-accent">{{ $tool['name'] }}</span>
                                <span class="mt-0.5 block text-sm leading-snug text-muted">{{ $tool['desc'] }}</span>
                            </span>
                            <svg viewBox="0 0 24 24" class="mt-1 size-4 shrink-0 text-line-strong transition-all group-hover:translate-x-0.5 group-hover:text-accent" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                        </a>
                    </li>
                @endforeach
            </ul>
        </section>
    @endforeach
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
