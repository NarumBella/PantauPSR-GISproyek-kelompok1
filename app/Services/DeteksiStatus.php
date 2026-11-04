<?php

namespace App\Services;

use App\Models\Kebun;
use Carbon\Carbon;

/**
 * Deteksi status kebun dari deret waktu bulanan dan pembandingan dengan tahap yang diklaim.
 * Aturan mengikuti Bab III proposal:
 *  - tumbang bila NDVI turun lebih dari 0,3 dari rata-rata 12 bulan sebelumnya (dan tidak pulih bulan berikutnya),
 *    atau, saat citra optik berawan, VH turun lebih dari 3 dB dua bulan berturut-turut;
 *  - tumbuh kembali bila tren NDVI sesudah tumbang naik;
 *  - tidak cukup data bila kurang dari 4 pengamatan optik bersih dalam 12 bulan terakhir.
 * Pembandingan klaim mengikuti Tabel 3.3.
 */
class DeteksiStatus
{
    public const AMBANG_NDVI = 0.3;

    public const AMBANG_VH_DB = 3.0;

    public const TAHAP_AWAL = ['Tumbang dan chipping', 'Land clearing'];

    public const TAHAP = ['Tumbang dan chipping', 'Land clearing', 'Tanam', 'TBM'];

    /** @param array<int, array{bulan: string, ndvi: ?float, vh_db: ?float}> $deret */
    public function deteksi(array $deret): array
    {
        $nd = array_map(fn ($r) => $r['ndvi'] === null ? null : (float) $r['ndvi'], $deret);
        $vh = array_map(fn ($r) => (float) $r['vh_db'], $deret);
        $n = count($deret);
        $tumbang = null;
        $sumber = null;

        for ($t = 12; $t < $n && $tumbang === null; $t++) {
            $base = $this->rata(array_filter(array_slice($nd, $t - 12, 12), fn ($x) => $x !== null));
            $vbase = $this->rata(array_slice($vh, $t - 12, 12));
            if ($nd[$t] !== null && $base !== null && $nd[$t] < $base - self::AMBANG_NDVI) {
                $berikut = array_values(array_filter(array_slice($nd, $t + 1, 2), fn ($x) => $x !== null));
                if (! $berikut || $berikut[0] < $base - self::AMBANG_NDVI) {
                    [$tumbang, $sumber] = [$t, 'NDVI Sentinel-2'];
                }
            } elseif ($nd[$t] === null && $t + 1 < $n && $vh[$t] < $vbase - self::AMBANG_VH_DB && $vh[$t + 1] < $vbase - self::AMBANG_VH_DB) {
                [$tumbang, $sumber] = [$t, 'VH Sentinel-1 (citra optik tertutup awan)'];
            }
        }

        $bersih12 = count(array_filter(array_slice($nd, max(0, $n - 12)), fn ($x) => $x !== null));
        if ($tumbang !== null) {
            $sesudah = [];
            foreach ($nd as $i => $v) {
                if ($i >= $tumbang + 2 && $v !== null) {
                    $sesudah[] = [$i, $v];
                }
            }
            $status = count($sesudah) >= 6 && $this->kemiringan($sesudah) > 0.004 ? 'tumbuh' : 'tumbang';
        } elseif ($bersih12 < 4) {
            $status = 'kurang';
        } else {
            $semua = [];
            foreach ($nd as $i => $v) {
                if ($v !== null) {
                    $semua[] = [$i, $v];
                }
            }
            $awal = $this->rata(array_column(array_slice($semua, 0, 10), 1));
            $status = $awal < 0.62 && $this->kemiringan($semua) > 0.003 ? 'tumbuh' : 'tua';
        }

        return [
            'status' => $status,
            'bulan_tumbang' => $tumbang === null ? null : $deret[$tumbang]['bulan'],
            'sumber' => $sumber,
            'pengamatan_bersih_12_bulan' => $bersih12,
        ];
    }

    /** Bandingkan tahap yang diklaim dengan hasil deteksi (Tabel 3.3). Mengembalikan [hasil, alasan]. */
    public function bandingkan(string $tahapKlaim, bool $adaFoto, array $d): array
    {
        $bulan = $d['bulan_tumbang'] ? Carbon::parse($d['bulan_tumbang'])->locale('id')->translatedFormat('F Y') : null;
        $awal = in_array($tahapKlaim, self::TAHAP_AWAL, true);

        return match (true) {
            $d['status'] === 'kurang' => ['cek', 'Citra optik tertutup awan pada 12 bulan terakhir dan radar tidak menunjukkan perubahan.'],
            $d['status'] === 'tua' => ['bad', "Klaim \"{$tahapKlaim}\", tetapi NDVI tetap stabil tinggi dan tidak ada titik patahan. Kebun kemungkinan belum ditumbang."],
            $awal => ['ok', "Penumbangan terdeteksi pada {$bulan} dari {$d['sumber']}."],
            $d['status'] === 'tumbang' => ['cek', 'Penumbangan terdeteksi tetapi pertumbuhan kembali belum terlihat. Bibit mungkin baru ditanam, perlu foto lapangan.'],
            ! $adaFoto => ['cek', 'Pola tumbang lalu tumbuh kembali sudah terlihat, tetapi foto lapangan bergeotag belum diunggah.'],
            default => ['ok', 'Tumbang'.($bulan ? " pada {$bulan}," : '').' lalu tumbuh kembali, dan foto lapangan tersedia.'],
        };
    }

    /** Jalankan deteksi untuk satu kebun lalu simpan hasilnya. */
    public function perbarui(Kebun $kebun): Kebun
    {
        $deret = $kebun->deretWaktu()->get(['bulan', 'ndvi', 'vh_db'])
            ->map(fn ($r) => ['bulan' => $r->bulan->toDateString(), 'ndvi' => $r->ndvi, 'vh_db' => $r->vh_db])->all();
        $d = $this->deteksi($deret);
        [$hasil, $alasan] = $this->bandingkan((string) $kebun->tahap_klaim, (bool) $kebun->ada_foto, $d);
        $kebun->forceFill([
            'status_citra' => $d['status'],
            'bulan_tumbang' => $d['bulan_tumbang'],
            'sumber_deteksi' => $d['sumber'],
            'hasil_verifikasi' => $hasil,
            'alasan_verifikasi' => $alasan,
        ])->save();

        return $kebun;
    }

    private function rata(array $a): ?float
    {
        return $a ? array_sum($a) / count($a) : null;
    }

    /** Kemiringan regresi linear sederhana dari pasangan [x, y]. */
    private function kemiringan(array $titik): float
    {
        $n = count($titik);
        if ($n < 2) {
            return 0.0;
        }
        $mx = array_sum(array_column($titik, 0)) / $n;
        $my = array_sum(array_column($titik, 1)) / $n;
        $a = $b = 0.0;
        foreach ($titik as [$x, $y]) {
            $a += ($x - $mx) * ($y - $my);
            $b += ($x - $mx) ** 2;
        }

        return $b ? $a / $b : 0.0;
    }
}
