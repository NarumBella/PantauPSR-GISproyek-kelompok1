<?php

namespace App\Services;

use App\Models\TitikSurvei;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Impor data survei lapangan dari CSV (unduhan Google Sheet: File > Download > CSV) beserta fotonya.
 * Baris dengan kode yang sudah ada diperbarui, sehingga impor ulang aman. Setelah impor, PostGIS menentukan
 * kabupaten tempat titik berada dan kebun terdekat beserta jaraknya.
 */
class ImporSurvei
{
    /** Batas kasar wilayah Riau untuk menangkap salah ketik koordinat. */
    private const LAT = [-1.2, 2.6];

    private const LNG = [100.0, 104.0];

    /** Nama kolom lain yang sering dipakai, dipetakan ke nama kolom template. */
    private const ALIAS = [
        'lat' => 'latitude', 'lintang' => 'latitude',
        'lon' => 'longitude', 'lng' => 'longitude', 'long' => 'longitude', 'bujur' => 'longitude',
        'nama_foto' => 'foto', 'file_foto' => 'foto', 'gambar' => 'foto',
        'desa' => 'desa_kelurahan', 'kelurahan' => 'desa_kelurahan',
        'kabupaten' => 'kabupaten_kota', 'kota' => 'kabupaten_kota',
        'jalan' => 'nama_jalan_akses', 'nama_jalan' => 'nama_jalan_akses', 'akses' => 'nama_jalan_akses',
        'kondisi' => 'kondisi_tanaman',
        'umur' => 'perkiraan_umur_tahun', 'umur_tahun' => 'perkiraan_umur_tahun',
        'luas' => 'perkiraan_luas_ha', 'luas_ha' => 'perkiraan_luas_ha',
        'tanggal' => 'tanggal_survei',
    ];

    private const ISIAN = ['foto', 'desa_kelurahan', 'kecamatan', 'kabupaten_kota', 'nama_jalan_akses', 'surveyor', 'keterangan'];

