<?php

namespace App\Http\Controllers;

use App\Models\TaskLog;
use App\Support\Tools;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class TaskLogController extends Controller
{
    public function index(Request $request)
    {
        // Selalu string: ?tool[]=x tidak boleh membuat error 500
        $q = fn (string $key) => is_string($v = $request->query($key)) && $v !== '' ? $v : null;
        $status = $q('status');
        $tool = $q('tool');
        $who = $q('who');

        $logs = TaskLog::query()
            ->when(in_array($status, ['success', 'failed', 'original'], true), fn ($q) => $q->where('status', $status))
            ->when($tool && Tools::find($tool), fn ($q) => $q->where('tool', $tool))
            ->when(in_array($who, ['owner', 'guest'], true), fn ($q) => $q->where('by_owner', $who === 'owner'))
            ->latest()
            ->paginate(25)
            ->withQueryString();

        return view('history', [
            'logs' => $logs,
            'tools' => Tools::all(),
            'status' => $status,
            'tool' => $tool,
            'who' => $who,
            'stats' => [
                'total' => TaskLog::count(),
                'success' => TaskLog::whereIn('status', ['success', 'original'])->count(),
                'failed' => TaskLog::where('status', 'failed')->count(),
            ],
        ]);
    }

    /**
     * Hanya metadata tugas yang dikirim ke server. Isi file tidak pernah dikirim.
     */
    public function store(Request $request)
    {
        if (! $request->user() && ! config('app.guest_task_log')) {
            return response()->noContent();
        }

        $data = $request->validate([
            'tool' => ['required', 'string', Rule::in(array_keys(Tools::all()))],
            'file_name' => ['required', 'string', 'max:255'],
            'file_count' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'size_before' => ['nullable', 'integer', 'min:0'],
            'size_after' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', Rule::in(['success', 'failed', 'original'])],
            'message' => ['nullable', 'string', 'max:1000'],
            'duration_ms' => ['nullable', 'integer', 'min:0'],
        ]);

        $data['by_owner'] = $request->user() !== null;
        if (! $data['by_owner']) {
            // Nama file pengunjung tidak disimpan; cukup jenis filenya.
            $ext = strtolower(pathinfo($data['file_name'], PATHINFO_EXTENSION));
            $data['file_name'] = 'File pengunjung'.(preg_match('/^[a-z0-9]{1,5}$/', $ext) ? ' (.'.$ext.')' : '');
            $data['message'] = isset($data['message']) ? Str::limit($data['message'], 300) : null;
        }

        $log = TaskLog::create($data);

        // Sesekali pangkas catatan pengunjung: maks. 90 hari dan 5.000 baris terbaru
        if (! $data['by_owner'] && random_int(1, 50) === 1) {
            TaskLog::where('by_owner', false)->where('created_at', '<', now()->subDays(90))->delete();
            $cutoff = TaskLog::where('by_owner', false)->latest('id')->skip(5000)->value('id');
            if ($cutoff) {
                TaskLog::where('by_owner', false)->where('id', '<=', $cutoff)->delete();
            }
        }

        return response()->json(['id' => $log->id], 201);
    }

    public function destroy(TaskLog $taskLog)
    {
        $taskLog->delete();

        return back()->with('status', 'Satu riwayat dihapus.');
    }

    public function clear()
    {
        TaskLog::query()->delete();

        return back()->with('status', 'Semua riwayat dihapus.');
    }
}
