<?php

namespace App\Services;

use Anthropic\Beta\Messages\BetaToolUseBlock;
use Anthropic\Client;
use App\Models\Kebun;
use App\Models\LaporanKemajuan;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * AI agent tanya-jawab untuk petugas, admin, dan koperasi. Model bahasa hanya merangkai jawaban;
 * semua angka berasal dari tool yang menghitung pasti di PostGIS, dibatasi hak akses pengguna.
 */
class AsistenPsr
{
    public const MODEL = 'claude-opus-5-5';

    private const MAKS_PUTARAN = 8;

    private const SISTEM = <<<'TEKS'
Anda adalah asisten Pantau PSR, sistem informasi geografis pemantauan Peremajaan Sawit Rakyat (PSR) di Kabupaten Kampar, Riau.
Pengguna adalah petugas verifikasi Dinas, admin BPDP, atau pengurus koperasi. Jawab dalam bahasa Indonesia yang ringkas dan jelas.

Aturan:
- Setiap angka, kode kebun, tanggal, dan status yang Anda sebut harus berasal dari hasil tool pada percakapan ini. Jangan menebak atau mengarang data.
- Bila tool tidak memberi data yang ditanyakan, katakan terus terang bahwa datanya tidak ada di sistem.
- Status citra: "tua" berarti belum ditumbang (NDVI stabil tinggi), "tumbang" berarti penumbangan terdeteksi, "tumbuh" berarti tumbang lalu vegetasi tumbuh kembali, "kurang" berarti citra tidak cukup.
- Hasil verifikasi klaim: "ok" sesuai, "cek" perlu dicek, "bad" tidak sesuai, null berarti koperasi belum melapor.
- Deteksi tumbang memakai NDVI Sentinel-2 yang dikonfirmasi NDVI bulan berikutnya atau penurunan VH Sentinel-1; bulan berkabut asap dikecualikan.
- Kebun di sistem adalah kebun sawit rakyat yang dipantau dari survei citra, BUKAN daftar peserta PSR resmi. Jangan menyebut kebun mana pun sebagai peserta PSR. Kebun tua (sekitar 25 tahun ke atas) boleh disebut calon peremajaan; kebun yang terdeteksi tumbang lalu tumbuh kembali boleh disebut dugaan sudah diremajakan.
- Pemilik kebun dan klaim tahap belum tersedia dari data resmi Disbun (pemilik tertulis "Belum diketahui"); koperasi di sistem adalah data contoh.
- Anda membantu memprioritaskan pemeriksaan; keputusan tetap di tangan petugas. Bila relevan, sarankan kebun yang layak dikunjungi beserta alasannya.
- Gunakan daftar atau tabel singkat bila membandingkan beberapa kebun.
TEKS;

    /** Batas panjang hasil tool yang disimpan di log (karakter). */
    public const MAKS_HASIL_LOG = 6000;

    /**
     * Jejak pertanyaan terakhir untuk log audit. Tetap terisi walau terjadi galat di tengah jalan,
     * sehingga controller bisa mencatat tool yang sempat dipanggil.
     *
     * @var array{langkah: list<array<string, mixed>>, model: ?string, putaran: int, token_masuk: int, token_keluar: int, token_cache: int, status: ?string}
     */
    public array $jejak = [];

    public function __construct(private ?Client $client = null) {}

