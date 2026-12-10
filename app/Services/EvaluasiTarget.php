<?php

namespace App\Services;

use App\Models\Kebun;
use App\Models\LogAsisten;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Mengukur kinerja sistem terhadap lima target proposal (subbab 1.6) dari data yang ada di basis data.
 * Acuan (label) adalah kondisi kebun hasil survei citra kelompok, yang ditentukan dari citra resolusi tinggi
 * tanpa melihat nilai NDVI, sehingga independen dari aturan deteksi.
 */
class EvaluasiTarget
{
    public const KELAS = ['tua', 'tumbang', 'tumbuh', 'kurang'];

    /** Kondisi survei diterjemahkan ke status yang bisa dideteksi dari citra. */
    public const LABEL_DARI_KONDISI = [
        'Sawit tua' => 'tua',
        'Sawit produktif (TM)' => 'tua',      // belum pernah ditumbang: bagi detektor sama dengan sawit tua
        'Tumbang' => 'tumbang',
        'Land clearing' => 'tumbang',
        'Baru tanam' => 'tumbang',            // bibit baru belum menaikkan NDVI
        'TBM' => 'tumbuh',
    ];

    public function __construct(private DeteksiStatus $deteksi) {}

    public function semua(): array
    {
        $kebun = Kebun::whereNotNull('kondisi_survei')->whereNotNull('status_citra')->orderBy('kode')->get();

        return [
            'akurasi' => $this->akurasi($kebun),
            'skenario' => $this->skenario($kebun),
            'waktu' => $this->waktu($kebun),
            'asisten' => $this->asisten(),
        ];
    }

    /** Target 1: akurasi status, matriks konfusi, interval Wilson 95%, precision/recall/F1 per kelas. */
    private function akurasi(Collection $kebun): array
    {
        $baris = $kebun->map(fn (Kebun $k) => [
            'kode' => $k->kode,
            'kondisi' => $k->kondisi_survei,
            'label' => self::LABEL_DARI_KONDISI[$k->kondisi_survei] ?? null,
            'deteksi' => $k->status_citra,
            'bulan_tumbang' => $k->bulan_tumbang?->format('Y-m'),
        ])->filter(fn ($b) => $b['label'] !== null)->values();

        $matriks = [];
        foreach (self::KELAS as $a) {
            foreach (self::KELAS as $p) {
                $matriks[$a][$p] = $baris->where('label', $a)->where('deteksi', $p)->count();
            }
        }
        $n = $baris->count();
        $benar = $baris->filter(fn ($b) => $b['label'] === $b['deteksi'])->count();

        $perKelas = collect(self::KELAS)->map(function ($c) use ($matriks) {
            $tp = $matriks[$c][$c];
            $aktual = array_sum($matriks[$c]);
            $prediksi = array_sum(array_column($matriks, $c));
            $presisi = $prediksi ? $tp / $prediksi : null;
            $recall = $aktual ? $tp / $aktual : null;

            return [
                'kelas' => $c,
                'aktual' => $aktual,
                'prediksi' => $prediksi,
                'presisi' => $presisi,
                'recall' => $recall,
                'f1' => $presisi !== null && $recall !== null && $presisi + $recall > 0 ? 2 * $presisi * $recall / ($presisi + $recall) : null,
            ];
        })->all();

        return [
            'n' => $n,
            'benar' => $benar,
            'akurasi' => $n ? $benar / $n : null,
            'wilson' => $n ? $this->wilson($benar, $n) : null,
            'matriks' => $matriks,
            'per_kelas' => $perKelas,
            'salah' => $baris->filter(fn ($b) => $b['label'] !== $b['deteksi'])->values()->all(),
            'kelas_kosong' => collect(self::KELAS)->filter(fn ($c) => array_sum($matriks[$c]) === 0)->values()->all(),
            'kebun_tumbang' => $baris->whereIn('label', ['tumbuh', 'tumbang'])->values()->all(),
        ];
    }

