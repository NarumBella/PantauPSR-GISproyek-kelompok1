<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Models\TitikSurvei;
use Illuminate\Support\Facades\Storage;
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
                    'kondisi_survei' => $k->kondisi_survei,
                    'status_citra' => $k->status_citra,
                    'hasil_verifikasi' => $k->hasil_verifikasi,
                    'di_kawasan_hutan' => $k->di_kawasan_hutan,
                    'di_buffer_sungai' => $k->di_buffer_sungai,
                    'lat' => (float) $k->lat,
                    'lng' => (float) $k->lng,
                ],
            ]);

        // geometri dikirim ringan ke peramban: Kampar utuh (wilayah kerja), kabupaten lain sekitar 50 m, sungai sekitar 30 m
        // (analisis luas, overlay, dan buffer di AnalisisSpasial tetap memakai geometri asli)
        $lapisan = collect(DB::select("
            SELECT jenis, nama, sumber,
                   ST_AsGeoJSON(CASE WHEN jenis = 'kabupaten' AND nama = 'Kampar' THEN geom
                                     WHEN jenis = 'kabupaten' THEN ST_SimplifyPreserveTopology(geom, 0.0005)
                                     WHEN jenis = 'sungai' THEN ST_SimplifyPreserveTopology(geom, 0.0003) ELSE geom END, 5) AS geojson,
                   -- titik label nama wilayah: titik tengah bila jatuh di dalam poligon, selain itu titik di permukaan poligon
                   CASE WHEN jenis = 'kabupaten' THEN ST_AsGeoJSON(CASE WHEN ST_Contains(geom, ST_Centroid(geom))
                        THEN ST_Centroid(geom) ELSE ST_PointOnSurface(geom) END, 5) END AS label
            FROM lapisan_referensi"))
            ->groupBy('jenis')
            ->map(fn ($baris) => [
                'type' => 'FeatureCollection',
                'features' => $baris->map(fn ($b) => [
                    'type' => 'Feature',
                    'geometry' => json_decode($b->geojson),
                    'properties' => ['nama' => $b->nama, 'sumber' => $b->sumber, 'label' => $b->label ? json_decode($b->label)->coordinates : null],
                ])->values(),
            ]);

        // titik survei lapangan (data riil) hanya untuk admin dan petugas
        $survei = $request->user()->punyaPeran('admin', 'petugas')
            ? TitikSurvei::denganKoordinat()->orderBy('kode')->get()->map(fn (TitikSurvei $t) => [
                'type' => 'Feature',
                'geometry' => ['type' => 'Point', 'coordinates' => [(float) $t->lng, (float) $t->lat]],
                'properties' => [
                    'id' => $t->id,
                    'kode' => $t->kode,
                    'kondisi' => $t->kondisi_tanaman,
                    'lokasi' => collect([$t->desa_kelurahan, $t->kecamatan, $t->kabupaten_kota])->filter()->implode(', '),
                    'jalan' => $t->nama_jalan_akses,
                    'tanggal' => $t->tanggal_survei?->toDateString(),
                    'surveyor' => $t->surveyor,
                    'foto_url' => $t->foto_path ? Storage::url($t->foto_path) : null,
                    'lat' => (float) $t->lat,
                    'lng' => (float) $t->lng,
                ],
            ])
            : collect();

        return Inertia::render('peta', [
            'kebun' => ['type' => 'FeatureCollection', 'features' => $kebun],
            'lapisan' => $lapisan,
            'survei' => ['type' => 'FeatureCollection', 'features' => $survei],
            'pilih' => $request->integer('kebun') ?: null,
            'pilihan' => KebunController::pilihan(),
            'pilihSurvei' => $request->integer('survei') ?: null,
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
