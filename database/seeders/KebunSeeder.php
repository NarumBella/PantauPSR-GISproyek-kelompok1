<?php

namespace Database\Seeders;

use App\Models\Kebun;
use App\Models\Koperasi;
use App\Models\User;
use App\Services\AnalisisSpasial;
use App\Services\DeteksiStatus;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * 30 kebun dummy di Kabupaten Kampar: 12 kebun dari prototipe (skenario uji yang sudah dikenal)
 * dan 18 kebun bangkitan. Deret waktu NDVI/VH bulanan Jan 2022 sampai Sep 2026 dibangkitkan
 * dengan generator yang sama seperti prototipe agar hasil deteksinya bisa dibandingkan.
 */
class KebunSeeder extends Seeder
{
    private const N = 57;               // Jan 2022 .. Sep 2026

    private const M2DEG = 1 / 111320;   // meter ke derajat (dekat ekuator)

    private const PROTOTIPE = [
        ['K01', 'Tapung', 0, 2.0, 'Tanam', '2026-07', 'replant', [2023, 5], true, [0.6400, 101.2150]],
        ['K02', 'Tapung Hilir', 0, 3.5, 'Tanam', '2026-06', 'tua', null, false, [0.7300, 101.2700]],
        ['K03', 'Kampar Kiri', 1, 1.8, 'Tumbang dan chipping', '2024-03', 'replant', [2024, 2], false, [0.0343, 100.9958]],
        ['K04', 'Siak Hulu', 2, 2.4, 'Tanam', '2026-08', 'replant', [2026, 4], false, [0.3900, 101.5200]],
        ['K05', 'Bangkinang', 1, 2.0, 'Tanam', '2026-09', 'tua', null, false, [0.3700, 101.0000], ['awan' => true]],
        ['K06', 'XIII Koto Kampar', 3, 3.0, 'Tumbang dan chipping', '2026-05', 'tua', null, false, [0.2732, 100.7805]],
        ['K07', 'Kampar Timur', 2, 2.2, 'TBM', '2026-07', 'replant', [2023, 10], false, [0.3984, 101.2019]],
        ['K08', 'Perhentian Raja', 3, 1.6, 'Tanam', '2025-01', 'replant', [2024, 6], true, [0.3604, 101.3023]],
        ['K09', 'Tambang', 1, 2.8, 'TBM', '2026-06', 'muda', null, true, [0.4300, 101.3300]],
        ['K10', 'Gunung Sahilan', 4, 2.5, 'Land clearing', '2025-03', 'replant', [2025, 1], false, [0.1500, 101.0600], ['gap' => [[2024, 11], [2025, 5]]]],
        ['K11', 'Salo', 4, 3.8, 'Tanam', '2026-08', 'tua', null, false, [0.4200, 100.9300]],
        ['K12', 'Kampar Utara', 0, 2.1, 'Tanam', '2023-10', 'replant', [2023, 2], true, [0.4300, 101.0700]],
    ];

    /** Pusat perkiraan kecamatan di Kampar dan koperasi terdekat (indeks KoperasiPenggunaSeeder::KOPERASI). */
    private const KECAMATAN = [
        ['Tapung', 0.56, 101.18, 0], ['Tapung Hulu', 0.72, 100.98, 0], ['Tapung Hilir', 0.72, 101.27, 0],
        ['Kampar Utara', 0.45, 101.06, 0], ['Bangkinang Kota', 0.34, 101.02, 1], ['Salo', 0.40, 100.94, 1],
        ['Kuok', 0.31, 100.96, 1], ['Kampar', 0.33, 101.13, 1], ['Kampar Timur', 0.37, 101.24, 2],
        ['Siak Hulu', 0.45, 101.48, 2], ['Tambang', 0.42, 101.35, 2], ['Rumbio Jaya', 0.31, 101.19, 2],
        ['XIII Koto Kampar', 0.30, 100.82, 3], ['Perhentian Raja', 0.33, 101.30, 3], ['Gunung Sahilan', 0.12, 101.12, 4],
        ['Kampar Kiri', 0.05, 101.02, 4], ['Kampar Kiri Hilir', 0.22, 101.35, 4], ['Kampar Kiri Tengah', 0.20, 101.22, 4],
    ];

    private const PEMILIK = [
        'Ahmad Yani', 'Siti Aminah', 'Bustami', 'Nurhayati', 'Zulkifli', 'Rina Marlina', 'Syafrizal', 'Erni Susanti',
        'Hendri Saputra', 'Asmawati', 'Mulyadi', 'Fitriani', 'Jasman', 'Yulia Sari', 'Rusli Hamid', 'Masriani',
        'Darwis', 'Sri Wahyuni', 'Azwar Anas', 'Lismawati', 'Ilham Akbar', 'Nurlela', 'Saparudin', 'Wirda',
        'Khairul Anwar', 'Dewi Kartika', 'Iskandar', 'Rosmaini', 'Taufik Hidayat', 'Juliana',
    ];

