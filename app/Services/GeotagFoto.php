<?php

namespace App\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Membaca lokasi GPS dan waktu pengambilan dari EXIF foto lapangan, lalu mengecek dengan PostGIS
 * apakah titik foto berada di poligon kebun yang dilaporkan.
 */
class GeotagFoto
{
    /** Toleransi jarak (m) karena ketelitian GPS ponsel umumnya 5 sampai 20 m. */
    public const TOLERANSI_M = 30;

    /** @return array{lat: float, lng: float, waktu: ?Carbon}|null */
    public function baca(string $path): ?array
    {
        $exif = @exif_read_data($path, 'GPS', true);
        $gps = $exif['GPS'] ?? null;
        if (! $gps || empty($gps['GPSLatitude']) || empty($gps['GPSLongitude'])) {
            return null;
        }
        $lat = $this->derajat($gps['GPSLatitude'], $gps['GPSLatitudeRef'] ?? 'N');
        $lng = $this->derajat($gps['GPSLongitude'], $gps['GPSLongitudeRef'] ?? 'E');
        if ($lat === null || $lng === null || ($lat == 0 && $lng == 0)) {
            return null;
        }
        $waktu = $exif['EXIF']['DateTimeOriginal'] ?? $exif['IFD0']['DateTime'] ?? null;

        return [
            'lat' => $lat,
            'lng' => $lng,
            'waktu' => $waktu ? rescue(fn () => Carbon::createFromFormat('Y:m:d H:i:s', $waktu), null, false) : null,
        ];
    }

    /**
     * Cek foto terhadap kebun. Mengembalikan kolom yang disimpan di laporan dan kalimat ringkas untuk petugas.
     *
     * @return array{kolom: array<string, mixed>, di_kebun: bool, catatan: string}
     */
    public function periksa(string $path, int $kebunId): array
    {
        return $this->periksaTitik($this->baca($path), $kebunId);
    }

    /**
     * Cek satu titik lokasi foto terhadap kebun (dipakai juga oleh skenario demo).
     *
     * @param  array{lat: float, lng: float, waktu: mixed}|null  $titik
     * @return array{kolom: array<string, mixed>, di_kebun: bool, catatan: string}
     */
    public function periksaTitik(?array $titik, int $kebunId): array
    {
        if (! $titik) {
            return [
                'kolom' => ['foto_geotag' => 'tanpa_gps'],
                'di_kebun' => false,
                'catatan' => 'Foto tidak memiliki data lokasi GPS, sehingga belum bisa dipastikan diambil di kebun ini.',
            ];
        }

        $jarak = (int) round(DB::selectOne(
            'SELECT ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) AS m FROM kebun WHERE id = ?',
            [$titik['lng'], $titik['lat'], $kebunId]
        )->m);
        $diKebun = $jarak <= self::TOLERANSI_M;

        return [
            'kolom' => [
                'foto_lat' => $titik['lat'],
                'foto_lng' => $titik['lng'],
                'foto_diambil_at' => $titik['waktu'],
                'foto_jarak_m' => $jarak,
                'foto_geotag' => $diKebun ? 'di_kebun' : 'di_luar',
            ],
            'di_kebun' => $diKebun,
            'catatan' => $diKebun
                ? 'Lokasi GPS foto berada di kebun ini'.($jarak > 0 ? " (selisih $jarak m, dalam batas ketelitian GPS)" : '').'.'
                : 'Lokasi GPS foto berjarak '.($jarak >= 1000 ? number_format($jarak / 1000, 1, ',', '.').' km' : "$jarak m").' dari kebun ini.',
        ];
    }

    /** Ubah nilai EXIF ["0/1","28/1","1234/100"] menjadi derajat desimal. */
    private function derajat(array $nilai, string $arah): ?float
    {
        $angka = array_map(function ($v) {
            if (is_numeric($v)) {
                return (float) $v;
            }
            [$a, $b] = array_pad(explode('/', (string) $v), 2, 1);

            return (float) $b ? (float) $a / (float) $b : null;
        }, array_slice($nilai, 0, 3));
        if (in_array(null, $angka, true) || count($angka) < 3) {
            return null;
        }
        $d = $angka[0] + $angka[1] / 60 + $angka[2] / 3600;

        return in_array(strtoupper($arah), ['S', 'W'], true) ? -$d : $d;
    }
}
