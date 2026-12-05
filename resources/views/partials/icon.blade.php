@php
    $paths = [
        'doc-pdf' => '<path d="M5 3h8l4 4v6"/><path d="M13 3v4h4"/><path d="M9 21h10M15 17l4 4-4 4" transform="translate(0 -4)"/>',
        'pdf-doc' => '<path d="M5 3h8l4 4v14H5z"/><path d="M13 3v4h4"/><path d="M8 12h6M8 15h6M8 18h4"/>',
        'img-pdf' => '<rect x="3" y="4" width="13" height="11" rx="1.5"/><path d="m3 13 4-4 4 4 2-2 3 3"/><path d="M14 20h7M18 17l3 3-3 3" transform="translate(0 -2)"/>',
        'pdf-img' => '<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 2-2 5 5"/>',
        'compress' => '<path d="M5 3h8l4 4v14H5z"/><path d="m9 9 2 2 2-2M9 17l2-2 2 2M11 11v-6M11 15v4" />',
        'ocr' => '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9h8M8 12h8M8 15h5"/>',
        'merge' => '<path d="M7 4v5a4 4 0 0 0 4 4h0a4 4 0 0 1 4 4v3M17 4v5a4 4 0 0 1-4 4"/><path d="m12 17 3 3 3-3"/>',
        'split' => '<path d="M12 3v7M12 10l-5 5v6M12 10l5 5v6"/><path d="m4 18 3 3 3-3M14 18l3 3 3-3"/>',
        'img' => '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
        'doc' => '<path d="M5 3h8l4 4v14H5z"/><path d="M13 3v4h4"/><path d="m8 12 1.5 6 1.5-4 1.5 4 1.5-6"/>',
        'table' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
        'slides' => '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/><path d="M7 8h6M7 11h10"/>',
        'rotate' => '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
        'stamp' => '<path d="M9 4h6l-1 7h-4z"/><path d="M5 15h14v3H5zM7 21h10"/>',
        'number' => '<path d="M5 3h10l4 4v14H5z"/><path d="M10 13h1v5M10 18h2"/>',
        'lock' => '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
        'sign' => '<path d="M3 17c3-1 4-9 6-9s1 8 3 8 2-4 3.5-4 1.5 3 3 3"/><path d="M3 21h18"/>',
        'wrench' => '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
        'compare' => '<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/><path d="M5.5 8h2M5.5 11h2M16.5 8h2M16.5 11h2M16.5 14h2"/>',
        'crop' => '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
        'person' => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M6.5 21c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',
        'card' => '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/>',
        'swap' => '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
        'unlock' => '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/>',
    ];
@endphp
<svg viewBox="0 0 24 24" class="{{ $class ?? 'size-5' }}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{!! $paths[$name] ?? $paths['doc'] !!}</svg>
