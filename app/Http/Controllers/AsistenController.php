<?php

namespace App\Http\Controllers;

use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\AuthenticationException;
use Anthropic\Core\Exceptions\RateLimitException;
use App\Services\AsistenPsr;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AsistenController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('asisten', ['model' => AsistenPsr::MODEL]);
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

        try {
            return response()->json($asisten->tanya($request->user(), $v['riwayat'] ?? [], $v['pertanyaan']));
        } catch (AuthenticationException) {
            return $this->galat('Kredensial Claude API belum diatur atau tidak valid. Isi ANTHROPIC_API_KEY di file .env server.', 503);
        } catch (RateLimitException) {
            return $this->galat('Asisten sedang sibuk (batas permintaan). Coba lagi sebentar lagi.', 429);
        } catch (APIConnectionException) {
            return $this->galat('Server tidak dapat terhubung ke Claude API. Periksa koneksi internet server.', 503);
        } catch (APIStatusException $e) {
            report($e);

            return $this->galat('Claude API mengembalikan galat ('.$e->getType().').', 502);
        }
    }

    private function galat(string $pesan, int $kode): JsonResponse
    {
        return response()->json(['galat' => $pesan], $kode);
    }
}
