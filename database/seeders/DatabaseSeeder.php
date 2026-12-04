<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Data Pantau PSR: kebun, deret waktu citra, titik survei, dan sungai adalah data asli;
     * koperasi, akun uji, dan kawasan hutan masih contoh. Akun uji dan kata sandinya tercatat di README.md.
     */
    public function run(): void
    {
        $this->call([
            LapisanReferensiSeeder::class,
            KoperasiPenggunaSeeder::class,
            KebunSeeder::class,
            SurveiSeeder::class,
        ]);
    }
}
