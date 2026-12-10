<?php

namespace App\Services;

use App\Models\Kebun;
use App\Models\TitikSurvei;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Menyusun isi laporan verifikasi per kebun untuk diekspor ke PDF dan CSV:
 * identitas kebun, status citra, analisis spasial, riwayat klaim koperasi, dan deret waktu NDVI/VH.
 */
class LaporanKebun
{
    public const STATUS_CITRA = [
        'tua' => 'Belum ditumbang',
        'tumbang' => 'Sudah tumbang',
        'tumbuh' => 'Tumbuh kembali',
        'kurang' => 'Tidak cukup data',
    ];

    public const HASIL = ['ok' => 'Sesuai', 'cek' => 'Perlu dicek', 'bad' => 'Tidak sesuai'];

    public const WARNA_HASIL = ['ok' => '#1a9a72', 'cek' => '#b07d00', 'bad' => '#d93a40'];

    public const STATUS_LAPORAN = [
        'diajukan' => 'Menunggu verifikasi',
        'disetujui' => 'Disetujui',
        'ditolak' => 'Ditolak',
        'kunjungan' => 'Kunjungan lapangan',
    ];

    public const GEOTAG = ['di_kebun' => 'Di dalam kebun', 'di_luar' => 'Di luar kebun', 'tanpa_gps' => 'Tanpa GPS'];

    /** Semua data yang dibutuhkan templat PDF. */
    public function data(Kebun $kebun, User $pembuat): array
    {
        $kebun->loadMissing('koperasi:id,nama,kecamatan');
        $geo = DB::selectOne(
            'SELECT ST_AsGeoJSON(geom, 7) AS geojson, ST_Y(ST_Centroid(geom)) AS lat, ST_X(ST_Centroid(geom)) AS lng,
                    ST_Perimeter(geom::geography) AS keliling_m FROM kebun WHERE id = ?',
            [$kebun->id],
        );
        $deret = $kebun->deretWaktu()->get(['bulan', 'ndvi', 'vh_db']);
        $laporan = $kebun->laporan()->with('pengaju:id,name', 'verifikator:id,name')->get();
        $survei = TitikSurvei::where('kebun_terdekat_id', $kebun->id)->orderBy('jarak_kebun_m')->first();

        return [
            'kebun' => $kebun,
            'lat' => (float) $geo->lat,
            'lng' => (float) $geo->lng,
            'keliling_m' => (float) $geo->keliling_m,
            'sketsa' => $this->sketsaPoligon(json_decode($geo->geojson, true)),
            'grafik_ndvi' => $this->grafik($deret, 'ndvi', 0, 1, '#1a9a72', 'NDVI', $kebun->bulan_tumbang),
            'grafik_vh' => $this->grafik($deret, 'vh_db', null, null, '#2563eb', 'VH (dB)', $kebun->bulan_tumbang),
            'ringkasan_deret' => $this->ringkasanDeret($deret),
            'deret_tahunan' => $this->deretTahunan($deret),
            'laporan' => $laporan->map(fn ($l) => $l->setAttribute('foto_data', $this->fotoData($l->foto_path))),
            'survei' => $survei,
            'foto_survei' => $survei ? $this->fotoData($survei->foto_path) : null,
            'pembuat' => $pembuat,
            'dibuat' => now('Asia/Jakarta')->locale('id'),
        ];
    }

    /** Render PDF lalu beri nomor halaman (dompdf belum mendukung counter(pages) di CSS). */
    public function pdf(Kebun $kebun, User $pembuat): string
    {
        $pdf = Pdf::loadView('ekspor.laporan-kebun', $this->data($kebun, $pembuat))
            ->setPaper('a4')
            ->setOption(['dpi' => 110, 'defaultFont' => 'DejaVu Sans', 'isRemoteEnabled' => false]);
        $pdf->render();
        $dompdf = $pdf->getDomPDF();
        $kanvas = $dompdf->getCanvas();
        $huruf = $dompdf->getFontMetrics()->getFont('DejaVu Sans');
        $teks = 'Halaman {PAGE_NUM} dari {PAGE_COUNT}';
        $lebar = $dompdf->getFontMetrics()->getTextWidth('Halaman 00 dari 00', $huruf, 7.5);
        $kanvas->page_text($kanvas->get_width() - 45 - $lebar, $kanvas->get_height() - 31, $teks, $huruf, 7.5, [0.48, 0.53, 0.61]);

        return $pdf->output();
    }

