<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Data dummy Pantau PSR untuk tahap progres.
     * Akun uji dan kata sandinya tercatat di README.md.
     */
    public function run(): void
    {
        $this->call([
            LapisanReferensiSeeder::class,
            KoperasiPenggunaSeeder::class,
            KebunSeeder::class,
        ]);
    }
}