    public function run(): void
    {
        $koperasi = Koperasi::orderBy('id')->pluck('id')->all();

        foreach (self::PROTOTIPE as $i => [$kode, $kec, $kop, $luas, $klaim, $tgl, $tipe, $tm, $foto, $ll]) {
            $opsi = self::PROTOTIPE[$i][10] ?? [];
            $this->simpan($i, $kode, $kec, $koperasi[$kop], $luas, $klaim, $tgl, $foto, $ll, [
                'tipe' => $tipe,
                'tm' => $tm ? $this->mIdx(...$tm) : null,
                'gap' => isset($opsi['gap']) ? [$this->mIdx(...$opsi['gap'][0]), $this->mIdx(...$opsi['gap'][1])] : null,
                'awan' => $opsi['awan'] ?? false,
            ]);
        }

        // 18 kebun bangkitan dengan campuran skenario: tumbuh kembali, baru ditumbang, klaim tidak sesuai, berawan
        $r = $this->rng(9000);
        $skenario = ['lama', 'lama', 'lama', 'lama', 'lama', 'lama', 'tengah', 'tengah', 'tengah', 'tengah',
            'baru', 'baru', 'baru', 'curang', 'curang', 'curang', 'muda', 'awan'];
        foreach ($skenario as $j => $s) {
            $i = 12 + $j;
            [$kec, $lat, $lng, $kop] = self::KECAMATAN[$j];
            $luas = round(1.2 + $r() * 2.8, 1);
            [$tipe, $tm, $klaim, $tgl, $foto] = match ($s) {
                'lama' => ['replant', $t = 6 + (int) ($r() * 24), $r() < 0.5 ? 'TBM' : 'Tanam', $this->bulanKe($t + 14), $r() < 0.75],
                'tengah' => ['replant', $t = 36 + (int) ($r() * 8), 'Tanam', $this->bulanKe(min(self::N - 1, $t + 6)), $r() < 0.5],
                'baru' => ['replant', $t = 49 + (int) ($r() * 4), $r() < 0.5 ? 'Tumbang dan chipping' : 'Land clearing', $this->bulanKe($t + 1), false],
                'curang' => ['tua', null, $r() < 0.5 ? 'Tanam' : 'Tumbang dan chipping', $this->bulanKe(50 + (int) ($r() * 6)), false],
                'muda' => ['muda', null, 'TBM', $this->bulanKe(52), true],
                'awan' => ['tua', null, 'Tanam', $this->bulanKe(55), false],
            };
            $ll = $this->cariLokasi($r, $lat, $lng, $luas);
            $this->simpan($i, sprintf('K%02d', $i + 1), $kec, $koperasi[$kop], $luas, $klaim, $tgl, $foto, $ll,
                ['tipe' => $tipe, 'tm' => $tm, 'gap' => null, 'awan' => $s === 'awan']);
        }

        app(AnalisisSpasial::class)->perbarui();
        $deteksi = app(DeteksiStatus::class);
        $petugas = User::where('peran', 'petugas')->value('id');

        Kebun::with('koperasi.anggota')->each(function (Kebun $kebun) use ($deteksi, $petugas) {
            $deteksi->perbarui($kebun);
            // laporan kemajuan terakhir yang diajukan koperasi untuk kebun ini
            $lama = $kebun->tanggal_klaim->lt('2026-01-01') && $kebun->hasil_verifikasi === 'ok';
            $kebun->laporan()->create([
                'user_id' => $kebun->koperasi->anggota->first()->id,
                'tahap' => $kebun->tahap_klaim,
                'bulan_selesai' => $kebun->tanggal_klaim,
                'catatan' => 'Tahap '.strtolower($kebun->tahap_klaim).' selesai dikerjakan.',
                'hasil_cek_citra' => $kebun->hasil_verifikasi,
                'alasan_cek_citra' => $kebun->alasan_verifikasi,
                'status' => $lama ? 'disetujui' : 'diajukan',
                'diverifikasi_oleh' => $lama ? $petugas : null,
                'catatan_petugas' => $lama ? 'Sesuai citra dan foto lapangan.' : null,
                'diverifikasi_at' => $lama ? $kebun->tanggal_klaim->copy()->addDays(20) : null,
                'created_at' => $kebun->tanggal_klaim->copy()->addDays(3),
            ]);
        });
    }