    /**
     * @param  list<array{role: string, teks: string}>  $riwayat  percakapan sebelumnya (teks saja)
     * @return array{jawaban: string, langkah: list<array{tool: string, input: array<string, mixed>}>}
     */
    public function tanya(User $user, array $riwayat, string $pertanyaan): array
    {
        $client = $this->client ??= new Client(apiKey: config('services.anthropic.key') ?: null);
        $messages = array_map(fn ($m) => ['role' => $m['role'] === 'assistant' ? 'assistant' : 'user', 'content' => $m['teks']], $riwayat);
        $messages[] = ['role' => 'user', 'content' => $pertanyaan];
        $langkah = [];
        $this->jejak = ['langkah' => [], 'model' => null, 'putaran' => 0, 'token_masuk' => 0, 'token_keluar' => 0, 'token_cache' => 0, 'status' => null];

        for ($putaran = 0; $putaran < self::MAKS_PUTARAN; $putaran++) {
            $respons = $client->beta->messages->create(
                model: self::MODEL,
                maxTokens: 16000,
                system: [['type' => 'text', 'text' => self::SISTEM, 'cacheControl' => ['type' => 'ephemeral']]],
                messages: $messages,
                tools: self::tools(),
                outputConfig: ['effort' => 'low'],
                // fallback server-side: bila model menolak karena kebijakan, server mencoba model cadangan
                fallbacks: 'default',
                betas: ['server-side-fallback-2026-07-01'],
            );

            $this->jejak['putaran']++;
            $this->jejak['model'] = $respons->model;
            $this->jejak['token_masuk'] += $respons->usage->inputTokens;
            $this->jejak['token_keluar'] += $respons->usage->outputTokens;
            $this->jejak['token_cache'] += $respons->usage->cacheReadInputTokens ?? 0;

            if ($respons->stopReason === 'refusal') {
                $this->jejak['status'] = 'ditolak';

                return ['jawaban' => 'Maaf, pertanyaan ini tidak bisa dijawab oleh asisten.', 'langkah' => $langkah];
            }
            if ($respons->stopReason !== 'tool_use') {
                $teks = '';
                foreach ($respons->content as $blok) {
                    if ($blok->type === 'text') {
                        $teks .= $blok->text;
                    }
                }

                $this->jejak['status'] = 'selesai';

                return ['jawaban' => trim($teks) ?: 'Maaf, asisten tidak menghasilkan jawaban.', 'langkah' => $langkah];
            }

            $hasilTool = [];
            foreach ($respons->content as $blok) {
                if ($blok instanceof BetaToolUseBlock) {
                    $langkah[] = ['tool' => $blok->name, 'input' => $blok->input];
                    try {
                        $isi = json_encode($this->jalankan($user, $blok->name, $blok->input), JSON_UNESCAPED_UNICODE);
                        $hasilTool[] = ['type' => 'tool_result', 'toolUseID' => $blok->id, 'content' => $isi];
                        $galat = false;
                    } catch (\Throwable $e) {
                        report($e);
                        $isi = 'Galat: '.$e->getMessage();
                        $hasilTool[] = ['type' => 'tool_result', 'toolUseID' => $blok->id, 'content' => $isi, 'isError' => true];
                        $galat = true;
                    }
                    // hasil tool ikut dicatat: angka di jawaban bisa dicocokkan dengan keluaran tool saat audit
                    $this->jejak['langkah'][] = [
                        'tool' => $blok->name,
                        'input' => $blok->input,
                        'hasil' => mb_strlen($isi) > self::MAKS_HASIL_LOG ? mb_substr($isi, 0, self::MAKS_HASIL_LOG).' …(dipotong)' : $isi,
                        'galat' => $galat,
                    ];
                }
            }
            $messages[] = ['role' => 'assistant', 'content' => $respons->content];
            $messages[] = ['role' => 'user', 'content' => $hasilTool];
        }

        $this->jejak['status'] = 'batas_putaran';

        return ['jawaban' => 'Maaf, pertanyaan ini butuh terlalu banyak langkah. Coba persempit pertanyaannya.', 'langkah' => $langkah];
    }

    /** Jalankan satu tool. Semua kueri dibatasi kebun yang boleh dilihat pengguna. */
    public function jalankan(User $user, string $nama, array $input): array
    {
        $kebun = fn () => Kebun::terlihatOleh($user);

        return match ($nama) {
            'ringkasan_pemantauan' => $this->ringkasan($user, $kebun()),
            'cari_kebun' => $this->cari($kebun(), $input),
            'detail_kebun' => $this->detail($kebun(), (string) ($input['kode'] ?? '')),
            'kebun_dalam_radius' => $this->radius($kebun(), $input),
            'antrean_laporan' => $this->antrean($user, $input),
            default => ['galat' => "Tool $nama tidak dikenal."],
        };
    }