    /** Satu baris per bulan: bukti deret waktu yang dipakai untuk deteksi. */
    public function barisDeret(Kebun $kebun): Collection
    {
        $tumbang = $kebun->bulan_tumbang?->format('Y-m');

        return $kebun->deretWaktu()->get(['bulan', 'ndvi', 'vh_db'])->map(fn ($r) => [
            'kode_kebun' => $kebun->kode,
            'bulan' => $r->bulan->format('Y-m'),
            'ndvi' => $r->ndvi,
            'vh_db' => $r->vh_db,
            'ndvi_tertutup_awan' => $r->ndvi === null ? 'ya' : 'tidak',
            'bulan_tumbang_terdeteksi' => $r->bulan->format('Y-m') === $tumbang ? 'ya' : '',
        ]);
    }

    /** Satu baris per kebun: ringkasan status dan hasil verifikasi. */
    public function barisRingkasan(Collection $kebun): Collection
    {
        $pusat = DB::table('kebun')->whereIn('id', $kebun->pluck('id'))
            ->selectRaw('id, ST_Y(ST_Centroid(geom)) AS lat, ST_X(ST_Centroid(geom)) AS lng')->get()->keyBy('id');

        return $kebun->map(fn (Kebun $k) => [
            'kode' => $k->kode,
            'pemilik' => $k->pemilik,
            'koperasi' => $k->koperasi?->nama,
            'desa' => $k->desa,
            'kecamatan' => $k->kecamatan,
            'lat' => round((float) $pusat[$k->id]->lat, 6),
            'lng' => round((float) $pusat[$k->id]->lng, 6),
            'luas_ha' => $k->luas_ha,
            'tahun_tanam' => $k->tahun_tanam,
            'kondisi_survei' => $k->kondisi_survei,
            'status_citra' => self::STATUS_CITRA[$k->status_citra] ?? '',
            'bulan_tumbang' => $k->bulan_tumbang?->format('Y-m'),
            'sumber_deteksi' => $k->sumber_deteksi,
            'tahap_klaim' => $k->tahap_klaim,
            'tanggal_klaim' => $k->tanggal_klaim?->toDateString(),
            'hasil_verifikasi' => self::HASIL[$k->hasil_verifikasi] ?? 'Belum ada klaim',
            'alasan' => $k->alasan_verifikasi,
            'di_kawasan_hutan' => $k->di_kawasan_hutan ? 'ya' : 'tidak',
            'jarak_sungai_m' => $k->jarak_sungai_m,
            'di_buffer_sungai_100m' => $k->di_buffer_sungai ? 'ya' : 'tidak',
        ]);
    }

