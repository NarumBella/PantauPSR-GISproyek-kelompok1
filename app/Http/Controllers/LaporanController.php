<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Models\LaporanKemajuan;
use App\Services\DeteksiStatus;
use App\Services\GeotagFoto;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LaporanController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $status = $request->query('status');

        return Inertia::render('laporan/index', [
            'laporan' => LaporanKemajuan::with('kebun:id,kode,pemilik,kecamatan', 'pengaju:id,name', 'verifikator:id,name')
                ->when($user->punyaPeran('koperasi'), fn ($q) => $q->whereHas('kebun', fn ($k) => $k->where('koperasi_id', $user->koperasi_id)))
                ->when($status, fn ($q) => $q->where('status', $status))
                ->latest()->paginate(15)->withQueryString(),
            'filter' => ['status' => $status],
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('laporan/create', [
            'kebun' => Kebun::terlihatOleh($request->user())->orderBy('kode')->get(['id', 'kode', 'pemilik', 'kecamatan', 'tahap_klaim']),
            'tahap' => DeteksiStatus::TAHAP,
        ]);
    }

    /**
     * Koperasi mengajukan laporan tahap. Sistem langsung membandingkan tahap yang diklaim
     * dengan hasil deteksi citra (Tabel 3.3) sebelum laporan masuk ke antrean petugas.
     */
    public function store(Request $request, DeteksiStatus $deteksi, GeotagFoto $geotag): RedirectResponse
    {
        $v = $request->validate([
            'kebun_id' => ['required', Rule::exists('kebun', 'id')->where('koperasi_id', $request->user()->koperasi_id)],
            'tahap' => ['required', Rule::in(DeteksiStatus::TAHAP)],
            'bulan_selesai' => 'required|date_format:Y-m|before_or_equal:'.now()->format('Y-m'),
            'catatan' => 'nullable|string|max:1000',
            'foto' => 'nullable|image|max:5120',
        ], [], ['kebun_id' => 'kebun', 'bulan_selesai' => 'bulan selesai']);

        $kebun = Kebun::findOrFail($v['kebun_id']);
        $foto = $request->file('foto')?->store('foto-lapangan', 'public');
        // foto baru dihitung sebagai bukti lapangan bila lokasi GPS-nya berada di kebun ini
        $geo = $foto ? $geotag->periksa(Storage::disk('public')->path($foto), $kebun->id) : null;
        $kebun->update([
            'tahap_klaim' => $v['tahap'],
            'tanggal_klaim' => $v['bulan_selesai'].'-01',
            'ada_foto' => $kebun->ada_foto || ($geo['di_kebun'] ?? false),
        ]);
        $deteksi->perbarui($kebun);
        if ($geo) {
            // foto di luar kebun atau tanpa GPS: klaim yang sesuai citra tetap diturunkan menjadi perlu dicek
            $kebun->forceFill([
                'hasil_verifikasi' => ! $geo['di_kebun'] && $kebun->hasil_verifikasi === 'ok' ? 'cek' : $kebun->hasil_verifikasi,
                'alasan_verifikasi' => trim($kebun->alasan_verifikasi.' '.$geo['catatan']),
            ])->save();
        }

        $kebun->laporan()->create([
            'user_id' => $request->user()->id,
            'tahap' => $v['tahap'],
            'bulan_selesai' => $v['bulan_selesai'].'-01',
            'catatan' => $v['catatan'] ?? null,
            'foto_path' => $foto,
            ...($geo['kolom'] ?? []),
            'hasil_cek_citra' => $kebun->hasil_verifikasi,
            'alasan_cek_citra' => $kebun->alasan_verifikasi,
        ]);

        $label = ['ok' => 'sesuai', 'cek' => 'perlu dicek', 'bad' => 'tidak sesuai'][$kebun->hasil_verifikasi] ?? '-';

        return to_route('laporan.index')->with('pesan', "Laporan {$kebun->kode} terkirim. Hasil cek citra: {$label}.");
    }

    /** Petugas memutuskan laporan: setujui, tolak, atau jadwalkan kunjungan lapangan. */
    public function verifikasi(Request $request, LaporanKemajuan $laporan): RedirectResponse
    {
        $v = $request->validate([
            'status' => ['required', Rule::in(['disetujui', 'ditolak', 'kunjungan'])],
            'catatan_petugas' => 'nullable|required_if:status,ditolak|string|max:1000',
        ], [], ['catatan_petugas' => 'catatan petugas']);

        $laporan->update($v + ['diverifikasi_oleh' => $request->user()->id, 'diverifikasi_at' => now()]);

        return back()->with('pesan', "Laporan {$laporan->kebun->kode} ditandai {$v['status']}.");
    }
}
