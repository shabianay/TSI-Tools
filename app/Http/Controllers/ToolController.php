<?php

namespace App\Http\Controllers;

use App\Models\TaskLog;
use App\Support\Guide;
use App\Support\ToolContent;
use App\Support\Tools;

class ToolController extends Controller
{
    public function home()
    {
        return view('home', [
            'groups' => Tools::grouped(),
            'groupNames' => Tools::GROUPS,
            'recent' => auth()->check() ? TaskLog::latest()->limit(5)->get() : collect(),
        ]);
    }

    public function show(string $slug)
    {
        $tool = Tools::find($slug);
        abort_if(! $tool, 404);

        $guide = Guide::all()[$slug] ?? null;
        $related = collect(Tools::grouped()[$tool['group']] ?? [])->where('slug', '!=', $slug)->values();

        $content = ToolContent::for($slug);

        return view('tools.show', [
            'tool' => $tool,
            'content' => $content,
            'next' => collect($content['next'] ?? [])->map(fn ($s) => Tools::find($s))->filter()->values(),
            'groupName' => Tools::GROUPS[$tool['group']] ?? '',
            'steps' => collect($guide['steps'] ?? [])->pluck('title'),
            'related' => $related,
        ]);
    }
}
