@extends('layouts.app', ['title' => 'Panduan Pemakaian', 'description' => 'Cara memakai setiap alat TheSolutionID-Tools langkah demi langkah dengan gambar: kompres PDF, konversi Word/PDF, pas foto dan ganti background, OCR, gabung, pisah, dan tanda tangan PDF.'])

@section('content')
<div class="mb-10 max-w-2xl">
    <h1 class="font-display text-[28px] leading-tight sm:text-[32px]">Panduan pemakaian</h1>
    <p class="mt-2 text-muted">Cara memakai setiap alat, langkah demi langkah, lengkap dengan gambar. Semua alat bekerja dengan pola yang sama: unggah, atur, unduh.</p>
</div>

<section class="mb-12" aria-labelledby="dasar">
    <h2 id="dasar" class="font-display mb-5 text-xl">Dasar-dasar</h2>
    <ol class="space-y-8">
        @foreach ([
            ['Pilih alat dari beranda', 'Tidak perlu daftar atau login. Alat dikelompokkan menjadi Kompresi, Konversi, Foto & Gambar, OCR, dan Edit PDF; klik nama alat untuk membukanya. Di setiap halaman alat ada tombol **Cara pakai** yang membuka panduan alat tersebut.', 'beranda'],
            ['Unggah, atur, unduh', 'Letakkan file di kotak unggah. Setiap file langsung tampil dengan pratinjau (gambar halaman pertama atau foto, beserta jumlah halaman atau ukurannya); klik **Lihat** untuk memeriksa isinya sebelum diproses. File yang rusak atau berpassword ditandai di daftar. Atur pilihan seperlunya, lalu klik tombol proses. Hasil langsung bisa diunduh. Setelah selesai, klik **Hapus hasil & file** bila memakai komputer bersama.', 'alat'],
        ] as $i => [$title, $body, $img])
            @include('guide._step', ['n' => $i + 1, 'title' => $title, 'body' => $body, 'image' => $images[$img] ?? null, 'alt' => $title])
        @endforeach
    </ol>
</section>

<section aria-labelledby="per-alat">
    <h2 id="per-alat" class="font-display mb-5 text-xl">Panduan per alat</h2>
    <div class="grid gap-8 md:grid-cols-2">
        @foreach ($groupNames as $key => $label)
            @continue(empty($groups[$key]))
            <div>
                <h3 class="mb-2 text-[15px] font-semibold">{{ $label }}</h3>
                <ul class="card divide-y divide-line">
                    @foreach ($groups[$key] as $tool)
                        <li>
                            <a href="{{ route('guide.show', $tool['slug']) }}" class="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas">
                                <span class="text-slate group-hover:text-accent">@include('partials.icon', ['name' => $tool['icon']])</span>
                                <span class="flex-1 font-medium group-hover:text-accent">{{ $tool['name'] }}</span>
                                <svg viewBox="0 0 24 24" class="size-4 text-line-strong group-hover:text-accent" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                            </a>
                        </li>
                    @endforeach
                </ul>
            </div>
        @endforeach
    </div>
</section>

<section class="mt-12 max-w-3xl rounded-lg border border-line bg-white p-5 sm:p-6" aria-labelledby="umum">
    <h2 id="umum" class="text-[15px] font-semibold">Hal yang perlu diketahui</h2>
    <ul class="mt-3 list-disc space-y-2 pl-5 text-sm text-muted marker:text-line-strong">
        <li>File diproses di browser perangkat ini dan tidak pernah dikirim ke server. Menutup tab berarti hasil yang belum diunduh ikut hilang.</li>
        <li>Batas ukuran file mengikuti memori perangkat. File sangat besar (puluhan MB) sebaiknya diproses di laptop; aplikasi memberi peringatan bila berisiko.</li>
        <li>Pemakaian pertama beberapa alat mengunduh mesin pemroses sekali saja, lalu tersimpan di cache browser: Kompres PDF dan OCR (±16–30 MB), pembaca HEIC untuk foto iPhone, dan model AI pemisah latar untuk Ganti Background serta Warna latar pas foto (±10 MB).</li>
        <li>Bila terjadi error, pesan di layar menjelaskan penyebab dan langkah berikutnya.</li>
    </ul>
</section>
@endsection
