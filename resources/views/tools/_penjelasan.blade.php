{{-- Penjelasan, tanya jawab, dan alat lanjutan (isi: App\Support\ToolContent) --}}
@php($md = fn (string $t) => \Illuminate\Support\Str::inlineMarkdown($t))
<div class="prose-guide mt-12 max-w-2xl border-t border-line pt-8 sm:mt-14 sm:pt-10">
    <section aria-labelledby="penjelasan">
        <h2 id="penjelasan" class="font-display text-xl leading-snug">{{ $content['heading'] }}</h2>
        <div class="mt-3 space-y-3 leading-relaxed text-muted">
            @foreach ($content['body'] as $p)
                <p>{!! $md($p) !!}</p>
            @endforeach
        </div>
        <a href="{{ route('guide.show', $tool['slug']) }}" class="mt-3 inline-flex min-h-9 items-center gap-1 font-medium text-accent hover:underline">
            {{ $content['guide'] }}
            <svg viewBox="0 0 24 24" class="size-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </a>
    </section>

    <section class="mt-9" aria-labelledby="tanya-jawab">
        <h2 id="tanya-jawab" class="font-display text-xl leading-snug">Tanya jawab</h2>
        <div class="mt-4 space-y-5">
            @foreach ($content['faq'] as [$q, $a])
                <div>
                    <h3 class="font-semibold">{{ $q }}</h3>
                    <p class="mt-1 leading-relaxed text-muted">{!! $md($a) !!}</p>
                </div>
            @endforeach
        </div>
    </section>

    @if ($next->isNotEmpty())
        <section class="mt-9" aria-labelledby="lanjut">
            <h2 id="lanjut" class="font-display text-xl leading-snug">Sering dipakai bersama</h2>
            <ul class="mt-2 divide-y divide-line">
                @foreach ($next as $t)
                    <li>
                        <a href="{{ route('tool', $t['slug']) }}" class="group block py-3">
                            <span class="font-medium text-ink group-hover:text-accent group-hover:underline">{{ $t['name'] }}</span>
                            <span class="mt-0.5 block text-sm text-muted">{{ $t['desc'] }}</span>
                        </a>
                    </li>
                @endforeach
            </ul>
        </section>
    @endif
</div>