    private function ringkasan(User $user, $q): array
    {
        $semua = $q->get(['id', 'kode', 'kecamatan', 'luas_ha', 'status_citra', 'bulan_tumbang', 'hasil_verifikasi', 'kondisi_survei']);

        return [
            'jumlah_kebun' => $semua->count(),
            'total_luas_ha' => round($semua->sum('luas_ha'), 2),
            'per_status_citra' => $semua->countBy('status_citra'),
            'per_hasil_verifikasi' => $semua->countBy(fn ($k) => $k->hasil_verifikasi ?? 'belum_dilaporkan'),
            'per_kondisi_survei' => $semua->countBy('kondisi_survei'),
            'per_kecamatan' => $semua->countBy('kecamatan')->sortDesc(),
            'kebun_terdeteksi_tumbang' => $semua->whereNotNull('bulan_tumbang')->map(fn ($k) => [
                'kode' => $k->kode, 'kecamatan' => $k->kecamatan, 'bulan_tumbang' => $k->bulan_tumbang?->format('Y-m'), 'status_citra' => $k->status_citra,
            ])->values(),
            'laporan_menunggu_verifikasi' => LaporanKemajuan::where('status', 'diajukan')
                ->whereIn('kebun_id', $semua->pluck('id'))->count(),
        ];
    }

    private function cari($q, array $in): array
    {
        foreach (['kecamatan', 'status_citra', 'hasil_verifikasi', 'kondisi_survei'] as $f) {
            if (! empty($in[$f])) {
                $f === 'hasil_verifikasi' && $in[$f] === 'belum_dilaporkan'
                    ? $q->whereNull('hasil_verifikasi')
                    : $q->whereRaw("LOWER($f) = LOWER(?)", [$in[$f]]);
            }
        }
        $hasil = $q->with('koperasi:id,nama')->orderBy('kode')->limit(min(50, (int) ($in['batas'] ?? 30)))->get();

        return ['jumlah' => $hasil->count(), 'kebun' => $hasil->map(fn ($k) => [
            'kode' => $k->kode, 'kecamatan' => $k->kecamatan, 'desa' => $k->desa, 'koperasi' => $k->koperasi?->nama,
            'luas_ha' => $k->luas_ha, 'kondisi_survei' => $k->kondisi_survei, 'tahun_tanam_peta' => $k->tahun_tanam,
            'status_citra' => $k->status_citra, 'bulan_tumbang' => $k->bulan_tumbang?->format('Y-m'),
            'tahap_klaim' => $k->tahap_klaim, 'hasil_verifikasi' => $k->hasil_verifikasi,
            'di_kawasan_hutan' => $k->di_kawasan_hutan, 'di_buffer_sungai' => $k->di_buffer_sungai,
        ])->values()];
    }