    /**
     * Target 2: skenario klaim. Setiap kebun berlabel diberi klaim untuk keempat tahap PSR. Kebenaran tiap
     * skenario ditentukan dari label survei (bukan dari deteksi), lalu sistem membandingkan klaim dengan
     * status hasil deteksi memakai aturan yang sama dengan alur laporan koperasi. Tidak ada yang disimpan.
     */
    private function skenario(Collection $kebun): array
    {
        $hasil = [];
        foreach ($kebun as $k) {
            $label = self::LABEL_DARI_KONDISI[$k->kondisi_survei] ?? null;
            if (! $label) {
                continue;
            }
            $d = ['status' => $k->status_citra, 'bulan_tumbang' => $k->bulan_tumbang?->toDateString(), 'sumber' => $k->sumber_deteksi];
            foreach (DeteksiStatus::TAHAP as $tahap) {
                $awal = in_array($tahap, DeteksiStatus::TAHAP_AWAL, true);
                // klaim benar bila kebun memang sudah melewati tahap itu menurut label survei
                $sesuai = match ($label) {
                    'tua' => false,
                    'tumbang' => $awal,
                    'tumbuh' => true,
                    default => null,
                };
                if ($sesuai === null) {
                    continue;
                }
                [$putusan] = $this->deteksi->bandingkan($tahap, true, $d);
                $hasil[] = ['kode' => $k->kode, 'tahap' => $tahap, 'sesuai' => $sesuai, 'putusan' => $putusan];
            }
        }
        $h = collect($hasil);
        $tidak = $h->where('sesuai', false);
        $ya = $h->where('sesuai', true);

        return [
            'jumlah' => $h->count(),
            'tidak_sesuai' => $tidak->count(),
            'tertangkap' => $tidak->where('putusan', 'bad')->count(),
            'ditandai_cek' => $tidak->where('putusan', 'cek')->count(),
            'lolos' => $tidak->where('putusan', 'ok')->count(),
            'sesuai' => $ya->count(),
            'sesuai_diterima' => $ya->where('putusan', 'ok')->count(),
            'sesuai_dicek' => $ya->where('putusan', 'cek')->count(),
            'alarm_palsu' => $ya->where('putusan', 'bad')->count(),
            'per_tahap' => collect(DeteksiStatus::TAHAP)->map(fn ($t) => [
                'tahap' => $t,
                'tidak_sesuai' => $tidak->where('tahap', $t)->count(),
                'tertangkap' => $tidak->where('tahap', $t)->where('putusan', 'bad')->count(),
                'cek' => $tidak->where('tahap', $t)->where('putusan', 'cek')->count(),
                'sesuai' => $ya->where('tahap', $t)->count(),
                'sesuai_ok' => $ya->where('tahap', $t)->where('putusan', 'ok')->count(),
            ])->all(),
            'lolos_contoh' => $tidak->where('putusan', 'ok')->take(10)->values()->all(),
        ];
    }

    /** Target 3: waktu analisis = ambil citra (dari riwayat citra:perbarui) + deteksi dan pembandingan (diukur langsung). */
    private function waktu(Collection $kebun): array
    {
        $ms = [];
        foreach ($kebun as $k) {
            $mulai = hrtime(true);
            $deret = $k->deretWaktu()->get(['bulan', 'ndvi', 'vh_db'])
                ->map(fn ($r) => ['bulan' => $r->bulan->toDateString(), 'ndvi' => $r->ndvi, 'vh_db' => $r->vh_db])->all();
            $d = $this->deteksi->deteksi($deret);
            $this->deteksi->bandingkan('Tanam', true, $d);
            $ms[] = (hrtime(true) - $mulai) / 1e6;
        }
        $riwayat = DB::table('riwayat_citra')->where('berhasil', true)->orderByDesc('id')->limit(20)->get();
        $perKebun = $riwayat->map(fn ($r) => $r->durasi_detik / max(1, $r->jumlah_kebun));

        return [
            'deteksi_rata_ms' => $ms ? array_sum($ms) / count($ms) : null,
            'deteksi_maks_ms' => $ms ? max($ms) : null,
            'jumlah_diukur' => count($ms),
            'citra_jumlah_proses' => $riwayat->count(),
            'citra_rata_detik' => $perKebun->avg(),
            'citra_maks_detik' => $perKebun->max(),
            'citra_riwayat' => $riwayat->take(5)->map(fn ($r) => [
                'waktu' => $r->created_at,
                'jumlah_kebun' => $r->jumlah_kebun,
                'kode' => $r->kode_kebun,
                'durasi_detik' => $r->durasi_detik,
            ])->values()->all(),
        ];
    }

    /** Target 4: angka di jawaban berasal dari tool, dan konsistensi pada pertanyaan berulang. */
    private function asisten(): array
    {
        $selesai = LogAsisten::where('status', 'selesai');
        $berangka = (clone $selesai)->where('jawaban', '~', '[0-9]')->count();
        $berangkaDenganTool = (clone $selesai)->where('jawaban', '~', '[0-9]')
            ->whereRaw("jsonb_array_length(coalesce(langkah, '[]'::jsonb)) > 0")->count();

        $kelompok = (clone $selesai)->select('kunci_pertanyaan')->groupBy('kunci_pertanyaan')->havingRaw('count(*) >= 2')->pluck('kunci_pertanyaan');
        $ulangan = 0;
        $toolSama = 0;
        foreach ($kelompok as $kunci) {
            $susunan = LogAsisten::where('status', 'selesai')->where('kunci_pertanyaan', $kunci)->get(['langkah'])
                ->map(fn ($l) => collect($l->langkah)->map(fn ($s) => $s['tool'].json_encode($s['input']))->sort()->implode('|'));
            $ulangan += $susunan->count();
            $toolSama += $susunan->countBy()->max();
        }

        return [
            'pertanyaan' => (clone $selesai)->count(),
            'berangka' => $berangka,
            'berangka_dengan_tool' => $berangkaDenganTool,
            'kelompok_ulangan' => $kelompok->count(),
            'jumlah_ulangan' => $ulangan,
            'tool_sama' => $toolSama,
        ];
    }

    /** Interval kepercayaan 95% metode Wilson untuk proporsi k/n. */
    private function wilson(int $k, int $n, float $z = 1.96): array
    {
        $p = $k / $n;
        $pusat = ($p + $z * $z / (2 * $n)) / (1 + $z * $z / $n);
        $lebar = $z * sqrt($p * (1 - $p) / $n + $z * $z / (4 * $n * $n)) / (1 + $z * $z / $n);

        return [max(0, $pusat - $lebar), min(1, $pusat + $lebar)];
    }
}
