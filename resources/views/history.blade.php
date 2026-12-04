@extends('layouts.app', ['title' => 'Riwayat', 'noindex' => true])

@section('content')
<div class="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div class="max-w-2xl">
        <h1 class="font-display text-[28px] leading-tight sm:text-[32px]">Riwayat tugas</h1>
        <p class="mt-2 text-muted">Hanya nama file, ukuran, dan status yang dicatat; isi file tidak pernah disimpan. Untuk pengunjung, nama file juga tidak disimpan.</p>
    </div>
    @if ($stats['total'] > 0)
        <form method="POST" action="{{ route('history.clear') }}" data-confirm="Hapus semua riwayat? Tindakan ini tidak bisa dibatalkan.">
            @csrf @method('DELETE')
            <button class="btn-danger btn-sm">Hapus semua riwayat</button>
        </form>
    @endif
</div>

<dl class="card mb-6 grid grid-cols-3 divide-x divide-line">
    <div class="px-4 py-4 sm:px-5">
        <dt class="text-[13px] text-muted">Total tugas</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{{ $stats['total'] }}</dd>
    </div>
    <div class="px-4 py-4 sm:px-5">
        <dt class="text-[13px] text-muted">Berhasil</dt>
        <dd class="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">
            {{ $stats['success'] }}
            @if ($stats['total'] > 0)<span class="text-sm font-normal text-muted">{{ number_format($stats['success'] / $stats['total'] * 100, 0, ',', '.') }}%</span>@endif
        </dd>
    </div>
    <div class="px-4 py-4 sm:px-5">
        <dt class="text-[13px] text-muted">Gagal</dt>
        <dd @class(['mt-1 text-xl font-semibold tabular-nums sm:text-2xl', 'text-bad' => $stats['failed'] > 0])>{{ $stats['failed'] }}</dd>
    </div>
</dl>

<div class="card overflow-hidden">
    <form method="GET" class="flex flex-wrap items-center gap-2 border-b border-line bg-canvas/60 px-4 py-3 sm:px-5">
        <label class="sr-only" for="f-tool">Alat</label>
        <select id="f-tool" name="tool" class="input w-auto min-w-40 py-1.5" data-autosubmit>
            <option value="">Semua alat</option>
            @foreach ($tools as $slug => $t)
                <option value="{{ $slug }}" @selected($tool === $slug)>{{ $t['name'] }}</option>
            @endforeach
        </select>
        <label class="sr-only" for="f-status">Status</label>
        <select id="f-status" name="status" class="input w-auto min-w-40 py-1.5" data-autosubmit>
            <option value="">Semua status</option>
            <option value="success" @selected($status === 'success')>Berhasil</option>
            <option value="original" @selected($status === 'original')>File asli dikembalikan</option>
            <option value="failed" @selected($status === 'failed')>Gagal</option>
        </select>
        <label class="sr-only" for="f-who">Pelaku</label>
        <select id="f-who" name="who" class="input w-auto min-w-40 py-1.5" data-autosubmit>
            <option value="">Semua pengguna</option>
            <option value="owner" @selected($who === 'owner')>Saya (pengelola)</option>
            <option value="guest" @selected($who === 'guest')>Pengunjung</option>
        </select>
        @if ($tool || $status || $who)
            <a href="{{ route('history') }}" class="text-sm font-medium text-accent hover:underline">Reset filter</a>
        @endif
    </form>

    <div class="overflow-x-auto">
        <table class="w-full text-sm">
            <thead class="border-b border-line text-left text-[13px] text-muted">
                <tr>
                    <th scope="col" class="px-4 py-2.5 font-medium sm:px-5">Waktu</th>
                    <th scope="col" class="px-4 py-2.5 font-medium">File</th>
                    <th scope="col" class="hidden px-4 py-2.5 font-medium md:table-cell">Alat</th>
                    <th scope="col" class="px-4 py-2.5 text-right font-medium">Ukuran</th>
                    <th scope="col" class="px-4 py-2.5 font-medium">Status</th>
                    <th scope="col" class="px-4 py-2.5"><span class="sr-only">Aksi</span></th>
                </tr>
            </thead>
            <tbody class="divide-y divide-line">
                @forelse ($logs as $log)
                    <tr class="align-top transition-colors hover:bg-canvas/70">
                        <td class="whitespace-nowrap px-4 py-3 text-muted sm:px-5" title="{{ $log->created_at }}">{{ $log->created_at->format('d/m/Y') }}<div class="text-xs">{{ $log->created_at->format('H:i') }}</div></td>
                        <td class="px-4 py-3">
                            <div @class(['max-w-[16rem] truncate sm:max-w-xs', 'font-medium' => $log->by_owner, 'text-muted' => ! $log->by_owner]) title="{{ $log->file_name }}">{{ $log->file_name }}</div>
                            <div class="text-xs text-muted md:hidden">{{ $log->toolName() }}</div>
                            @if ($log->file_count > 1)<div class="text-xs text-muted">{{ $log->file_count }} file</div>@endif
                            @if ($log->message)
                                <div @class(['mt-1 max-w-md text-xs', 'text-bad' => $log->status === 'failed', 'text-muted' => $log->status !== 'failed'])>{{ $log->message }}</div>
                            @endif
                        </td>
                        <td class="hidden whitespace-nowrap px-4 py-3 md:table-cell">{{ $log->toolName() }}</td>
                        <td class="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                            <span class="text-muted">{{ \App\Models\TaskLog::humanSize($log->size_before) }}</span>
                            @if ($log->size_after !== null)
                                <span class="text-muted">→</span> {{ \App\Models\TaskLog::humanSize($log->size_after) }}
                            @endif
                            @if (($p = $log->savingPercent()) !== null && $p > 0)
                                <div class="text-xs font-semibold text-ok">−{{ number_format($p, 1, ',', '.') }}%</div>
                            @endif
                        </td>
                        <td class="px-4 py-3">@include('partials.status', ['status' => $log->status])</td>
                        <td class="px-4 py-3 text-right">
                            <form method="POST" action="{{ route('history.destroy', $log) }}">
                                @csrf @method('DELETE')
                                <button class="rounded p-1 text-muted transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Hapus riwayat {{ $log->file_name }}" title="Hapus">
                                    <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
                                </button>
                            </form>
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="6" class="px-5 py-14 text-center">
                        <div class="font-semibold">{{ $tool || $status || $who ? 'Tidak ada yang cocok dengan filter ini.' : 'Belum ada riwayat.' }}</div>
                        <div class="mt-1 text-sm text-muted">{{ $tool || $status || $who ? 'Coba ubah atau reset filter.' : 'Tugas yang Anda jalankan akan tercatat di sini.' }}</div>
                    </td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
</div>

<div class="mt-4">{{ $logs->links() }}</div>
@endsection