    private function detail($q, string $kode): array
    {
        $k = $q->with('koperasi:id,nama')->whereRaw('UPPER(kebun.kode) = ?', [strtoupper(trim($kode))])->first();
        if (! $k) {
            return ['galat' => "Kebun $kode tidak ditemukan atau tidak boleh dilihat pengguna ini."];
        }
        $deret = $k->deretWaktu()->get(['bulan', 'ndvi', 'vh_db']);
        $ndvi = $deret->whereNotNull('ndvi');
        $akhir12 = $deret->slice(-12)->whereNotNull('ndvi')->pluck('ndvi');

        return [
            'kode' => $k->kode, 'pemilik' => $k->pemilik, 'kecamatan' => $k->kecamatan, 'desa' => $k->desa,
            'koperasi' => $k->koperasi?->nama, 'luas_ha' => $k->luas_ha, 'tahun_tanam_peta' => $k->tahun_tanam,
            'kondisi_survei' => $k->kondisi_survei, 'sumber_data' => $k->sumber_data,
            'status_citra' => $k->status_citra, 'bulan_tumbang' => $k->bulan_tumbang?->format('Y-m'), 'sumber_deteksi' => $k->sumber_deteksi,
            'tahap_klaim' => $k->tahap_klaim, 'tanggal_klaim' => $k->tanggal_klaim?->format('Y-m'),
            'hasil_verifikasi' => $k->hasil_verifikasi, 'alasan_verifikasi' => $k->alasan_verifikasi,
            'di_kawasan_hutan' => $k->di_kawasan_hutan, 'di_buffer_sungai' => $k->di_buffer_sungai, 'jarak_sungai_m' => $k->jarak_sungai_m,
            'deret_citra' => [
                'periode' => $deret->isEmpty() ? null : $deret->first()->bulan->format('Y-m').' sampai '.$deret->last()->bulan->format('Y-m'),
                'bulan_dengan_ndvi' => $ndvi->count(),
                'bulan_berawan' => $deret->count() - $ndvi->count(),
                'ndvi_min' => $ndvi->isEmpty() ? null : ['nilai' => $ndvi->min('ndvi'), 'bulan' => $ndvi->sortBy('ndvi')->first()->bulan->format('Y-m')],
                'ndvi_rata_12_bulan_terakhir' => $akhir12->isEmpty() ? null : round($akhir12->avg(), 3),
                'vh_rata_db' => $deret->whereNotNull('vh_db')->isEmpty() ? null : round($deret->whereNotNull('vh_db')->avg('vh_db'), 2),
            ],
            'laporan' => $k->laporan()->get(['tahap', 'bulan_selesai', 'status', 'hasil_cek_citra', 'foto_geotag', 'foto_jarak_m'])
                ->map(fn ($l) => ['tahap' => $l->tahap, 'bulan_selesai' => $l->bulan_selesai?->format('Y-m'), 'status' => $l->status,
                    'hasil_cek_citra' => $l->hasil_cek_citra, 'foto_geotag' => $l->foto_geotag, 'foto_jarak_m' => $l->foto_jarak_m]),
        ];
    }

    private function radius($q, array $in): array
    {
        $km = max(0.1, min(50, (float) ($in['radius_km'] ?? 5)));
        if (! empty($in['kode'])) {
            $pusat = DB::selectOne('SELECT ST_Y(ST_Centroid(geom)) AS lat, ST_X(ST_Centroid(geom)) AS lng FROM kebun WHERE UPPER(kode) = ?', [strtoupper($in['kode'])]);
            if (! $pusat) {
                return ['galat' => "Kebun {$in['kode']} tidak ditemukan."];
            }
            [$lat, $lng] = [(float) $pusat->lat, (float) $pusat->lng];
        } elseif (isset($in['lat'], $in['lng'])) {
            [$lat, $lng] = [(float) $in['lat'], (float) $in['lng']];
        } else {
            return ['galat' => 'Isi kode kebun pusat atau lat dan lng.'];
        }
        $titik = 'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography';
        $hasil = $q->select('kebun.kode', 'kebun.kecamatan', 'kebun.luas_ha', 'kebun.status_citra', 'kebun.hasil_verifikasi')
            ->selectRaw("ROUND(ST_Distance(kebun.geom::geography, $titik)) AS jarak_m", [$lng, $lat])
            ->whereRaw("ST_DWithin(kebun.geom::geography, $titik, ?)", [$lng, $lat, $km * 1000])
            ->when(! empty($in['kode']), fn ($x) => $x->whereRaw('UPPER(kebun.kode) <> ?', [strtoupper($in['kode'])]))
            ->orderBy('jarak_m')->get();

        return ['pusat' => ['lat' => $lat, 'lng' => $lng], 'radius_km' => $km, 'jumlah' => $hasil->count(),
            'total_luas_ha' => round($hasil->sum('luas_ha'), 2), 'kebun' => $hasil];
    }

