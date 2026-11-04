<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Analisis spasial yang dikerjakan langsung oleh PostGIS:
 * luas poligon (geografi, hektare), irisan dengan kawasan hutan, serta jarak dan buffer 100 m ke sungai.
 */
class AnalisisSpasial
{
    public const BUFFER_SUNGAI_M = 100;

    /** Perbarui luas dan hasil overlay untuk satu kebun, atau semua kebun bila $kebunId null. */
    public function perbarui(?int $kebunId = null): void
    {
        $filter = $kebunId ? 'WHERE k.id = ?' : '';
        DB::update("
            UPDATE kebun k SET
                luas_ha = ROUND((ST_Area(k.geom::geography) / 10000)::numeric, 2),
                di_kawasan_hutan = EXISTS (
                    SELECT 1 FROM lapisan_referensi h WHERE h.jenis = 'hutan' AND ST_Intersects(h.geom, k.geom)),
                jarak_sungai_m = (
                    SELECT ROUND(MIN(ST_Distance(s.geom::geography, k.geom::geography)))
                    FROM lapisan_referensi s WHERE s.jenis = 'sungai'),
                di_buffer_sungai = EXISTS (
                    SELECT 1 FROM lapisan_referensi s WHERE s.jenis = 'sungai'
                    AND ST_DWithin(s.geom::geography, k.geom::geography, ".self::BUFFER_SUNGAI_M."))
            $filter", $kebunId ? [$kebunId] : []);
    }

    /** Validasi poligon baru: harus valid, di dalam Kabupaten Kampar, dan tidak tumpang tindih dengan kebun lain. */
    public function validasiPoligon(string $geojson, ?int $abaikanKebunId = null): array
    {
        $g = 'ST_SetSRID(ST_GeomFromGeoJSON(:g), 4326)';
        $r = DB::selectOne("
            WITH p AS (SELECT $g AS geom)
            SELECT ST_IsValid(p.geom) AS valid,
                   ROUND((ST_Area(p.geom::geography) / 10000)::numeric, 2) AS luas_ha,
                   EXISTS (SELECT 1 FROM lapisan_referensi w
                           WHERE w.jenis = 'kabupaten' AND w.nama = 'Kampar' AND ST_Within(p.geom, w.geom)) AS di_kampar,
                   (SELECT string_agg(k.kode, ', ') FROM kebun k
                    WHERE ST_Intersects(k.geom, p.geom) AND NOT ST_Touches(k.geom, p.geom)
                    AND k.id <> COALESCE(:abaikan, 0)) AS tumpang_tindih
            FROM p", ['g' => $geojson, 'abaikan' => $abaikanKebunId]);

        return (array) $r;
    }
}
