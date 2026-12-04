<?php

namespace Database\Seeders;

use App\Models\Koperasi;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Lima koperasi contoh (fiktif, sengaja diberi nama "Koperasi Contoh" agar tidak tertukar dengan koperasi nyata)
 * dan akun uji. Semua akun uji memakai kata sandi "password" (lihat README.md).
 */
class KoperasiPenggunaSeeder extends Seeder
{
    public const KOPERASI = [
        ['nama' => 'Koperasi Contoh Tapung', 'kecamatan' => 'Tapung', 'ketua' => 'Ketua contoh'],
        ['nama' => 'Koperasi Contoh Bangkinang', 'kecamatan' => 'Bangkinang', 'ketua' => 'Ketua contoh'],
        ['nama' => 'Koperasi Contoh Kampar Timur', 'kecamatan' => 'Kampar Timur', 'ketua' => 'Ketua contoh'],
        ['nama' => 'Koperasi Contoh XIII Koto Kampar', 'kecamatan' => 'XIII Koto Kampar', 'ketua' => 'Ketua contoh'],
        ['nama' => 'Koperasi Contoh Gunung Sahilan', 'kecamatan' => 'Gunung Sahilan', 'ketua' => 'Ketua contoh'],
    ];

    public function run(): void
    {
        foreach (self::KOPERASI as $i => $k) {
            $kop = Koperasi::create($k + ['telepon' => '0812'.str_pad((string) (7100000 + $i * 1111), 8, '0', STR_PAD_LEFT)]);
            User::create([
                'name' => 'Pengurus '.$kop->nama,
                'email' => 'koperasi'.($i + 1).'@pantaupsr.test',
                'password' => 'password',
                'peran' => 'koperasi',
                'status' => 'aktif',
                'koperasi_id' => $kop->id,
                'email_verified_at' => now(),
            ]);
        }

        User::create(['name' => 'Admin BPDP', 'email' => 'admin@pantaupsr.test', 'password' => 'password',
            'peran' => 'admin', 'status' => 'aktif', 'email_verified_at' => now()]);
        User::create(['name' => 'Rahmat Hidayat (Petugas Disbun)', 'email' => 'petugas@pantaupsr.test', 'password' => 'password',
            'peran' => 'petugas', 'status' => 'aktif', 'email_verified_at' => now()]);
        // pendaftar baru untuk mencoba alur persetujuan admin
        User::create(['name' => 'Sutrisno', 'email' => 'daftar.baru@pantaupsr.test', 'password' => 'password', 'telepon' => '081371234567',
            'peran' => 'koperasi', 'status' => 'menunggu', 'koperasi_id' => Koperasi::where('nama', 'Koperasi Contoh Kampar Timur')->value('id')]);
    }
}