    /** Tulis baris ke CSV (UTF-8 dengan BOM agar Excel membaca huruf dengan benar). */
    public function tulisCsv(Collection $baris): string
    {
        $f = fopen('php://temp', 'r+');
        fwrite($f, "\xEF\xBB\xBF");
        if ($baris->isNotEmpty()) {
            fputcsv($f, array_keys($baris->first()), ',', '"', '');
        }
        foreach ($baris as $b) {
            // cegah formula injection saat dibuka di Excel/Sheets
            fputcsv($f, array_map(fn ($v) => is_string($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'".$v : $v, $b), ',', '"', '');
        }
        rewind($f);

        return stream_get_contents($f);
    }

    private function ringkasanDeret(Collection $deret): array
    {
        $ndvi = $deret->pluck('ndvi')->filter(fn ($v) => $v !== null);
        $akhir12 = $deret->slice(-12);

        return [
            'bulan' => $deret->count(),
            'awal' => $deret->first()?->bulan,
            'akhir' => $deret->last()?->bulan,
            'bulan_berawan' => $deret->whereNull('ndvi')->count(),
            'ndvi_rata' => $ndvi->avg(),
            'ndvi_12' => $akhir12->pluck('ndvi')->filter(fn ($v) => $v !== null)->avg(),
            'vh_12' => $akhir12->pluck('vh_db')->filter(fn ($v) => $v !== null)->avg(),
        ];
    }

    /** Rata-rata per tahun, supaya tabel di PDF tetap ringkas (deret bulanan lengkap ada di CSV). */
    private function deretTahunan(Collection $deret): Collection
    {
        return $deret->groupBy(fn ($r) => $r->bulan->year)->map(fn ($g, $tahun) => [
            'tahun' => $tahun,
            'ndvi' => $g->pluck('ndvi')->filter(fn ($v) => $v !== null)->avg(),
            'ndvi_min' => $g->pluck('ndvi')->filter(fn ($v) => $v !== null)->min(),
            'vh' => $g->pluck('vh_db')->filter(fn ($v) => $v !== null)->avg(),
            'berawan' => $g->whereNull('ndvi')->count(),
            'bulan' => $g->count(),
        ])->values();
    }

    /** Grafik garis sederhana sebagai SVG (data URI) karena dompdf tidak menjalankan JavaScript. */
    private function grafik(Collection $deret, string $kolom, ?float $min, ?float $maks, string $warna, string $judul, ?Carbon $tumbang): ?string
    {
        $titik = $deret->map(fn ($r) => [$r->bulan, $r->{$kolom} === null ? null : (float) $r->{$kolom}])->values();
        $nilai = $titik->pluck(1)->filter(fn ($v) => $v !== null);
        if ($nilai->count() < 2) {
            return null;
        }
        $min ??= floor($nilai->min());
        $maks ??= ceil($nilai->max());
        if ($maks - $min < 0.001) {
            $maks = $min + 1;
        }
        [$w, $h, $kiri, $atas, $bawah] = [680, 150, 44, 12, 24];
        $lebar = $w - $kiri - 8;
        $tinggi = $h - $atas - $bawah;
        $n = $titik->count();
        $x = fn (int $i) => $kiri + $lebar * $i / max(1, $n - 1);
        $y = fn (float $v) => $atas + $tinggi * (1 - ($v - $min) / ($maks - $min));

        $svg = "<svg xmlns='http://www.w3.org/2000/svg' width='{$w}' height='{$h}' viewBox='0 0 {$w} {$h}'>";
        // garis bantu dan label sumbu Y
        for ($k = 0; $k <= 4; $k++) {
            $v = $min + ($maks - $min) * $k / 4;
            $yy = round($y($v), 1);
            $svg .= "<line x1='{$kiri}' y1='{$yy}' x2='".($w - 8)."' y2='{$yy}' stroke='#e3e8ef' stroke-width='1'/>";
            $svg .= "<text x='".($kiri - 6)."' y='".($yy + 3)."' font-size='9' text-anchor='end' fill='#6b7a90' font-family='DejaVu Sans'>"
                .number_format($v, $kolom === 'ndvi' ? 2 : 0, ',', '.').'</text>';
        }
        // label tahun di sumbu X
        foreach ($titik as $i => [$bulan]) {
            if ($bulan->month === 1) {
                $xx = round($x($i), 1);
                $svg .= "<line x1='{$xx}' y1='{$atas}' x2='{$xx}' y2='".($h - $bawah)."' stroke='#eef1f5' stroke-width='1'/>";
                $svg .= "<text x='{$xx}' y='".($h - 8)."' font-size='9' text-anchor='middle' fill='#6b7a90' font-family='DejaVu Sans'>{$bulan->year}</text>";
            }
        }
        // penanda bulan tumbang
        if ($tumbang) {
            $i = $titik->search(fn ($t) => $t[0]->format('Y-m') === $tumbang->format('Y-m'));
            if ($i !== false) {
                $xx = round($x($i), 1);
                $svg .= "<line x1='{$xx}' y1='{$atas}' x2='{$xx}' y2='".($h - $bawah)."' stroke='#d93a40' stroke-width='1.2' stroke-dasharray='4,3'/>";
                $svg .= "<text x='".($xx + 4)."' y='".($atas + 9)."' font-size='9' fill='#d93a40' font-family='DejaVu Sans'>tumbang</text>";
            }
        }
        // garis data; terputus pada bulan tanpa data (berawan)
        $segmen = [];
        $kini = [];
        foreach ($titik as $i => [, $v]) {
            if ($v === null) {
                if (count($kini) > 1) {
                    $segmen[] = $kini;
                }
                $kini = [];

                continue;
            }
            $kini[] = round($x($i), 1).','.round($y($v), 1);
        }
        if (count($kini) > 1) {
            $segmen[] = $kini;
        }
        foreach ($segmen as $s) {
            $svg .= "<polyline points='".implode(' ', $s)."' fill='none' stroke='{$warna}' stroke-width='1.6' stroke-linejoin='round'/>";
        }
        $svg .= "<text x='{$kiri}' y='9' font-size='9' font-weight='bold' fill='#33415c' font-family='DejaVu Sans'>{$judul}</text></svg>";

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    /** Sketsa bentuk poligon dengan skala meter (proyeksi equirectangular lokal, cukup untuk kebun beberapa hektare). */
    private function sketsaPoligon(?array $geo): ?string
    {
        if (! $geo) {
            return null;
        }
        $cincin = $geo['type'] === 'MultiPolygon' ? array_merge(...array_map(fn ($p) => $p, $geo['coordinates'])) : $geo['coordinates'];
        $semua = array_merge(...$cincin);
        $lat0 = array_sum(array_column($semua, 1)) / count($semua);
        $lng0 = array_sum(array_column($semua, 0)) / count($semua);
        $ke = fn ($c) => [($c[0] - $lng0) * 111320 * cos(deg2rad($lat0)), ($c[1] - $lat0) * 110540];
        $m = array_map($ke, $semua);
        $minX = min(array_column($m, 0));
        $maxX = max(array_column($m, 0));
        $minY = min(array_column($m, 1));
        $maxY = max(array_column($m, 1));
        $ukuran = 200;
        $tepi = 14;
        $skala = ($ukuran - 2 * $tepi) / max($maxX - $minX, $maxY - $minY, 1);
        $px = fn ($p) => round($tepi + ($p[0] - $minX) * $skala, 1).','.round($ukuran - $tepi - 14 - ($p[1] - $minY) * $skala, 1);

        $svg = "<svg xmlns='http://www.w3.org/2000/svg' width='{$ukuran}' height='{$ukuran}' viewBox='0 0 {$ukuran} {$ukuran}'>";
        $svg .= "<rect x='0.5' y='0.5' width='".($ukuran - 1)."' height='".($ukuran - 1)."' fill='#f6f8fb' stroke='#dde3ec'/>";
        foreach ($cincin as $c) {
            $svg .= "<polygon points='".implode(' ', array_map(fn ($k) => $px($ke($k)), $c))."' fill='#d9efe5' stroke='#1a9a72' stroke-width='1.6'/>";
        }
        // batang skala: 50, 100, 200, atau 500 m yang muat
        $panjang = collect([500, 200, 100, 50, 20])->first(fn ($p) => $p * $skala <= $ukuran * 0.4) ?? 20;
        $bx = $tepi;
        $by = $ukuran - 10;
        $svg .= "<line x1='{$bx}' y1='{$by}' x2='".round($bx + $panjang * $skala, 1)."' y2='{$by}' stroke='#33415c' stroke-width='2'/>";
        $svg .= "<text x='".round($bx + $panjang * $skala + 4, 1)."' y='".($by + 3)."' font-size='9' fill='#33415c' font-family='DejaVu Sans'>{$panjang} m</text>";
        // panah utara
        $svg .= "<polygon points='".($ukuran - 16).',8 '.($ukuran - 21).',22 '.($ukuran - 11).",22' fill='#33415c'/>";
        $svg .= "<text x='".($ukuran - 16)."' y='33' font-size='9' text-anchor='middle' fill='#33415c' font-family='DejaVu Sans'>U</text></svg>";

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    /** Foto dari disk publik sebagai data URI (dompdf tidak boleh membaca berkas di luar folder kerjanya). */
    private function fotoData(?string $path): ?string
    {
        if (! $path || ! Storage::disk('public')->exists($path)) {
            return null;
        }
        $mime = Storage::disk('public')->mimeType($path);
        if (! in_array($mime, ['image/jpeg', 'image/png'], true)) {
            return null;
        }

        $isi = Storage::disk('public')->get($path);
        // perkecil foto besar supaya berkas PDF tetap ringan
        $gambar = @imagecreatefromstring($isi);
        if ($gambar && imagesx($gambar) > 900) {
            $kecil = imagescale($gambar, 900);
            ob_start();
            imagejpeg($kecil, null, 80);
            $isi = ob_get_clean();
            $mime = 'image/jpeg';
        }

        return "data:{$mime};base64,".base64_encode($isi);
    }
}
