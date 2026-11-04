<?php

namespace Database\Seeders;

use App\Models\Koperasi;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Lima koperasi contoh dan akun uji. Semua akun uji memakai kata sandi "password" (lihat README.md). */
class KoperasiPenggunaSeeder extends Seeder
{
    public const KOPERASI = [
        ['nama' => 'KUD Tani Makmur', 'kecamatan' => 'Tapung', 'ketua' => 'H. Syamsul Bahri'],
        ['nama' => 'Koperasi Sawit Sejahtera', 'kecamatan' => 'Bangkinang', 'ketua' => 'Darmawan'],
        ['nama' => 'KUD Karya Bersama', 'kecamatan' => 'Kampar Timur', 'ketua' => 'Hj. Rosnani'],
        ['nama' => 'Koperasi Harapan Baru', 'kecamatan' => 'XIII Koto Kampar', 'ketua' => 'Yusri Effendi'],
        ['nama' => 'KUD Sinar Gunung', 'kecamatan' => 'Gunung Sahilan', 'ketua' => 'Marzuki'],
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
            'peran' => 'koperasi', 'status' => 'menunggu', 'koperasi_id' => Koperasi::where('nama', 'KUD Karya Bersama')->value('id')]);
    }
}
