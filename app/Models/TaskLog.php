<?php

namespace App\Models;

use App\Support\Tools;
use Illuminate\Database\Eloquent\Model;

class TaskLog extends Model
{
    protected $fillable = [
        'tool', 'file_name', 'file_count', 'size_before', 'size_after',
        'status', 'message', 'duration_ms', 'by_owner',
    ];

    protected $casts = [
        'size_before' => 'integer',
        'by_owner' => 'boolean',
        'size_after' => 'integer',
        'file_count' => 'integer',
        'duration_ms' => 'integer',
    ];

    public function toolName(): string
    {
        return Tools::find($this->tool)['name'] ?? $this->tool;
    }

    public function savingPercent(): ?float
    {
        if (! $this->size_before || $this->size_after === null) {
            return null;
        }

        return round((1 - $this->size_after / $this->size_before) * 100, 1);
    }

    public static function humanSize(?int $bytes): string
    {
        if ($bytes === null) {
            return '–';
        }
        $units = ['B', 'KB', 'MB', 'GB'];
        $i = 0;
        $size = (float) $bytes;
        while ($size >= 1024 && $i < count($units) - 1) {
            $size /= 1024;
            $i++;
        }

        return ($i === 0 ? $size : number_format($size, 1, ',', '.')).' '.$units[$i];
    }
}
