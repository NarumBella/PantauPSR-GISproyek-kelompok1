<?php

namespace App\Http\Controllers;

use App\Models\Kebun;
use App\Services\LaporanKebun;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Ekspor laporan verifikasi per kebun (PDF dan CSV) dan ringkasan semua kebun (CSV) sebagai bukti yang dapat diaudit. */
class EksporController extends Controller
{
    public function __construct(private LaporanKebun $laporan) {}

    public function pdf(Request $request, Kebun $kebun): Response
    {
        $this->bolehLihat($request, $kebun);

        return response($this->laporan->pdf($kebun, $request->user()), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$this->namaBerkas($kebun, 'pdf').'"',
        ]);
    }

    public function csv(Request $request, Kebun $kebun): Response
    {
        $this->bolehLihat($request, $kebun);

        return $this->unduhCsv($this->laporan->tulisCsv($this->laporan->barisDeret($kebun)), $this->namaBerkas($kebun, 'csv'));
    }

    /** Ringkasan semua kebun yang boleh dilihat pengguna (koperasi: kebunnya sendiri). */
    public function semua(Request $request): Response
    {
        $kebun = Kebun::terlihatOleh($request->user())->with('koperasi:id,nama')->orderBy('kode')->get();

        return $this->unduhCsv($this->laporan->tulisCsv($this->laporan->barisRingkasan($kebun)), 'ringkasan-kebun-pantau-psr-'.now()->format('Ymd').'.csv');
    }

    private function bolehLihat(Request $request, Kebun $kebun): void
    {
        abort_if($request->user()->punyaPeran('koperasi') && $kebun->koperasi_id !== $request->user()->koperasi_id, 403);
    }

    private function namaBerkas(Kebun $kebun, string $ext): string
    {
        return 'laporan-kebun-'.$kebun->kode.'-'.now()->format('Ymd').'.'.$ext;
    }

    private function unduhCsv(string $isi, string $nama): Response
    {
        return response($isi, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$nama.'"',
        ]);
    }
}
