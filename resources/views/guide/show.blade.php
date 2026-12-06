@extends('layouts.app', ['title' => 'Cara '.$tool['name'].' — Panduan', 'description' => $guide['intro']])

@push('head')
<script type="application/ld+json">{!! json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'HowTo',
    'name' => 'Cara memakai '.$tool['name'],
    'description' => $guide['intro'],
    'inLanguage' => 'id',
    'tool' => [['@type' => 'HowToTool', 'name' => 'TheSolutionID Tools — '.$tool['name']]],
    'step' => collect($guide['steps'])->values()->map(fn ($s, $i) => array_filter([
        '@type' => 'HowToStep',
        'position' => $i + 1,
        'name' => $s['title'],
        'text' => strip_tags(\Illuminate\Support\Str::inlineMarkdown($s['body'])),
        'image' => $s['image'],
        'url' => route('guide.show', $tool['slug']).'#langkah-'.($i + 1),
    ])),
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
@endpush

@section('content')
<div class="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
    <aside class="hidden lg:block" aria-label="Daftar panduan">
        <div class="sticky top-24 space-y-5 text-sm">
            <a href="{{ route('guide') }}" class="block font-semibold hover:text-accent">Semua panduan</a>
            @foreach ($groupNames as $key => $label)
                @continue(empty($groups[$key]))
                <div>
                    <div class="mb-1.5 text-[13px] text-muted">{{ $label }}</div>
                    <ul class="space-y-0.5 border-l border-line">
                        @foreach ($groups[$key] as $t)
                            <li>
                                <a href="{{ route('guide.show', $t['slug']) }}"
                                   @if ($t['slug'] === $tool['slug']) aria-current="page" @endif
                                   @class(['-ml-px block border-l-2 py-1 pl-3 transition-colors',
                                       'border-brand font-semibold text-ink' => $t['slug'] === $tool['slug'],
                                       'border-transparent text-muted hover:border-line-strong hover:text-ink' => $t['slug'] !== $tool['slug']])>{{ $t['name'] }}</a>
                            </li>
                        @endforeach
                    </ul>
                </div>
            @endforeach
        </div>
    </aside>

    <article class="min-w-0">
        <nav class="mb-4 flex items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
            <a href="{{ route('guide') }}" class="hover:text-ink hover:underline">Panduan</a>
            <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            <span>{{ $groupName }}</span>
        </nav>

        <header class="mb-10 flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <div class="min-w-0 max-w-2xl flex-1">
                <h1 class="flex items-center gap-3 font-display text-[26px] leading-tight sm:text-[30px]">
                    <span class="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-slate shadow-panel sm:size-11">@include('partials.icon', ['name' => $tool['icon'], 'class' => 'size-[22px] sm:size-6'])</span>
                    <span class="min-w-0">{{ $tool['name'] }}</span>
                </h1>
                <p class="mt-2.5 text-muted">{{ $guide['intro'] }}</p>
            </div>
            <a href="{{ route('tool', $tool['slug']) }}" class="btn-primary self-start">
                Buka alat
                <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </a>
        </header>

        <ol class="space-y-12">
            @foreach ($guide['steps'] as $i => $step)
                @include('guide._step', ['n' => $i + 1, 'title' => $step['title'], 'body' => $step['body'], 'image' => $step['image'], 'alt' => $step['title']])
            @endforeach
        </ol>

        @if (! empty($guide['tips']))
            <section class="mt-12 rounded-lg border border-line bg-white p-5 sm:p-6" aria-labelledby="tips">
                <h2 id="tips" class="text-[15px] font-semibold">Tips dan batasan</h2>
                <ul class="prose-guide mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted marker:text-line-strong">
                    @foreach ($guide['tips'] as $tip)
                        <li>{!! \Illuminate\Support\Str::inlineMarkdown($tip) !!}</li>
                    @endforeach
                </ul>
            </section>
        @endif

        <nav class="mt-12 grid gap-3 border-t border-line pt-6 sm:grid-cols-2" aria-label="Panduan lain">
            @if ($prev)
                <a href="{{ route('guide.show', $prev['slug']) }}" class="card group px-4 py-3 transition-colors hover:border-line-strong">
                    <div class="text-[13px] text-muted">Sebelumnya</div>
                    <div class="font-semibold group-hover:text-accent">{{ $prev['name'] }}</div>
                </a>
            @else <span></span> @endif
            @if ($next)
                <a href="{{ route('guide.show', $next['slug']) }}" class="card group px-4 py-3 text-right transition-colors hover:border-line-strong">
                    <div class="text-[13px] text-muted">Berikutnya</div>
                    <div class="font-semibold group-hover:text-accent">{{ $next['name'] }}</div>
                </a>
            @endif
        </nav>
    </article>
</div>
@endsection
