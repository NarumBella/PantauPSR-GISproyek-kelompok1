<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class KebunController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('kebun/index', [
            'kebun' => Kebun::terlihatOleh($request->user())->with('koperasi:id,nama')->orderBy('kode')->get(),
        ]);
    }

    /** Detail kebun untuk panel peta: atribut, deret waktu NDVI/VH, dan riwayat laporan. */
    public function show(Request $request, Kebun $kebun): JsonResponse
    {
        abort_if($request->user()->punyaPeran('koperasi') && $kebun->koperasi_id !== $request->user()->koperasi_id, 403);

        return response()->json([
            'kebun' => $kebun->load('koperasi:id,nama'),
            'deret' => $kebun->deretWaktu()->get(['bulan', 'ndvi', 'vh_db']),
            'laporan' => $kebun->laporan()->with('pengaju:id,name', 'verifikator:id,name')->get(),
        ]);
    }
}
