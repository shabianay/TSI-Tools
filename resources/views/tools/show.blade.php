@extends('layouts.app', ['title' => $tool['name'].' Online Gratis', 'description' => $tool['desc'].' Gratis, tanpa daftar, file tidak diunggah ke server.'])

@section('content')
<nav class="mb-4 flex items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
    <a href="{{ route('home') }}" class="hover:text-ink hover:underline">Alat</a>
    <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    <span>{{ $groupName }}</span>
</nav>

<div class="mb-7 flex flex-wrap items-start gap-3.5">
    <span class="mt-1 text-slate">@include('partials.icon', ['name' => $tool['icon'], 'class' => 'size-7'])</span>
    <div class="max-w-2xl">
        <h1 class="font-display text-[26px] leading-tight sm:text-[30px]">{{ $tool['name'] }}</h1>
        <p class="mt-1.5 text-muted">{{ $tool['desc'] }}</p>
    </div>
    <a href="{{ route('guide.show', $tool['slug']) }}" class="btn-ghost btn-sm ml-auto mt-1">
        <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h5"/></svg>
        Cara pakai
    </a>
</div>

{{-- Antarmuka alat dibangun oleh resources/js/tools/{{ $tool['slug'] }}.js --}}
<div id="tool-root"
     class="max-w-4xl"
     data-tool="{{ $tool['slug'] }}"
     data-log-url="{{ auth()->check() ? route('history.store') : (config('app.guest_task_log') ? route('task.log') : '') }}">
    <div class="card px-6 py-16 text-center text-sm text-muted">Memuat alat…</div>
</div>

<noscript>
    <p class="mt-4 max-w-4xl rounded-md border border-bad/20 bg-bad-soft p-4 text-sm text-bad">Alat ini membutuhkan JavaScript karena semua file diproses di browser.</p>
</noscript>
@endsection
