<?php

namespace App\Http\Controllers;

use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\AuthenticationException;
use Anthropic\Core\Exceptions\RateLimitException;
use App\Exceptions\AsistenGagal;
use App\Models\LogAsisten;
use App\Services\AsistenPsr;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AsistenController extends Controller
{
    public function index(): Response
    {
        $penyedia = AsistenPsr::penyedia();

        return Inertia::render('asisten', [
            'model' => AsistenPsr::modelAktif(),
            'penyedia' => $penyedia === 'claude' ? 'Claude API' : ucfirst($penyedia),
        ]);
    }

    /** Satu pertanyaan ke asisten. Riwayat percakapan dikirim peramban (teks saja), server tidak menyimpannya. */
    public function tanya(Request $request, AsistenPsr $asisten): JsonResponse
    {
        $v = $request->validate([
            'pertanyaan' => 'required|string|max:2000',
            'riwayat' => 'array|max:20',
            'riwayat.*.role' => 'required|in:user,assistant',
            'riwayat.*.teks' => 'required|string|max:8000',
        ]);

        $mulai = hrtime(true);
        $hasil = null;
        $galat = null;

        try {
            $hasil = $asisten->tanya($request->user(), $v['riwayat'] ?? [], $v['pertanyaan']);
            $respons = response()->json($hasil);
        } catch (AsistenGagal $e) {
            $respons = $this->galat($galat = $e->getMessage(), $e->status);
        } catch (AuthenticationException) {
            $respons = $this->galat($galat = 'Kredensial Claude API belum diatur atau tidak valid. Isi ANTHROPIC_API_KEY di file .env server.', 503);
        } catch (RateLimitException) {
            $respons = $this->galat($galat = 'Asisten sedang sibuk (batas permintaan). Coba lagi sebentar lagi.', 429);
        } catch (APIConnectionException) {
            $respons = $this->galat($galat = 'Server tidak dapat terhubung ke Claude API. Periksa koneksi internet server.', 503);
        } catch (APIStatusException $e) {
            report($e);
            $respons = $this->galat($galat = 'Claude API mengembalikan galat ('.$e->getType().').', 502);
        } catch (\Throwable $e) {
            report($e);
            $galat = 'Galat server: '.class_basename($e);
            $respons = $this->galat('Terjadi galat di server saat menyiapkan jawaban.', 500);
        }

        $this->catat($request, $asisten, $v, $hasil, $galat, $mulai);

        return $respons;
    }

    /** Catat pertanyaan ke log audit; kegagalan mencatat tidak boleh menggagalkan jawaban. */
    private function catat(Request $request, AsistenPsr $asisten, array $v, ?array $hasil, ?string $galat, int $mulai): void
    {
        $j = $asisten->jejak + ['langkah' => [], 'model' => null, 'putaran' => 0, 'token_masuk' => 0, 'token_keluar' => 0, 'token_cache' => 0, 'status' => null];
        try {
            LogAsisten::create([
                'user_id' => $request->user()->id,
                'peran' => $request->user()->peran,
                'pertanyaan' => $v['pertanyaan'],
                'kunci_pertanyaan' => LogAsisten::kunci($v['pertanyaan']),
                'panjang_riwayat' => count($v['riwayat'] ?? []),
                'jawaban' => $hasil['jawaban'] ?? null,
                'langkah' => $j['langkah'],
                'status' => $galat ? 'galat' : ($j['status'] ?? 'selesai'),
                'pesan_galat' => $galat,
                'model' => $j['model'],
                'putaran' => $j['putaran'],
                'token_masuk' => $j['token_masuk'],
                'token_keluar' => $j['token_keluar'],
                'token_cache' => $j['token_cache'],
                'durasi_ms' => (int) ((hrtime(true) - $mulai) / 1e6),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }
    }

    private function galat(string $pesan, int $kode): JsonResponse
    {
        return response()->json(['galat' => $pesan], $kode);
    }
}
