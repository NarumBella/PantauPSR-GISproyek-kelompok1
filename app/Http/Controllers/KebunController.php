<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Models\Koperasi;
use App\Services\AnalisisSpasial;
use App\Services\DeteksiStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class KebunController extends Controller
{
    /** 21 kecamatan di Kabupaten Kampar (BPS). */
    public const KECAMATAN = [
        'Bangkinang', 'Bangkinang Kota', 'Gunung Sahilan', 'Kampar', 'Kampar Kiri', 'Kampar Kiri Hilir', 'Kampar Kiri Hulu',
        'Kampar Kiri Tengah', 'Kampar Timur', 'Kampar Utara', 'Koto Kampar Hulu', 'Kuok', 'Perhentian Raja', 'Rumbio Jaya',
        'Salo', 'Siak Hulu', 'Tambang', 'Tapung', 'Tapung Hilir', 'Tapung Hulu', 'XIII Koto Kampar',
    ];

    /** Batas luas satu poligon kebun (ha). PSR membiayai paling luas 4 ha per pekebun; satu poligon bisa memuat beberapa pekebun. */
    public const LUAS_MIN_HA = 0.1;

    public const LUAS_MAKS_HA = 50;

    public function index(Request $request): Response
    {
        return Inertia::render('kebun/index', [
            'kebun' => Kebun::terlihatOleh($request->user())->with('koperasi:id,nama')->orderBy('kode')->get(),
        ]);
    }

    /** Detail kebun untuk panel peta: atribut, deret waktu NDVI/VH, dan riwayat laporan. */
    public function show(Request $request, Kebun $kebun): JsonResponse
    {
        abort_if($request->user()->punyaPeran('koperasi') && $kebun->koperasi_id !== $request->user()->koperasi_id, 403);

        return response()->json([
            'kebun' => $kebun->load('koperasi:id,nama'),
            'deret' => $kebun->deretWaktu()->get(['bulan', 'ndvi', 'vh_db']),
            'laporan' => $kebun->laporan()->with('pengaju:id,name', 'verifikator:id,name')->get(),
        ]);
    }

    /**
     * Cek poligon hasil digitasi sebelum disimpan: valid, di dalam Kampar, tidak tumpang tindih,
     * luas wajar, ditambah pratinjau overlay kawasan hutan dan jarak ke sungai.
     */
    public function cekPoligon(Request $request, AnalisisSpasial $spasial): JsonResponse
    {
        $v = $request->validate(['geometri' => 'required|array', 'abaikan' => 'nullable|integer']);

        return response()->json($this->periksa($spasial, $v['geometri'], $v['abaikan'] ?? null));
    }

    /** Simpan kebun baru hasil digitasi (admin untuk semua koperasi, koperasi untuk dirinya sendiri). */
    public function store(Request $request, AnalisisSpasial $spasial, DeteksiStatus $deteksi): RedirectResponse
    {
        $user = $request->user();
        $v = $request->validate([
            'geometri' => 'required|array',
            'pemilik' => 'required|string|max:120',
            'kecamatan' => 'required|in:'.implode(',', self::KECAMATAN),
            'desa' => 'nullable|string|max:120',
            'koperasi_id' => $user->punyaPeran('admin') ? 'required|exists:koperasi,id' : 'nullable',
        ]);
        $this->wajibLolos($this->periksa($spasial, $v['geometri']));

        $kebun = DB::transaction(function () use ($v, $user) {
            $id = DB::table('kebun')->insertGetId([
                'kode' => $this->kodeBaru(),
                'koperasi_id' => $user->punyaPeran('admin') ? $v['koperasi_id'] : $user->koperasi_id,
                'pemilik' => $v['pemilik'],
                'kecamatan' => $v['kecamatan'],
                'desa' => $v['desa'] ?? null,
                'sumber_data' => 'Digitasi di Pantau PSR oleh '.$user->name,
                'geom' => DB::raw('ST_SetSRID(ST_GeomFromGeoJSON('.DB::getPdo()->quote(json_encode($v['geometri'])).'), 4326)'),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return Kebun::findOrFail($id);
        });
        $spasial->perbarui($kebun->id);
        $deteksi->perbarui($kebun->refresh());

        $luas = number_format($kebun->refresh()->luas_ha, 2, ',', '.');

        return to_route('peta', ['kebun' => $kebun->id])->with('pesan', "Kebun {$kebun->kode} tersimpan ($luas ha). Deret citra Sentinel akan diambil pada pembaruan citra berikutnya.");
    }

    /** Ubah batas kebun yang sudah ada. */
    public function ubahGeometri(Request $request, Kebun $kebun, AnalisisSpasial $spasial): RedirectResponse
    {
        $user = $request->user();
        abort_if($user->punyaPeran('koperasi') && $kebun->koperasi_id !== $user->koperasi_id, 403);
        $v = $request->validate(['geometri' => 'required|array']);
        $this->wajibLolos($this->periksa($spasial, $v['geometri'], $kebun->id));

        DB::table('kebun')->where('id', $kebun->id)->update([
            'geom' => DB::raw('ST_SetSRID(ST_GeomFromGeoJSON('.DB::getPdo()->quote(json_encode($v['geometri'])).'), 4326)'),
            'updated_at' => now(),
        ]);
        $spasial->perbarui($kebun->id);

        $luas = number_format($kebun->refresh()->luas_ha, 2, ',', '.');

        return to_route('peta', ['kebun' => $kebun->id])->with('pesan', "Batas kebun {$kebun->kode} diperbarui ($luas ha).");
    }

    /** @return array{valid: bool, luas_ha: float, di_kampar: bool, tumpang_tindih: ?string, di_kawasan_hutan: bool, jarak_sungai_m: ?int, masalah: list<string>} */
    private function periksa(AnalisisSpasial $spasial, array $geometri, ?int $abaikan = null): array
    {
        if (($geometri['type'] ?? null) !== 'Polygon') {
            return ['valid' => false, 'luas_ha' => 0, 'di_kampar' => false, 'tumpang_tindih' => null, 'di_kawasan_hutan' => false,
                'jarak_sungai_m' => null, 'masalah' => ['Geometri harus berupa satu poligon.']];
        }
        $json = json_encode($geometri);
        $hasil = $spasial->validasiPoligon($json, $abaikan);
        $hasil['luas_ha'] = (float) $hasil['luas_ha'];
        $tambahan = DB::selectOne("
            WITH p AS (SELECT ST_SetSRID(ST_GeomFromGeoJSON(?), 4326) AS geom)
            SELECT EXISTS (SELECT 1 FROM lapisan_referensi h, p WHERE h.jenis = 'hutan' AND ST_Intersects(h.geom, p.geom)) AS di_kawasan_hutan,
                   (SELECT ROUND(MIN(ST_Distance(s.geom::geography, p.geom::geography))) FROM lapisan_referensi s, p WHERE s.jenis = 'sungai') AS jarak_sungai_m",
            [$json]);
        $hasil['di_kawasan_hutan'] = (bool) $tambahan->di_kawasan_hutan;
        $hasil['jarak_sungai_m'] = $tambahan->jarak_sungai_m === null ? null : (int) $tambahan->jarak_sungai_m;

        $masalah = [];
        if (! $hasil['valid']) {
            $masalah[] = 'Garis tepi poligon saling memotong. Gambar ulang tanpa garis bersilangan.';
        }
        if (! $hasil['di_kampar']) {
            $masalah[] = 'Poligon harus seluruhnya berada di dalam Kabupaten Kampar.';
        }
        if ($hasil['tumpang_tindih']) {
            $masalah[] = "Poligon tumpang tindih dengan kebun {$hasil['tumpang_tindih']}.";
        }
        if ($hasil['luas_ha'] < self::LUAS_MIN_HA || $hasil['luas_ha'] > self::LUAS_MAKS_HA) {
            $masalah[] = 'Luas harus antara '.self::LUAS_MIN_HA.' dan '.self::LUAS_MAKS_HA." ha (sekarang {$hasil['luas_ha']} ha).";
        }
        $hasil['masalah'] = $masalah;

        return $hasil;
    }

    private function wajibLolos(array $hasil): void
    {
        if ($hasil['masalah']) {
            throw ValidationException::withMessages(['geometri' => implode(' ', $hasil['masalah'])]);
        }
    }

    /** Kode kebun hasil digitasi: D01, D02, ... (S01 sampai S30 dipakai kebun hasil survei). */
    private function kodeBaru(): string
    {
        $terakhir = Kebun::where('kode', 'like', 'D%')->pluck('kode')->map(fn ($k) => (int) substr($k, 1))->max() ?? 0;

        return sprintf('D%02d', $terakhir + 1);
    }

    /** Pilihan untuk formulir kebun baru. */
    public static function pilihan(): array
    {
        return ['kecamatan' => self::KECAMATAN, 'koperasi' => Koperasi::orderBy('nama')->get(['id', 'nama'])];
    }
}