    /**
     * @param  array<string, UploadedFile|string>  $foto  nama file => berkas unggahan atau path lokal
     * @return array{baru: int, diperbarui: int, foto: int, galat: list<array{baris: int, kode: string, pesan: string}>, peringatan: list<array{baris: int, kode: string, pesan: string}>}
     */
    public function dariCsv(string $pathCsv, array $foto = []): array
    {
        $laporan = ['baru' => 0, 'diperbarui' => 0, 'foto' => 0, 'galat' => [], 'peringatan' => []];
        [$kepala, $baris] = $this->bacaCsv($pathCsv);

        foreach (['kode', 'latitude', 'longitude'] as $wajib) {
            if (! in_array($wajib, $kepala, true)) {
                $laporan['galat'][] = ['baris' => 1, 'kode' => '-', 'pesan' => "Kolom \"$wajib\" tidak ditemukan di baris judul."];
            }
        }
        if ($laporan['galat']) {
            return $laporan;
        }

        $tersimpan = $this->simpanSemuaFoto($foto);
        $laporan['foto'] = count($tersimpan);

        DB::transaction(function () use ($kepala, $baris, $tersimpan, &$laporan) {
            foreach ($baris as $no => $sel) {
                $r = array_combine($kepala, array_pad(array_slice($sel, 0, count($kepala)), count($kepala), ''));
                if (! array_filter($r, fn ($v) => trim((string) $v) !== '')) {
                    continue; // baris kosong
                }
                $catat = function (string $jenis, string $pesan) use (&$laporan, $no, $r) {
                    $laporan[$jenis][] = ['baris' => $no, 'kode' => trim($r['kode']) ?: '-', 'pesan' => $pesan];
                };

                $kode = trim($r['kode']);
                $lat = $this->angka($r['latitude']);
                $lng = $this->angka($r['longitude']);
                if ($kode === '') {
                    $catat('galat', 'Kode kosong.');

                    continue;
                }
                if ($lat === null || $lng === null) {
                    $catat('galat', 'Latitude atau longitude kosong atau bukan angka desimal.');

                    continue;
                }
                // latitude dan longitude tertukar adalah kesalahan paling umum
                if ($this->dalam($lng, self::LAT) && $this->dalam($lat, self::LNG)) {
                    [$lat, $lng] = [$lng, $lat];
                    $catat('peringatan', 'Latitude dan longitude tertukar, sudah dibalik otomatis.');
                }
                if (! $this->dalam($lat, self::LAT) || ! $this->dalam($lng, self::LNG)) {
                    $catat('galat', "Koordinat ($lat, $lng) berada di luar wilayah Riau.");

                    continue;
                }

                $data = [];
                foreach (self::ISIAN as $k) {
                    $data[$k] = isset($r[$k]) && trim($r[$k]) !== '' ? trim($r[$k]) : null;
                }
                $data['kondisi_tanaman'] = $this->kondisi($r['kondisi_tanaman'] ?? '');
                if (($r['kondisi_tanaman'] ?? '') !== '' && ! $data['kondisi_tanaman']) {
                    $catat('peringatan', "Kondisi \"{$r['kondisi_tanaman']}\" tidak dikenal; pilihan: ".implode(', ', TitikSurvei::KONDISI).'.');
                }
                $data['perkiraan_umur_tahun'] = $this->angka($r['perkiraan_umur_tahun'] ?? '');
                $data['perkiraan_luas_ha'] = $this->angka($r['perkiraan_luas_ha'] ?? '');
                $data['tanggal_survei'] = $this->tanggal($r['tanggal_survei'] ?? '');
                if (($r['tanggal_survei'] ?? '') !== '' && ! $data['tanggal_survei']) {
                    $catat('peringatan', "Tanggal \"{$r['tanggal_survei']}\" tidak terbaca; gunakan format YYYY-MM-DD.");
                }

                $ada = TitikSurvei::where('kode', $kode)->first();
                $namaFoto = $data['foto'] ? Str::lower(basename($data['foto'])) : null;
                if ($namaFoto && isset($tersimpan[$namaFoto])) {
                    $data['foto_path'] = $tersimpan[$namaFoto];
                } elseif ($namaFoto && ! $ada?->foto_path) {
                    $catat('peringatan', "Foto \"{$data['foto']}\" belum diunggah.");
                } elseif (! $namaFoto) {
                    $catat('peringatan', 'Kolom foto kosong.');
                }

                // koordinat sudah divalidasi sebagai angka, aman ditulis langsung ke ekspresi geometri
                $titik = DB::raw(sprintf('ST_SetSRID(ST_MakePoint(%.7F, %.7F), 4326)', $lng, $lat));
                if ($ada) {
                    $ada->fill($data)->save();
                    DB::table('titik_survei')->where('id', $ada->id)->update(['geom' => $titik]);
                    $laporan['diperbarui']++;
                } else {
                    DB::table('titik_survei')->insert($data + ['kode' => $kode, 'geom' => $titik, 'created_at' => now(), 'updated_at' => now()]);
                    $laporan['baru']++;
                }
            }
        });

        $this->analisis();

        return $laporan;
    }

    /**
     * Unggah foto susulan: simpan lalu tautkan ke titik survei yang kolom fotonya sama dengan nama file.
     *
     * @param  array<string, UploadedFile|string>  $foto
     * @return array{tersimpan: int, tertaut: int, tanpa_pasangan: list<string>}
     */
    public function tautkanFoto(array $foto): array
    {
        $tersimpan = $this->simpanSemuaFoto($foto);
        $tertaut = 0;
        $tanpa = [];
        foreach ($tersimpan as $nama => $path) {
            $n = TitikSurvei::whereRaw('LOWER(foto) = ?', [$nama])->update(['foto_path' => $path]);
            $n ? $tertaut += $n : $tanpa[] = $nama;
        }

        return ['tersimpan' => count($tersimpan), 'tertaut' => $tertaut, 'tanpa_pasangan' => $tanpa];
    }

