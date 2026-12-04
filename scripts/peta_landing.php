<?php

/**
 * Perbarui titik kebun di ilustrasi landing page (resources/js/data/peta-kampar.ts) dari database:
 * titik pusat poligon kebun dan status citranya. Jalankan setelah `php artisan migrate:fresh --seed`:
 *     php scripts/peta_landing.php
 * Proyeksi sama dengan batas Kampar di file itu: ekuirektangular, 400 px per derajat.
 */

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;

const BUJUR_0 = 100.40525;   // bujur di x = 0
const LINTANG_0 = 1.06;      // lintang di y = 0
const SKALA = 400;

$kebun = DB::select('SELECT kode, status_citra, ST_X(ST_Centroid(geom)) AS lng, ST_Y(ST_Centroid(geom)) AS lat FROM kebun ORDER BY kode');
$titik = array_map(fn ($k) => [
    'kode' => $k->kode,
    'x' => round(($k->lng - BUJUR_0) * SKALA, 1),
    'y' => round((LINTANG_0 - $k->lat) * SKALA, 1),
    'status' => $k->status_citra ?? 'kurang',
], $kebun);

$berkas = __DIR__.'/../resources/js/data/peta-kampar.ts';
$isi = file_get_contents($berkas);
$isi = preg_replace(
    '/^export const KEBUN: .*$/m',
    "export const KEBUN: { kode: string; x: number; y: number; status: 'tua' | 'tumbang' | 'tumbuh' | 'kurang' }[] = "
        .json_encode($titik, JSON_UNESCAPED_UNICODE).';',
    $isi, 1, $n
);
$isi = preg_replace('/^\/\/ kawasan hutan contoh, dan titik pusat 30 kebun dummy\..*$/m',
    '// kawasan hutan contoh, dan titik pusat kebun asli hasil survei citra beserta status citranya (scripts/peta_landing.php).'
        .' Proyeksi ekuirektangular, 400 px per derajat.', $isi);
if ($n !== 1) {
    fwrite(STDERR, "Baris KEBUN tidak ditemukan di $berkas\n");
    exit(1);
}
file_put_contents($berkas, $isi);
echo count($titik)." titik kebun ditulis ke resources/js/data/peta-kampar.ts\n";
