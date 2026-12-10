<?php

namespace App\Http\Controllers;

use App\Services\DeteksiStatus;
use App\Services\EvaluasiTarget;
use Inertia\Inertia;
use Inertia\Response;

/** Halaman evaluasi kinerja sistem terhadap target proposal (admin dan petugas). */
class EvaluasiController extends Controller
{
    public function index(EvaluasiTarget $evaluasi): Response
    {
        return Inertia::render('evaluasi', [
            'hasil' => $evaluasi->semua(),
            'ambang' => [
                'ndvi' => DeteksiStatus::AMBANG_NDVI,
                'vh' => DeteksiStatus::AMBANG_VH_DB,
                'konfirmasi_vh' => DeteksiStatus::KONFIRMASI_VH_DB,
                'bulan_konfirmasi' => DeteksiStatus::BULAN_KONFIRMASI,
                'ndvi_pulih' => DeteksiStatus::NDVI_PULIH,
            ],
            'label_dari_kondisi' => EvaluasiTarget::LABEL_DARI_KONDISI,
        ]);
    }
}
