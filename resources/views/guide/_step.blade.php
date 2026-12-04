<li id="langkah-{{ $n }}" class="flex scroll-mt-24 gap-3.5 sm:gap-4">
    <span class="grid size-7 shrink-0 place-items-center rounded-full bg-slate text-[13px] font-semibold text-white" aria-hidden="true">{{ $n }}</span>
    <div class="min-w-0 flex-1 pt-0.5">
        <h3 class="font-semibold"><span class="sr-only">Langkah {{ $n }}: </span>{{ $title }}</h3>
        <div class="prose-guide mt-1.5 max-w-2xl text-[15px] leading-relaxed text-muted">{!! \Illuminate\Support\Str::inlineMarkdown($body) !!}</div>
        @if ($image)
            <figure class="mt-4 max-w-3xl">
                <a href="{{ $image }}" target="_blank" rel="noopener" class="block overflow-hidden rounded-md border border-line bg-white shadow-panel transition-shadow hover:shadow-raise" title="Buka gambar ukuran penuh">
                    @php [$w, $h] = \App\Support\Guide::dimensions($image); @endphp
                    <img src="{{ $image }}" @if ($w) width="{{ $w }}" height="{{ $h }}" @endif alt="Tampilan langkah {{ $n }}: {{ $alt }}" loading="lazy" decoding="async" class="block h-auto w-full">
                </a>
            </figure>
        @endif
    </div>
</li>
