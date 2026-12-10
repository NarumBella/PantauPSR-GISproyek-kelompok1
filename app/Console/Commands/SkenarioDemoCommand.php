<?php

namespace App\Console\Commands;

use App\Models\Kebun;
use App\Models\LaporanKemajuan;
use App\Models\User;
use App\Services\DeteksiStatus;
use App\Services\GeotagFoto;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Skenario demo untuk presentasi: beberapa laporan koperasi pada kebun asli yang dicek otomatis
 * dengan aturan yang sama seperti laporan sungguhan. Semua laporan diberi penanda "[Skenario demo]"
 * dan bisa dihapus kembali dengan --hapus.
 */
class SkenarioDemoCommand extends Command
{
    protected $signature = 'demo:skenario {--hapus : hapus skenario demo dan kembalikan kebun ke kondisi semula}';

    protected $description = 'Pasang atau hapus skenario laporan koperasi untuk demo presentasi';

    public const PENANDA = '[Skenario demo]';

    /**
     * foto: 'di_kebun' (lokasi GPS di dalam poligon), 'di_luar' (sekitar 30 km dari kebun), 'tanpa_gps', atau null (tanpa foto).
     * keputusan: [status petugas, catatan petugas] atau null (masih menunggu).
     */
    private const SKENARIO = [
        ['kode' => 'S21', 'tahap' => 'Tumbang dan chipping', 'bulan' => '2023-08', 'foto' => 'di_kebun', 'hari_lalu' => 9,
            'catatan' => 'Penumbangan dan pencacahan batang tua selesai.',
            'keputusan' => ['disetujui', 'Sesuai citra (tumbang Juli 2023) dan foto lapangan berada di kebun.']],
        ['kode' => 'S07', 'tahap' => 'Tanam', 'bulan' => '2024-12', 'foto' => null, 'hari_lalu' => 4,
            'catatan' => 'Bibit sawit sudah ditanam di seluruh blok.', 'keputusan' => null],
        ['kode' => 'S08', 'tahap' => 'Tanam', 'bulan' => '2025-06', 'foto' => null, 'hari_lalu' => 3,
            'catatan' => 'Penanaman ulang selesai.', 'keputusan' => null],
        ['kode' => 'S11', 'tahap' => 'Land clearing', 'bulan' => '2026-09', 'foto' => 'di_luar', 'hari_lalu' => 2,
            'catatan' => 'Lahan sudah dibersihkan, siap tanam.', 'keputusan' => null],
        ['kode' => 'S24', 'tahap' => 'Tumbang dan chipping', 'bulan' => '2026-10', 'foto' => 'tanpa_gps', 'hari_lalu' => 6,
            'catatan' => 'Penumbangan selesai bulan lalu.',
            'keputusan' => ['ditolak', 'Citra Sentinel-1 dan Sentinel-2 menunjukkan tegakan sawit masih utuh; foto tidak memiliki lokasi GPS.']],
        ['kode' => 'S13', 'tahap' => 'TBM', 'bulan' => '2026-06', 'foto' => null, 'hari_lalu' => 5,
            'catatan' => 'Tanaman sudah memasuki masa TBM.',
            'keputusan' => ['kunjungan', 'Klaim TBM tidak didukung citra. Jadwalkan kunjungan lapangan minggu depan.']],
    ];