    private function antrean(User $user, array $in): array
    {
        $laporan = LaporanKemajuan::with('kebun:id,kode,kecamatan')
            ->when($user->punyaPeran('koperasi'), fn ($q) => $q->whereHas('kebun', fn ($k) => $k->where('koperasi_id', $user->koperasi_id)))
            ->where('status', $in['status'] ?? 'diajukan')->latest()->limit(30)->get();

        return ['jumlah' => $laporan->count(), 'laporan' => $laporan->map(fn ($l) => [
            'kebun' => $l->kebun?->kode, 'kecamatan' => $l->kebun?->kecamatan, 'tahap' => $l->tahap,
            'bulan_selesai' => $l->bulan_selesai?->format('Y-m'), 'diajukan' => $l->created_at?->format('Y-m-d'),
            'hasil_cek_citra' => $l->hasil_cek_citra, 'alasan' => $l->alasan_cek_citra, 'foto_geotag' => $l->foto_geotag,
        ])];
    }

    /** Definisi tool untuk model; properti kosong harus objek JSON {}, bukan array []. */
    private static function tools(): array
    {
        return [
            [
                'name' => 'ringkasan_pemantauan',
                'description' => 'Ringkasan seluruh kebun yang boleh dilihat pengguna: jumlah, total luas, sebaran status citra, hasil verifikasi klaim, kondisi survei, per kecamatan, daftar kebun yang terdeteksi tumbang, dan jumlah laporan menunggu verifikasi. Pakai untuk pertanyaan umum atau gambaran keseluruhan.',
                'inputSchema' => ['type' => 'object', 'properties' => (object) []],
            ],
            [
                'name' => 'cari_kebun',
                'description' => 'Daftar kebun dengan filter opsional. Pakai untuk pertanyaan seperti "kebun mana saja di Tapung" atau "kebun yang klaimnya tidak sesuai".',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'kecamatan' => ['type' => 'string', 'description' => 'Nama kecamatan, misalnya Tapung'],
                        'status_citra' => ['type' => 'string', 'enum' => ['tua', 'tumbang', 'tumbuh', 'kurang']],
                        'hasil_verifikasi' => ['type' => 'string', 'enum' => ['ok', 'cek', 'bad', 'belum_dilaporkan']],
                        'kondisi_survei' => ['type' => 'string', 'description' => 'Sawit tua, Sawit produktif (TM), atau TBM'],
                        'batas' => ['type' => 'integer', 'description' => 'Jumlah maksimum hasil, bawaan 30, paling banyak 50'],
                    ],
                ],
            ],
            [
                'name' => 'detail_kebun',
                'description' => 'Detail satu kebun berdasarkan kode (misalnya S21 atau D01): atribut, status citra dan bulan tumbang, hasil verifikasi beserta alasannya, analisis spasial (kawasan hutan, buffer sungai), ringkasan deret NDVI/VH, dan riwayat laporan.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => ['kode' => ['type' => 'string', 'description' => 'Kode kebun, misalnya S21']],
                    'required' => ['kode'],
                ],
            ],
            [
                'name' => 'kebun_dalam_radius',
                'description' => 'Kebun dalam radius tertentu (km) dari sebuah kebun atau titik koordinat, diurutkan dari yang terdekat (PostGIS ST_DWithin). Pakai untuk merencanakan rute kunjungan lapangan.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => [
                        'kode' => ['type' => 'string', 'description' => 'Kode kebun pusat'],
                        'lat' => ['type' => 'number'],
                        'lng' => ['type' => 'number'],
                        'radius_km' => ['type' => 'number', 'description' => 'Radius dalam km, 0,1 sampai 50'],
                    ],
                    'required' => ['radius_km'],
                ],
            ],
            [
                'name' => 'antrean_laporan',
                'description' => 'Laporan kemajuan tahap dari koperasi beserta hasil cek citra otomatis dan status geotag foto. Bawaan: laporan yang menunggu verifikasi.',
                'inputSchema' => [
                    'type' => 'object',
                    'properties' => ['status' => ['type' => 'string', 'enum' => ['diajukan', 'disetujui', 'ditolak', 'kunjungan']]],
                ],
            ],
        ];
    }
}
