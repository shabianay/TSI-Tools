<?php

namespace App\Http\Controllers;

use App\Support\Guide;
use App\Support\ToolContent;
use App\Support\Tools;

class GuideController extends Controller
{
    public function index()
    {
        return view('guide.index', [
            'groups' => Tools::grouped(),
            'groupNames' => Tools::GROUPS,
            'images' => [
                'beranda' => Guide::image('umum-beranda'),
                'alat' => Guide::image('kompres-pdf-2'), // daftar file dengan pratinjau + pengaturan
            ],
        ]);
    }

    public function show(string $slug)
    {
        $tool = Tools::find($slug);
        $guide = Guide::for($slug);
        abort_if(! $tool || ! $guide, 404);

        // Urutan baca mengikuti urutan alat di beranda
        $order = collect(Tools::GROUPS)->keys()
            ->flatMap(fn ($g) => collect(Tools::grouped()[$g] ?? [])->pluck('slug'))
            ->values();
        $i = $order->search($slug);

        return view('guide.show', [
            'tool' => $tool,
            'guide' => $guide,
            'heading' => ToolContent::for($slug)['guide'] ?? 'Cara memakai '.$tool['name'],
            'groupName' => Tools::GROUPS[$tool['group']] ?? '',
            'groups' => Tools::grouped(),
            'groupNames' => Tools::GROUPS,
            'prev' => $i > 0 ? Tools::find($order[$i - 1]) : null,
            'next' => $i < $order->count() - 1 ? Tools::find($order[$i + 1]) : null,
        ]);
    }
}