    public function handle(DeteksiStatus $deteksi, GeotagFoto $geotag): int
    {
        $dihapus = $this->hapus($deteksi);
        if ($this->option('hapus')) {
            $this->info($dihapus ? "Skenario demo dihapus ($dihapus laporan). Kebun kembali tanpa klaim." : 'Tidak ada skenario demo yang terpasang.');

            return self::SUCCESS;
        }

        $petugas = User::where('peran', 'petugas')->where('status', 'aktif')->first();
        foreach (self::SKENARIO as $s) {
            $kebun = Kebun::where('kode', $s['kode'])->first();
            $pelapor = $kebun ? User::where('peran', 'koperasi')->where('status', 'aktif')->where('koperasi_id', $kebun->koperasi_id)->orderBy('id')->first() : null;
            if (! $kebun || ! $pelapor) {
                $this->warn("{$s['kode']}: kebun atau akun koperasinya tidak ditemukan, dilewati.");

                continue;
            }

            [$fotoPath, $geo] = $this->foto($s, $kebun, $geotag);

            // alur sama dengan LaporanController::store
            $kebun->update([
                'tahap_klaim' => $s['tahap'],
                'tanggal_klaim' => $s['bulan'].'-01',
                'ada_foto' => $kebun->ada_foto || ($geo['di_kebun'] ?? false),
            ]);
            $deteksi->perbarui($kebun);
            if ($geo) {
                $kebun->forceFill([
                    'hasil_verifikasi' => ! $geo['di_kebun'] && $kebun->hasil_verifikasi === 'ok' ? 'cek' : $kebun->hasil_verifikasi,
                    'alasan_verifikasi' => trim($kebun->alasan_verifikasi.' '.$geo['catatan']),
                ])->save();
            }

            $waktu = now()->subDays($s['hari_lalu'])->setTime(9, 30);
            $laporan = new LaporanKemajuan([
                'kebun_id' => $kebun->id,
                'user_id' => $pelapor->id,
                'tahap' => $s['tahap'],
                'bulan_selesai' => $s['bulan'].'-01',
                'catatan' => self::PENANDA.' '.$s['catatan'],
                'foto_path' => $fotoPath,
                ...($geo['kolom'] ?? []),
                'hasil_cek_citra' => $kebun->hasil_verifikasi,
                'alasan_cek_citra' => $kebun->alasan_verifikasi,
            ]);
            $laporan->created_at = $waktu;
            $laporan->updated_at = $waktu;
            if ($s['keputusan'] && $petugas) {
                $laporan->fill([
                    'status' => $s['keputusan'][0],
                    'catatan_petugas' => $s['keputusan'][1],
                    'diverifikasi_oleh' => $petugas->id,
                    'diverifikasi_at' => $waktu->copy()->addDay(),
                ]);
            }
            $laporan->save();

            $label = ['ok' => 'sesuai', 'cek' => 'perlu dicek', 'bad' => 'tidak sesuai'][$kebun->hasil_verifikasi] ?? '-';
            $this->line(sprintf('%s  %-22s cek citra: %-13s status: %s', $s['kode'], $s['tahap'], $label, $laporan->status));
        }
        $this->info('Skenario demo terpasang. Hapus kembali dengan: php artisan demo:skenario --hapus');

        return self::SUCCESS;
    }

    /** Hapus laporan skenario demo beserta fotonya, lalu kembalikan klaim kebun yang tidak punya laporan lain. */
    private function hapus(DeteksiStatus $deteksi): int
    {
        $laporan = LaporanKemajuan::where('catatan', 'like', self::PENANDA.'%')->get();
        foreach ($laporan as $l) {
            if ($l->foto_path && str_starts_with($l->foto_path, 'foto-lapangan/demo-')) {
                Storage::disk('public')->delete($l->foto_path);
            }
            $l->delete();
        }
        foreach (Kebun::whereIn('id', $laporan->pluck('kebun_id')->unique())->get() as $kebun) {
            $terakhir = $kebun->laporan()->first();
            $kebun->update([
                'tahap_klaim' => $terakhir?->tahap,
                'tanggal_klaim' => $terakhir?->bulan_selesai,
                'ada_foto' => (bool) $kebun->laporan()->where('foto_geotag', 'di_kebun')->exists(),
            ]);
            $deteksi->perbarui($kebun);
        }

        return $laporan->count();
    }

    /**
     * Foto ilustrasi (citra survei kebun itu) dengan lokasi GPS sesuai skenario.
     *
     * @return array{0: ?string, 1: ?array}
     */
    private function foto(array $s, Kebun $kebun, GeotagFoto $geotag): array
    {
        if (! $s['foto']) {
            return [null, null];
        }
        $sumber = 'survei/'.strtolower($kebun->kode).'.jpg';
        $tujuan = 'foto-lapangan/demo-'.strtolower($kebun->kode).'.jpg';
        $disk = Storage::disk('public');
        $path = $disk->exists($sumber) ? ($disk->copy($sumber, $tujuan) || $disk->exists($tujuan) ? $tujuan : null) : null;

        $titik = null;
        if ($s['foto'] !== 'tanpa_gps') {
            $p = DB::selectOne('SELECT ST_Y(ST_PointOnSurface(geom)) AS lat, ST_X(ST_PointOnSurface(geom)) AS lng FROM kebun WHERE id = ?', [$kebun->id]);
            // di luar kebun: sekitar 30 km ke utara dari kebun
            $titik = ['lat' => (float) $p->lat + ($s['foto'] === 'di_luar' ? 0.27 : 0), 'lng' => (float) $p->lng,
                'waktu' => now()->subDays($s['hari_lalu'] + 1)->setTime(10, 15)];
        }

        return [$path, $geotag->periksaTitik($titik, $kebun->id)];
    }
}
