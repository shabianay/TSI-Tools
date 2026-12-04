{{-- Tanda logo TheSolutionID: kotak slate 2×3 dengan satu kotak biru. $size = tinggi dalam px. --}}
@php($h = $size ?? 26)
<svg viewBox="0 0 22 34" height="{{ $h }}" width="{{ round($h * 22 / 34) }}" aria-hidden="true" class="shrink-0 {{ $class ?? '' }}">
    <rect x="0" y="0" width="10" height="10" fill="{{ $tone ?? '#40505F' }}"/>
    <rect x="0" y="12" width="10" height="10" fill="{{ $tone ?? '#40505F' }}"/>
    <rect x="12" y="12" width="10" height="10" fill="{{ $tone ?? '#40505F' }}"/>
    <rect x="0" y="24" width="10" height="10" fill="#3398DA"/>
</svg>
