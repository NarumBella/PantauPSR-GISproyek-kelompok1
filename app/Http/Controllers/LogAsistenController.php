<?php

namespace App\Http\Controllers;

use App\Models\LogAsisten;
use App\Services\LaporanKebun;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/** Halaman audit asisten AI (admin): statistik, uji konsistensi pertanyaan berulang, dan daftar log. */
class LogAsistenController extends Controller
{
    public function index(Request $request): Response
    {
        $filter = $request->validate([
            'status' => 'nullable|in:selesai,ditolak,batas_putaran,galat',
            'cari' => 'nullable|string|max:200',
            'kunci' => 'nullable|string|size:32',
        ]);

        return Inertia::render('asisten/log', [
            'log' => $this->kueri($filter)->with('user:id,name')->latest('created_at')->latest('id')->paginate(20)->withQueryString(),
            'filter' => (object) $filter,
            'statistik' => $this->statistik(),
            'ulangan' => $this->ulangan(),
        ]);
    }

    public function ekspor(Request $request, LaporanKebun $csv): HttpResponse
    {
        $filter = $request->validate(['status' => 'nullable|string', 'cari' => 'nullable|string|max:200', 'kunci' => 'nullable|string|size:32']);
        $baris = $this->kueri($filter)->with('user:id,name')->orderBy('id')->get()->map(fn (LogAsisten $l) => [
            'waktu' => $l->created_at->timezone('Asia/Jakarta')->format('Y-m-d H:i:s'),
            'pengguna' => $l->user?->name,
            'peran' => $l->peran,
            'pertanyaan' => $l->pertanyaan,
            'status' => $l->status,
            'tool' => collect($l->langkah)->pluck('tool')->implode(' > '),
            'jawaban' => $l->jawaban,
            'pesan_galat' => $l->pesan_galat,
            'model' => $l->model,
            'putaran' => $l->putaran,
            'token_masuk' => $l->token_masuk,
            'token_keluar' => $l->token_keluar,
            'token_cache' => $l->token_cache,
            'durasi_ms' => $l->durasi_ms,
        ]);

        return response($csv->tulisCsv($baris), 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="log-asisten-ai-'.now()->format('Ymd').'.csv"',
        ]);
    }

    private function kueri(array $f): Builder
    {
        return LogAsisten::query()
            ->when($f['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($f['kunci'] ?? null, fn ($q, $k) => $q->where('kunci_pertanyaan', $k))
            ->when($f['cari'] ?? null, fn ($q, $c) => $q->where(fn ($w) => $w->where('pertanyaan', 'ilike', "%{$c}%")->orWhere('jawaban', 'ilike', "%{$c}%")));
    }

    private function statistik(): array
    {
        $r = DB::selectOne("SELECT count(*) AS total,
                count(*) FILTER (WHERE status = 'galat') AS galat,
                count(*) FILTER (WHERE status = 'selesai') AS selesai,
                avg(durasi_ms) FILTER (WHERE status = 'selesai') AS durasi,
                coalesce(sum(token_masuk), 0) AS token_masuk, coalesce(sum(token_keluar), 0) AS token_keluar,
                count(DISTINCT user_id) AS pengguna
            FROM log_asisten");
        $tool = DB::select("SELECT t->>'tool' AS tool, count(*) AS n FROM log_asisten, jsonb_array_elements(coalesce(langkah, '[]'::jsonb)) t
            GROUP BY 1 ORDER BY n DESC");
        // jawaban yang menyebut angka harus didahului panggilan tool (aturan proposal: angka berasal dari tool)
        $tanpaTool = DB::selectOne("SELECT count(*) AS n FROM log_asisten WHERE status = 'selesai'
            AND jsonb_array_length(coalesce(langkah, '[]'::jsonb)) = 0 AND jawaban ~ '[0-9]'")->n;

        return [
            'total' => (int) $r->total,
            'galat' => (int) $r->galat,
            'selesai' => (int) $r->selesai,
            'durasi_ms' => $r->durasi === null ? null : (int) $r->durasi,
            'token_masuk' => (int) $r->token_masuk,
            'token_keluar' => (int) $r->token_keluar,
            'pengguna' => (int) $r->pengguna,
            'tool' => array_map(fn ($t) => ['tool' => $t->tool, 'n' => (int) $t->n], $tool),
            'angka_tanpa_tool' => (int) $tanpaTool,
        ];
    }

    /**
     * Uji konsistensi: pertanyaan yang sama diajukan berkali-kali. Untuk tiap kelompok dihitung porsi
     * ulangan yang memakai susunan tool yang sama dengan susunan paling umum. Kesamaan kesimpulan
     * tetap dinilai manusia dengan membaca jawabannya.
     */
    private function ulangan(): array
    {
        $kelompok = LogAsisten::where('status', 'selesai')->select('kunci_pertanyaan')
            ->groupBy('kunci_pertanyaan')->havingRaw('count(*) >= 2')->orderByRaw('count(*) DESC')->limit(10)->pluck('kunci_pertanyaan');

        return $kelompok->map(function (string $kunci) {
            $baris = LogAsisten::where('status', 'selesai')->where('kunci_pertanyaan', $kunci)->orderBy('id')->get(['pertanyaan', 'jawaban', 'langkah']);
            $susunan = $baris->map(fn ($l) => collect($l->langkah)->map(fn ($s) => $s['tool'].json_encode($s['input']))->sort()->implode('|'));
            $terbanyak = $susunan->countBy()->max();

            return [
                'kunci' => $kunci,
                'pertanyaan' => $baris->first()->pertanyaan,
                'jumlah' => $baris->count(),
                'tool_sama_persen' => round(100 * $terbanyak / $baris->count()),
                'jawaban_berbeda' => $baris->pluck('jawaban')->unique()->count(),
            ];
        })->all();
    }
}