    /** Kabupaten tempat titik berada dan kebun terdekat (pencarian KNN memakai indeks GIST). */
    public function analisis(): void
    {
        DB::update("
            UPDATE titik_survei t SET
                kabupaten_terdeteksi = (SELECT w.nama FROM lapisan_referensi w
                                        WHERE w.jenis = 'kabupaten' AND ST_Contains(w.geom, t.geom) LIMIT 1),
                kebun_terdekat_id = d.id,
                jarak_kebun_m = d.jarak
            FROM (
                SELECT t2.id AS titik_id, k.id, ROUND(ST_Distance(k.geom::geography, t2.geom::geography)) AS jarak
                FROM titik_survei t2
                CROSS JOIN LATERAL (SELECT id, geom FROM kebun ORDER BY kebun.geom <-> t2.geom LIMIT 1) k
            ) d
            WHERE d.titik_id = t.id");
    }

    /** @return array{0: list<string>, 1: array<int, list<string>>} kepala ternormalisasi dan baris data (kunci = nomor baris di berkas) */
    private function bacaCsv(string $path): array
    {
        $isi = file_get_contents($path);
        $isi = preg_replace('/^\xEF\xBB\xBF/', '', $isi); // BOM dari Excel
        $baris1 = strtok($isi, "\n");
        // CSV dari Excel berbahasa Indonesia memakai titik koma
        $pemisah = collect([',', ';', "\t"])->sortByDesc(fn ($p) => substr_count($baris1, $p))->first();

        $f = fopen('php://memory', 'r+');
        fwrite($f, $isi);
        rewind($f);
        $kepala = array_map(fn ($k) => $this->namaKolom($k), fgetcsv($f, 0, $pemisah, '"', '') ?: []);
        $baris = [];
        $no = 1;
        while (($sel = fgetcsv($f, 0, $pemisah, '"', '')) !== false) {
            $baris[++$no] = $sel;
        }
        fclose($f);

        return [$kepala, $baris];
    }

    private function namaKolom(string $k): string
    {
        $k = Str::of($k)->lower()->trim()->replaceMatches('/[^a-z0-9]+/', '_')->trim('_')->toString();

        return self::ALIAS[$k] ?? $k;
    }

    /** Angka desimal dengan titik atau koma (Google Sheets berbahasa Indonesia mengekspor 0,364215). */
    private function angka(?string $v): ?float
    {
        $v = str_replace(' ', '', trim((string) $v));
        if ($v === '') {
            return null;
        }
        if (str_contains($v, ',') && ! str_contains($v, '.')) {
            $v = str_replace(',', '.', $v);
        }

        return is_numeric($v) ? (float) $v : null;
    }

    private function dalam(float $v, array $rentang): bool
    {
        return $v >= $rentang[0] && $v <= $rentang[1];
    }

    private function kondisi(string $v): ?string
    {
        $v = Str::lower(trim($v));
        $sinonim = ['tua' => 'Sawit tua', 'sawit tua' => 'Sawit tua', 'tumbang' => 'Tumbang', 'sudah tumbang' => 'Tumbang',
            'tumbang dan chipping' => 'Tumbang', 'land clearing' => 'Land clearing', 'lc' => 'Land clearing',
            'baru tanam' => 'Baru tanam', 'tanam' => 'Baru tanam', 'tbm' => 'TBM', 'sawit muda' => 'TBM',
            'sawit produktif (tm)' => 'Sawit produktif (TM)', 'sawit produktif' => 'Sawit produktif (TM)', 'tm' => 'Sawit produktif (TM)'];

        return $sinonim[$v] ?? null;
    }

    private function tanggal(string $v): ?string
    {
        $v = trim($v);
        if ($v === '') {
            return null;
        }
        // tanggal Indonesia ditulis hari/bulan/tahun; format diuji bolak-balik agar 31/02 tidak lolos
        foreach (['Y-m-d', 'Y/m/d', 'd/m/Y', 'j/n/Y', 'd-m-Y', 'j-n-Y'] as $format) {
            try {
                $t = Carbon::createFromFormat('!'.$format, $v);
                if ($t->format($format) === $v) {
                    return $t->toDateString();
                }
            } catch (\Throwable) {
                // coba format berikutnya
            }
        }

        return null;
    }

    /**
     * @param  array<string, UploadedFile|string>  $foto
     * @return array<string, string> nama file (huruf kecil) => path di disk public
     */
    private function simpanSemuaFoto(array $foto): array
    {
        $hasil = [];
        foreach ($foto as $nama => $berkas) {
            $nama = Str::lower(basename($nama));
            $tujuan = 'survei/'.$nama;
            if ($berkas instanceof UploadedFile) {
                Storage::disk('public')->putFileAs('survei', $berkas, $nama);
            } else {
                Storage::disk('public')->put($tujuan, file_get_contents($berkas));
            }
            $hasil[$nama] = $tujuan;
        }

        return $hasil;
    }
}
