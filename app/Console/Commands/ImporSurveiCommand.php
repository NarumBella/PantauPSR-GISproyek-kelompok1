<?php

namespace App\Console\Commands;

use App\Services\ImporSurvei;
use Illuminate\Console\Command;

/**
 * Impor data survei langsung dari folder Drive yang tersinkron di laptop, tanpa batas jumlah foto per unggahan.
 * Contoh: php artisan survei:impor "G:\My Drive\...\Data Survei.csv" --foto="G:\My Drive\...\Foto Data"
 */
class ImporSurveiCommand extends Command
{
    protected $signature = 'survei:impor {csv : Berkas CSV hasil unduhan Google Sheet} {--foto= : Folder berisi foto (S01.jpg, S02.jpg, ...)}';

    protected $description = 'Impor titik survei lapangan (CSV + folder foto) ke basis data PostGIS';

    public function handle(ImporSurvei $impor): int
    {
        $csv = $this->argument('csv');
        if (! is_file($csv)) {
            $this->error("Berkas CSV tidak ditemukan: $csv");

            return self::FAILURE;
        }

        $foto = [];
        if ($folder = $this->option('foto')) {
            if (! is_dir($folder)) {
                $this->error("Folder foto tidak ditemukan: $folder");

                return self::FAILURE;
            }
            foreach (glob(rtrim($folder, '\\/').DIRECTORY_SEPARATOR.'*') as $f) {
                if (is_file($f) && preg_match('/\.(jpe?g|png|webp|heic)$/i', $f)) {
                    $foto[basename($f)] = $f;
                }
            }
            $this->info(count($foto).' foto ditemukan di folder.');
        }

        $l = $impor->dariCsv($csv, $foto);
        $this->info("Titik baru: {$l['baru']}, diperbarui: {$l['diperbarui']}, foto tersimpan: {$l['foto']}.");
        foreach (['galat' => 'error', 'peringatan' => 'warn'] as $jenis => $cara) {
            foreach ($l[$jenis] as $x) {
                $this->{$cara}(ucfirst($jenis)." baris {$x['baris']} ({$x['kode']}): {$x['pesan']}");
            }
        }

        return $l['galat'] && ! ($l['baru'] + $l['diperbarui']) ? self::FAILURE : self::SUCCESS;
    }
}