    private function simpan(int $i, string $kode, string $kec, int $koperasiId, float $luas, string $klaim,
        string $tgl, bool $foto, array $ll, array $p): void
    {
        $id = DB::table('kebun')->insertGetId([
            'kode' => $kode,
            'koperasi_id' => $koperasiId,
            'pemilik' => self::PEMILIK[$i],
            'kecamatan' => $kec,
            'tahap_klaim' => $klaim,
            'tanggal_klaim' => $tgl.'-01',
            'ada_foto' => $foto,
            'geom' => DB::raw("ST_GeomFromText('".$this->poligon($i, $luas, $ll)."', 4326)"),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $baris = [];
        foreach ($this->deret($i, $p) as $t => [$ndvi, $vh]) {
            $baris[] = ['kebun_id' => $id, 'bulan' => $this->bulanKe($t).'-01', 'ndvi' => $ndvi, 'vh_db' => $vh];
        }
        DB::table('deret_waktu')->insert($baris);
    }

    /** Generator deret waktu NDVI Sentinel-2 dan VH Sentinel-1, sama dengan prototipe. */
    private function deret(int $i, array $p): array
    {
        $r = $this->rng(1000 + $i * 77);
        $hasil = [];
        for ($t = 0; $t < self::N; $t++) {
            if ($p['tipe'] === 'muda') {
                [$v, $b] = [min(0.72, 0.46 + 0.006 * $t), -14.2 + 0.03 * $t];
            } elseif ($p['tipe'] === 'tua' || $t < $p['tm']) {
                [$v, $b] = [0.80 + 0.015 * sin($t / 2), -11.6];
            } else {
                $a = $t - $p['tm'];
                $v = $a < 2 ? 0.24 : min(0.66, 0.24 + 0.014 * ($a - 1));
                $b = $a < 2 ? -16.2 : min(-13.0, -16.2 + 0.09 * ($a - 1));
            }
            $v += ($r() - 0.5) * 0.04;
            $b += ($r() - 0.5) * 0.6;
            $awan = $r() < 0.22;
            if ($p['tipe'] === 'replant' && $t >= $p['tm'] && $t <= $p['tm'] + 2) {
                $awan = false;
            }
            if ($p['gap'] && $t >= $p['gap'][0] && $t <= $p['gap'][1]) {
                $awan = true;
            }
            if ($p['awan'] && $t >= self::N - 14) {
                $awan = true;
            }
            $hasil[] = [$awan ? null : round($v, 3), round($b, 2)];
        }

        return $hasil;
    }

    /** Persegi sesuai luas dengan sudut digeser acak ±15%, dalam WKT (lng lat). */
    private function poligon(int $i, float $luas, array $ll): string
    {
        $r = $this->rng(500 + $i);
        $h = sqrt($luas * 10000) * self::M2DEG / 2;
        $j = fn () => 1 + ($r() - 0.5) * 0.3;
        [$y, $x] = $ll;
        $titik = [[$y - $h * $j(), $x - $h * $j()], [$y - $h * $j(), $x + $h * $j()], [$y + $h * $j(), $x + $h * $j()], [$y + $h * $j(), $x - $h * $j()]];
        $titik[] = $titik[0];

        return 'POLYGON(('.implode(', ', array_map(fn ($p) => sprintf('%.6f %.6f', $p[1], $p[0]), $titik)).'))';
    }

    /** Cari titik di dalam batas Kampar yang berjarak minimal 300 m dari kebun lain. */
    private function cariLokasi(\Closure $r, float $lat, float $lng, float $luas): array
    {
        for ($coba = 0; $coba < 40; $coba++) {
            $sebar = 0.06 * (1 + $coba / 10);
            $y = round($lat + ($r() - 0.5) * $sebar, 4);
            $x = round($lng + ($r() - 0.5) * $sebar, 4);
            $ok = DB::selectOne("
                SELECT EXISTS (SELECT 1 FROM lapisan_referensi WHERE jenis = 'kabupaten' AND nama = 'Kampar'
                               AND ST_Contains(geom, ST_Buffer(ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, 400)::geometry))
                   AND NOT EXISTS (SELECT 1 FROM kebun WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, 300 + ?::float))
                   AND NOT EXISTS (SELECT 1 FROM lapisan_referensi WHERE jenis = 'hutan'
                               AND ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, 300)) AS ok",
                [$x, $y, $x, $y, sqrt($luas * 10000), $x, $y])->ok;
            if ($ok) {
                return [$y, $x];
            }
        }
        throw new \RuntimeException("Tidak menemukan lokasi kebun di sekitar $lat, $lng");
    }

    private function mIdx(int $y, int $m): int
    {
        return ($y - 2022) * 12 + ($m - 1);
    }

    /** Indeks bulan ke "YYYY-MM". */
    private function bulanKe(int $t): string
    {
        return Carbon::create(2022, 1, 1)->addMonths($t)->format('Y-m');
    }

    /** mulberry32, identik dengan rng() di prototipe JavaScript. */
    private function rng(int $seed): \Closure
    {
        $i32 = fn (int $x) => ($x &= 0xFFFFFFFF) >= 0x80000000 ? $x - 0x100000000 : $x;
        $imul = function (int $a, int $b) use ($i32) {
            $a &= 0xFFFFFFFF;
            $b &= 0xFFFFFFFF;

            return $i32(($a & 0xFFFF) * $b + ((((($a >> 16) & 0xFFFF) * $b) & 0xFFFF) << 16));
        };
        $ush = fn (int $x, int $n) => ($x & 0xFFFFFFFF) >> $n;

        return function () use (&$seed, $i32, $imul, $ush) {
            $seed = $i32($seed + 0x6D2B79F5);
            $t = $imul($i32($seed ^ $ush($seed, 15)), 1 | $seed);
            $t = $i32($i32($t + $imul($i32($t ^ $ush($t, 7)), 61 | $t)) ^ $t);

            return $ush($i32($t ^ $ush($t, 14)), 0) / 4294967296;
        };
    }
}
