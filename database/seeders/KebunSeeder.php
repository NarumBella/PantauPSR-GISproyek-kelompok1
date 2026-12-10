<?php

namespace Database\Seeders;

use App\Models\Kebun;
use App\Models\Koperasi;
use App\Services\AnalisisSpasial;
use App\Services\DeteksiStatus;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * 30 kebun sawit rakyat asli di Kabupaten Kampar dari survei berbasis citra Kelompok 1
 * (database/data/kebun_survei.json): lokasi dan tahun tanam dari peta sawit Descals dkk. (2024),
 * poligon = batas blok kebun yang ditelusuri dari Esri World Imagery (database/data/poligon_kebun.geojson;
 * bila berkas tidak ada, dipakai blok analisis 150 x 150 m), kondisi dari verifikasi visual citra yang sama.
 * Deret waktu bulanan Jan 2021 sampai Nov 2026 adalah citra asli (database/data/deret_waktu_asli.json,
 * dibuat scripts/deret_waktu_asli.py): median NDVI Sentinel-2 L2A dan VH Sentinel-1 RTC.
 *
 * Data peserta PSR (nama pemilik, klaim tahap) belum tersedia, jadi pemilik ditulis "Belum diketahui"
 * dan klaim dikosongkan. Kebun dibagi ke koperasi contoh terdekat agar alur pelaporan koperasi bisa dicoba.
 */
class KebunSeeder extends Seeder
{
    /** Pusat perkiraan wilayah kerja koperasi contoh, urutan sama dengan KoperasiPenggunaSeeder::KOPERASI. */
    private const PUSAT_KOPERASI = [[0.56, 101.18], [0.34, 101.02], [0.37, 101.24], [0.30, 100.82], [0.12, 101.12]];

    private const SUMBER = 'Survei citra Kelompok 1: peta sawit Descals dkk. (2024), Esri World Imagery, Sentinel-1/2';

    public function run(): void
    {
        $kebun = json_decode(file_get_contents(database_path('data/kebun_survei.json')), true);
        $deret = json_decode(file_get_contents(database_path('data/deret_waktu_asli.json')), true)['bulanan'];
        $koperasi = Koperasi::orderBy('id')->pluck('id')->all();
        $poligon = $this->poligonDigitasi();

        foreach ($kebun as $k) {
            [$minx, $miny, $maxx, $maxy] = $k['kotak'];
            $geom = isset($poligon[$k['kode']])
                ? DB::raw('ST_SetSRID(ST_GeomFromGeoJSON('.DB::getPdo()->quote(json_encode($poligon[$k['kode']])).'), 4326)')
                : DB::raw(sprintf('ST_MakeEnvelope(%.8F, %.8F, %.8F, %.8F, 4326)', $minx, $miny, $maxx, $maxy));
            $id = DB::table('kebun')->insertGetId([
                'kode' => $k['kode'],
                'koperasi_id' => $koperasi[$this->koperasiTerdekat($k['lat'], $k['lng'])],
                'pemilik' => 'Belum diketahui',
                'kecamatan' => $k['kecamatan'],
                'desa' => $k['desa'] ?? null,
                'tahun_tanam' => $k['tahun_tanam'],
                'kondisi_survei' => $k['kondisi'],
                'sumber_data' => self::SUMBER,
                'ada_foto' => false,
                'geom' => $geom,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            DB::table('deret_waktu')->insert(array_map(fn ($r) => [
                'kebun_id' => $id,
                'bulan' => $r['bulan'].'-01',
                'ndvi' => $r['ndvi'],
                'vh_db' => $r['vh_db'],
            ], $deret[$k['kode']]));
        }

        app(AnalisisSpasial::class)->perbarui();
        $deteksi = app(DeteksiStatus::class);
        Kebun::all()->each(fn (Kebun $kebun) => $deteksi->perbarui($kebun));
    }

    /** @return array<string, array> geometri poligon per kode kebun */
    private function poligonDigitasi(): array
    {
        $berkas = database_path('data/poligon_kebun.geojson');
        if (! file_exists($berkas)) {
            return [];
        }

        return collect(json_decode(file_get_contents($berkas), true)['features'])
            ->mapWithKeys(fn ($f) => [$f['properties']['kode'] => $f['geometry']])->all();
    }

    private function koperasiTerdekat(float $lat, float $lng): int
    {
        $jarak = array_map(fn ($p) => ($p[0] - $lat) ** 2 + ($p[1] - $lng) ** 2, self::PUSAT_KOPERASI);

        return array_search(min($jarak), $jarak, true);
    }
}
