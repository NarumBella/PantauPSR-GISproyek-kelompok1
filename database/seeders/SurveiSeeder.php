<?php

namespace Database\Seeders;

use App\Services\ImporSurvei;
use Illuminate\Database\Seeder;

/**
 * Titik survei Kelompok 1 (data asli): spreadsheet survei yang diekspor ke CSV dan 30 foto citra,
 * diimpor lewat layanan yang sama dengan menu Data Survei.
 */
class SurveiSeeder extends Seeder
{
    public function run(): void
    {
        $foto = [];
        foreach (glob(database_path('data/foto_survei/*.jpg')) as $path) {
            $foto[basename($path)] = $path;
        }
        $hasil = app(ImporSurvei::class)->dariCsv(database_path('data/survei_kelompok.csv'), $foto);
        $this->command?->info("Titik survei: {$hasil['baru']} baru, {$hasil['foto']} foto, ".count($hasil['galat']).' galat.');
    }
}
