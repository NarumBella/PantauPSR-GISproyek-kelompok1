<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Services\AnalisisSpasial;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PetaController extends Controller
{
    /** Peta kebun: poligon kebun (sesuai hak akses) dan lapisan referensi dalam GeoJSON. */
    public function index(Request $request): Response
    {
        $kebun = Kebun::denganGeoJson()->terlihatOleh($request->user())
            ->with('koperasi:id,nama')->orderBy('kode')->get()
            ->map(fn (Kebun $k) => [
                'type' => 'Feature',
                'geometry' => json_decode($k->geojson),
                'properties' => [
                    'id' => $k->id,
                    'kode' => $k->kode,
                    'pemilik' => $k->pemilik,
                    'kecamatan' => $k->kecamatan,
                    'koperasi' => $k->koperasi->nama,
                    'luas_ha' => $k->luas_ha,
                    'tahap_klaim' => $k->tahap_klaim,
                    'status_citra' => $k->status_citra,
                    'hasil_verifikasi' => $k->hasil_verifikasi,
                    'di_kawasan_hutan' => $k->di_kawasan_hutan,
                    'di_buffer_sungai' => $k->di_buffer_sungai,
                    'lat' => (float) $k->lat,
                    'lng' => (float) $k->lng,
                ],
            ]);

        // batas kabupaten disederhanakan (toleransi sekitar 200 m) agar ringan dikirim ke peramban
        $lapisan = collect(DB::select("
            SELECT jenis, nama, sumber,
                   ST_AsGeoJSON(CASE WHEN jenis = 'kabupaten' THEN ST_SimplifyPreserveTopology(geom, 0.002) ELSE geom END, 5) AS geojson
            FROM lapisan_referensi
            UNION ALL
            SELECT 'buffer_sungai', nama || ' (buffer ".AnalisisSpasial::BUFFER_SUNGAI_M." m)', sumber,
                   ST_AsGeoJSON(ST_Buffer(geom::geography, ".AnalisisSpasial::BUFFER_SUNGAI_M.")::geometry, 6)
            FROM lapisan_referensi WHERE jenis = 'sungai'"))
            ->groupBy('jenis')
            ->map(fn ($baris) => [
                'type' => 'FeatureCollection',
                'features' => $baris->map(fn ($b) => [
                    'type' => 'Feature',
                    'geometry' => json_decode($b->geojson),
                    'properties' => ['nama' => $b->nama, 'sumber' => $b->sumber],
                ])->values(),
            ]);

        return Inertia::render('peta', [
            'kebun' => ['type' => 'FeatureCollection', 'features' => $kebun],
            'lapisan' => $lapisan,
            'pilih' => $request->integer('kebun') ?: null,
        ]);
    }

    /** Kueri radius: kebun dalam jarak tertentu dari titik yang diklik (ST_DWithin pada tipe geografi, satuan meter). */
    public function sekitar(Request $request): JsonResponse
    {
        $v = $request->validate([
            'lat' => 'required|numeric|between:-90,90',
            'lng' => 'required|numeric|between:-180,180',
            'radius_km' => 'required|numeric|min:0.1|max:50',
        ]);
        $titik = 'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography';
        $hasil = Kebun::query()->terlihatOleh($request->user())
            ->select('kebun.id', 'kebun.kode', 'kebun.pemilik', 'kebun.luas_ha', 'kebun.hasil_verifikasi')
            ->selectRaw("ROUND(ST_Distance(kebun.geom::geography, $titik)) AS jarak_m", [$v['lng'], $v['lat']])
            ->whereRaw("ST_DWithin(kebun.geom::geography, $titik, ?)", [$v['lng'], $v['lat'], $v['radius_km'] * 1000])
            ->orderBy('jarak_m')->get();

        return response()->json([
            'jumlah' => $hasil->count(),
            'total_luas_ha' => round($hasil->sum('luas_ha'), 2),
            'kebun' => $hasil,
        ]);
    }
}
