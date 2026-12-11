<?php

namespace Database\Seeders;

use App\Services\AnalisisSpasial;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Lapisan referensi: batas kabupaten/kota Riau (geoBoundaries ADM2, sumber BPS, CC BY 3.0 IGO),
 * sungai asli dari OpenStreetMap (ODbL, dipotong ke batas Kampar; lihat scripts/sungai_osm.py),
 * dan kawasan hutan contoh (fiktif, karena peta kawasan hutan KLHK belum tersedia terbuka).
 */
class LapisanReferensiSeeder extends Seeder
{
    public function run(): void
    {
        $geo = json_decode(file_get_contents(database_path('data/riau_kabupaten.geojson')), true);
        foreach ($geo['features'] as $f) {
            DB::insert(
                "INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
                 VALUES ('kabupaten', ?, 'geoBoundaries IDN ADM2 (BPS)', ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(?), 4326)))",
                [$f['properties']['nama'], json_encode($f['geometry'])]
            );
        }
        $this->batasKamparOsm();

        // titik [lat, lng] seperti di prototipe; WKT memakai urutan lng lat
        $hutan = [[0.120, 101.0605], [0.180, 101.0605], [0.190, 101.100], [0.115, 101.105]];
        $wkt = fn (array $titik) => implode(', ', array_map(fn ($p) => "$p[1] $p[0]", $titik));

        DB::insert("INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
            VALUES ('hutan', 'Hutan Produksi Terbatas (contoh)', 'Data contoh, bukan peta KLHK', ST_GeomFromText(?, 4326))",
            ['POLYGON(('.$wkt([...$hutan, $hutan[0]]).'))']);

        $this->sungai();
        $this->kecamatan();
    }

    /**
     * Titik nama kecamatan se-Riau dari OpenStreetMap (scripts/kecamatan_osm.py) untuk label daerah di peta.
     * Hanya titik di dalam atau paling jauh 500 m dari batas kabupaten/kota Riau yang dipakai (titik tengah XIII Koto Kampar
     * jatuh di genangan waduk yang dikeluarkan dari poligon Kampar). Aman dijalankan ulang.
     */
    public function kecamatan(): void
    {
        $berkas = database_path('data/kecamatan_riau_osm.geojson');
        if (! file_exists($berkas)) {
            return;
        }
        DB::delete("DELETE FROM lapisan_referensi WHERE jenis = 'kecamatan'");
        foreach (json_decode(file_get_contents($berkas), true)['features'] as $f) {
            DB::insert(
                "INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
                 SELECT 'kecamatan', ?, 'OpenStreetMap (ODbL)', p.geom
                 FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON(?), 4326) AS geom) p
                 WHERE EXISTS (SELECT 1 FROM lapisan_referensi k WHERE k.jenis = 'kabupaten' AND ST_DWithin(k.geom::geography, p.geom::geography, 500))",
                [$f['properties']['nama'], json_encode($f['geometry'])]
            );
        }
    }

    /**
     * Ganti batas Kampar versi ringkas geoBoundaries (590 titik) dengan batas administrasi OpenStreetMap yang lebih detail
     * (scripts/batas_kampar_osm.py). Kabupaten lain tetap dari geoBoundaries.
     */
    public function batasKamparOsm(): void
    {
        $berkas = database_path('data/kampar_osm.geojson');
        if (! file_exists($berkas)) {
            return;
        }
        $f = json_decode(file_get_contents($berkas), true)['features'][0];
        DB::update(
            "UPDATE lapisan_referensi SET geom = ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(?), 4326))), sumber = ?
             WHERE jenis = 'kabupaten' AND nama = 'Kampar'",
            [json_encode($f['geometry']), $f['properties']['sumber']]
        );
    }

    /** Sungai OpenStreetMap dipotong ke batas Kampar, ditambah buffer untuk tampilan peta. Aman dijalankan ulang. */
    public function sungai(): void
    {
        DB::delete("DELETE FROM lapisan_referensi WHERE jenis IN ('sungai', 'buffer_sungai')");

        // sungai asli OpenStreetMap, dipotong ke batas Kabupaten Kampar
        $sungai = json_decode(file_get_contents(database_path('data/sungai_kampar.geojson')), true);
        foreach ($sungai['features'] as $f) {
            DB::insert(
                "INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
                 SELECT 'sungai', ?, 'OpenStreetMap (ODbL)', ST_CollectionExtract(ST_Intersection(s.geom, k.geom), 2)
                 FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON(?), 4326) AS geom) s
                 JOIN lapisan_referensi k ON k.jenis = 'kabupaten' AND k.nama = 'Kampar'
                 WHERE ST_Intersects(s.geom, k.geom)",
                [$f['properties']['nama'], json_encode($f['geometry'])]
            );
        }

        // buffer sungai untuk tampilan peta, dihitung sekali (analisis memakai ST_DWithin pada geometri sungai asli)
        DB::insert("INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
            SELECT 'buffer_sungai', 'Buffer ".AnalisisSpasial::BUFFER_SUNGAI_M." m sungai', 'OpenStreetMap (ODbL)',
                   ST_SimplifyPreserveTopology(ST_Union(ST_Buffer(geom::geography, ".AnalisisSpasial::BUFFER_SUNGAI_M.")::geometry), 0.0001)
            FROM lapisan_referensi WHERE jenis = 'sungai'");
    }
}
