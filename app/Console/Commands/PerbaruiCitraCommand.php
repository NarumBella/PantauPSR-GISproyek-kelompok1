<?php

namespace App\Console\Commands;

use App\Models\Kebun;
use App\Services\DeteksiStatus;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;

/**
 * Ambil deret waktu citra asli (NDVI Sentinel-2 dan VH Sentinel-1 bulanan) dari Microsoft Planetary Computer
 * lewat scripts/deret_waktu_asli.py, simpan ke tabel deret_waktu, lalu jalankan deteksi status.
 * Bawaan: hanya kebun yang belum punya deret (misalnya kebun hasil digitasi).
 */
class PerbaruiCitraCommand extends Command
{
    protected $signature = 'citra:perbarui
        {kode?* : kode kebun tertentu, misalnya D01 S21}
        {--semua : ambil ulang untuk semua kebun}
        {--akhir= : bulan terakhir YYYY-MM (bawaan: bulan lalu)}';

    protected $description = 'Ambil deret NDVI/VH Sentinel asli untuk kebun lalu jalankan deteksi status';

    public function handle(DeteksiStatus $deteksi): int
    {
        $q = Kebun::query();
        if ($this->argument('kode')) {
            $q->whereIn('kode', $this->argument('kode'));
        } elseif (! $this->option('semua')) {
            $q->whereDoesntHave('deretWaktu');
        }
        // titik di dalam poligon (aman untuk bentuk cekung) dan poligon lengkapnya; skrip citra menghitung piksel di dalam poligon
        $kebun = $q->select('id', 'kode')
            ->selectRaw('ST_Y(ST_PointOnSurface(geom)) AS lat, ST_X(ST_PointOnSurface(geom)) AS lng, ST_AsGeoJSON(geom, 7) AS geojson')
            ->orderBy('kode')->get();
        if ($kebun->isEmpty()) {
            $this->info('Tidak ada kebun yang perlu diperbarui.');

            return self::SUCCESS;
        }

        $akhir = $this->option('akhir') ?: now()->subMonth()->format('Y-m');
        // nama berkas per proses, supaya beberapa pembaruan bisa berjalan bersamaan
        $masukan = storage_path('app/citra_masukan_'.getmypid().'.json');
        $keluaran = storage_path('app/citra_keluaran_'.getmypid().'.json');
        file_put_contents($masukan, json_encode($kebun->map(fn ($k) => [
            'kode' => $k->kode, 'lat' => (float) $k->lat, 'lng' => (float) $k->lng, 'geom' => json_decode($k->geojson, true),
        ])));
        $this->info("Mengambil citra untuk {$kebun->count()} kebun sampai $akhir: ".$kebun->pluck('kode')->implode(', '));
        $mulai = microtime(true);

        $hasil = Process::forever()->run(
            [$this->python(), base_path('scripts/deret_waktu_asli.py'), '--masukan', $masukan, '--keluaran', $keluaran, '--akhir', $akhir],
            fn (string $jenis, string $keluar) => $this->output->write($keluar)
        );
        if ($hasil->failed()) {
            $this->error('Skrip citra gagal. Pastikan lingkungan Python sudah disiapkan (lihat README, bagian Memperbarui data citra).');
            $this->catatRiwayat($kebun->pluck('kode')->all(), $akhir, $mulai, false);

            return self::FAILURE;
        }

        $data = json_decode(file_get_contents($keluaran), true);
        // kabut asap bersifat regional: bulan berkabut dari data seluruh kebun ikut dikosongkan
        $kabut = array_unique(array_merge($data['bulan_kabut'] ?? [], $this->bulanKabutTersimpan()));

        foreach ($kebun as $k) {
            $baris = array_map(fn ($r) => [
                'kebun_id' => $k->id,
                'bulan' => $r['bulan'].'-01',
                'ndvi' => in_array($r['bulan'], $kabut, true) ? null : $r['ndvi'],
                'vh_db' => $r['vh_db'],
            ], $data['bulanan'][$k->kode] ?? []);
            DB::transaction(function () use ($k, $baris) {
                DB::table('deret_waktu')->where('kebun_id', $k->id)->delete();
                DB::table('deret_waktu')->insert($baris);
            });
            $hasilDeteksi = $deteksi->perbarui(Kebun::findOrFail($k->id));
            $this->line("{$k->kode}: ".count($baris)." bulan, status {$hasilDeteksi->status_citra}");
        }
        @unlink($masukan);
        @unlink($keluaran);
        $detik = $this->catatRiwayat($kebun->pluck('kode')->all(), $akhir, $mulai, true);
        $this->info(sprintf('Selesai dalam %d detik (%.0f detik per kebun).', $detik, $detik / $kebun->count()));

        return self::SUCCESS;
    }

    /** Simpan lama proses untuk evaluasi target waktu analisis. */
    private function catatRiwayat(array $kode, string $akhir, float $mulai, bool $berhasil): int
    {
        $detik = (int) round(microtime(true) - $mulai);
        DB::table('riwayat_citra')->insert([
            'jumlah_kebun' => count($kode),
            'kode_kebun' => implode(',', $kode),
            'bulan_akhir' => $akhir,
            'durasi_detik' => $detik,
            'berhasil' => $berhasil,
            'created_at' => now(),
        ]);

        return $detik;
    }

    /** Python dari scripts/.venv bila ada, atau PYTHON_CITRA di .env, atau python3. */
    private function python(): string
    {
        foreach ([env('PYTHON_CITRA'), base_path('scripts/.venv/Scripts/python.exe'), base_path('scripts/.venv/bin/python')] as $p) {
            if ($p && file_exists($p)) {
                return $p;
            }
        }

        return env('PYTHON_CITRA') ?: 'python3';
    }

    /** @return list<string> */
    private function bulanKabutTersimpan(): array
    {
        $berkas = database_path('data/deret_waktu_asli.json');

        return file_exists($berkas) ? (json_decode(file_get_contents($berkas), true)['bulan_kabut'] ?? []) : [];
    }
}
