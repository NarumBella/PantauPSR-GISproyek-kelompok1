<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Models\LaporanKemajuan;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $kebun = Kebun::terlihatOleh($user)->with('koperasi:id,nama')->get();
        $laporan = LaporanKemajuan::query()
            ->when($user->punyaPeran('koperasi'), fn ($q) => $q->whereHas('kebun', fn ($k) => $k->where('koperasi_id', $user->koperasi_id)));

        return Inertia::render('dashboard', [
            'ringkasan' => [
                'jumlah_kebun' => $kebun->count(),
                'total_luas_ha' => round($kebun->sum('luas_ha'), 2),
                'laporan_menunggu' => (clone $laporan)->where('status', 'diajukan')->count(),
                'perlu_perhatian' => $kebun->whereIn('hasil_verifikasi', ['bad', 'cek'])->count(),
                'belum_dilaporkan' => $kebun->whereNull('tahap_klaim')->count(),
            ],
            'per_hasil' => $kebun->whereNotNull('hasil_verifikasi')->countBy('hasil_verifikasi'),
            'per_status' => $kebun->countBy('status_citra'),
            'per_koperasi' => $kebun->groupBy('koperasi.nama')->map(fn ($g, $nama) => [
                'koperasi' => $nama,
                'jumlah' => $g->count(),
                'luas_ha' => round($g->sum('luas_ha'), 2),
                'ok' => $g->where('hasil_verifikasi', 'ok')->count(),
                'cek' => $g->where('hasil_verifikasi', 'cek')->count(),
                'bad' => $g->where('hasil_verifikasi', 'bad')->count(),
            ])->values(),
            'perhatian' => $kebun->whereIn('hasil_verifikasi', ['bad', 'cek'])->sortBy('kode')
                ->map->only('id', 'kode', 'pemilik', 'kecamatan', 'tahap_klaim', 'hasil_verifikasi', 'alasan_verifikasi')->values(),
            'laporan_terbaru' => (clone $laporan)->with('kebun:id,kode,pemilik', 'pengaju:id,name')->latest()->limit(6)->get(),
        ]);
    }
}
