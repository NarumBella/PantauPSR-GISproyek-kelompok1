<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Lapisan referensi: batas kabupaten/kota Riau (geoBoundaries ADM2, sumber BPS, CC BY 3.0 IGO),
 * kawasan hutan dan sungai contoh (fiktif, untuk menguji overlay dan buffer).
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

        // titik [lat, lng] seperti di prototipe; WKT memakai urutan lng lat
        $hutan = [[0.120, 101.0605], [0.180, 101.0605], [0.190, 101.100], [0.115, 101.105]];
        $sungai = [[0.36542, 101.29735], [0.3635, 101.30065], [0.36075, 101.30339], [0.35745, 101.30504], [0.35471, 101.30724],
            [0.35251, 101.31053], [0.35141, 101.31383], [0.35141, 101.31712], [0.3524, 101.32097]];
        $wkt = fn (array $titik) => implode(', ', array_map(fn ($p) => "$p[1] $p[0]", $titik));

        DB::insert("INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
            VALUES ('hutan', 'Hutan Produksi Terbatas (contoh)', 'Data contoh, bukan peta KLHK', ST_GeomFromText(?, 4326))",
            ['POLYGON(('.$wkt([...$hutan, $hutan[0]]).'))']);
        DB::insert("INSERT INTO lapisan_referensi (jenis, nama, sumber, geom)
            VALUES ('sungai', 'Anak Sungai Kampar (contoh)', 'Data contoh', ST_GeomFromText(?, 4326))",
            ['LINESTRING('.$wkt($sungai).')']);
    }
}
