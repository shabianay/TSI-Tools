@php
    $map = [
        'success' => ['Berhasil', 'bg-ok-soft text-ok ring-ok/20'],
        'original' => ['File asli', 'bg-warn-soft text-warn ring-warn/25'],
        'failed' => ['Gagal', 'bg-bad-soft text-bad ring-bad/20'],
    ];
    [$label, $cls] = $map[$status] ?? [$status, 'bg-canvas text-muted ring-line'];
@endphp
<span class="inline-flex shrink-0 items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset {{ $cls }}">
    <span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>{{ $label }}
</span>
