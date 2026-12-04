@extends('layouts.app', ['title' => 'Halaman tidak ditemukan', 'noindex' => true])

@section('content')
<div class="mx-auto max-w-md py-16 text-center">
    <p class="text-sm font-semibold text-muted tabular-nums">404</p>
    <h1 class="font-display mt-2 text-[26px] leading-tight">Halaman tidak ditemukan</h1>
    <p class="mt-2 text-muted">Alamatnya mungkin salah ketik atau halaman sudah tidak ada.</p>
    <div class="mt-6 flex justify-center gap-2">
        <a href="{{ route('home') }}" class="btn-primary">Ke daftar alat</a>
        <a href="{{ route('guide') }}" class="btn-ghost">Panduan</a>
    </div>
</div>
@endsection
