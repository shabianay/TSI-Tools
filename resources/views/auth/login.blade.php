@extends('layouts.app', ['title' => 'Masuk', 'noindex' => true])

@section('content')
<div class="mx-auto flex min-h-[calc(100vh-8rem)] max-w-sm flex-col justify-center">
    <div class="mb-8 flex items-center gap-3">
        @include('partials.brand', ['size' => 40])
        <div>
            <div class="font-display text-xl leading-tight">TheSolutionID<span class="text-muted">-Tools</span></div>
            <div class="text-sm text-muted">Konversi, kompres, dan OCR dokumen</div>
        </div>
    </div>

    <form method="POST" action="{{ route('login') }}" class="card space-y-5 p-6 sm:p-7">
        @csrf
        <h1 class="font-display text-lg">Masuk</h1>

        @if ($errors->any())
            <p class="rounded-md border border-bad/20 bg-bad-soft px-3 py-2.5 text-sm text-bad" role="alert">{{ $errors->first() }}</p>
        @endif

        <div>
            <label for="email" class="field-label">Email</label>
            <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="username" class="input">
        </div>
        <div>
            <label for="password" class="field-label">Password</label>
            <input id="password" name="password" type="password" required autocomplete="current-password" class="input">
        </div>
        <label class="check">
            <input type="checkbox" name="remember" value="1">
            <span>Ingat saya di perangkat ini</span>
        </label>

        <button class="btn-primary w-full">Masuk</button>
    </form>

    <p class="mt-6 text-center text-[13px] text-muted">Hanya untuk pemilik. Tidak ada pendaftaran akun.</p>
</div>
@endsection
