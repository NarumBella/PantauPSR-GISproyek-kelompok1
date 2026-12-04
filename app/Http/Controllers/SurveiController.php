<?php

namespace App\Http\Controllers;

use App\Models\TitikSurvei;
use App\Services\ImporSurvei;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SurveiController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('survei/index', [
            'titik' => TitikSurvei::denganKoordinat()->with('kebunTerdekat:id,kode,pemilik')->orderBy('kode')->get()
                ->map(fn (TitikSurvei $t) => $t->toArray() + ['foto_url' => $t->foto_path ? Storage::url($t->foto_path) : null]),
            'laporan' => $request->session()->get('laporanImpor'),
            'kondisi' => TitikSurvei::KONDISI,
        ]);
    }

    /** Impor CSV hasil unduhan Google Sheet, boleh sekaligus dengan fotonya. */
    public function impor(Request $request, ImporSurvei $impor): RedirectResponse
    {
        $request->validate([
            'csv' => 'required|file|mimes:csv,txt|max:5120',
            'foto' => 'nullable|array',
            'foto.*' => 'image|max:20480',
        ], [], ['csv' => 'berkas CSV', 'foto.*' => 'foto']);

        $foto = collect($request->file('foto', []))->mapWithKeys(fn ($f) => [$f->getClientOriginalName() => $f])->all();
        $laporan = $impor->dariCsv($request->file('csv')->getRealPath(), $foto);

        return back()->with('laporanImpor', $laporan)->with('pesan', $laporan['galat'] && ! ($laporan['baru'] + $laporan['diperbarui'])
            ? 'Impor gagal, periksa daftar galat.'
            : "Impor selesai: {$laporan['baru']} titik baru, {$laporan['diperbarui']} diperbarui.");
    }

    /** Foto susulan, dicocokkan ke kolom foto lewat nama file. */
    public function foto(Request $request, ImporSurvei $impor): RedirectResponse
    {
        $request->validate(['foto' => 'required|array', 'foto.*' => 'image|max:20480'], [], ['foto.*' => 'foto']);
        $foto = collect($request->file('foto'))->mapWithKeys(fn ($f) => [$f->getClientOriginalName() => $f])->all();
        $h = $impor->tautkanFoto($foto);
        $sisa = $h['tanpa_pasangan'] ? ' Tanpa pasangan di data survei: '.implode(', ', $h['tanpa_pasangan']).'.' : '';

        return back()->with('pesan', "{$h['tersimpan']} foto diunggah, {$h['tertaut']} tertaut ke titik survei.".$sisa);
    }

    public function destroy(TitikSurvei $titik): RedirectResponse
    {
        if ($titik->foto_path && TitikSurvei::where('foto_path', $titik->foto_path)->count() === 1) {
            Storage::disk('public')->delete($titik->foto_path);
        }
        $titik->delete();

        return back()->with('pesan', "Titik survei {$titik->kode} dihapus.");
    }

    /** Template CSV dengan judul kolom yang sama dengan spreadsheet survei kelompok. */
    public function template(): StreamedResponse
    {
        $kolom = ['kode', 'latitude', 'longitude', 'foto', 'desa_kelurahan', 'kecamatan', 'kabupaten_kota', 'nama_jalan_akses',
            'kondisi_tanaman', 'perkiraan_umur_tahun', 'perkiraan_luas_ha', 'tanggal_survei', 'surveyor', 'keterangan'];

        return response()->streamDownload(function () use ($kolom) {
            echo implode(',', $kolom)."\n";
        }, 'template_survei_pantau_psr.csv', ['Content-Type' => 'text/csv']);
    }
}
