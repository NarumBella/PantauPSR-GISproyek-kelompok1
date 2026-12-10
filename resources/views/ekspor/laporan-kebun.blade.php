@php
    use App\Services\LaporanKebun as L;
    $k = $kebun;
    $angka = fn ($v, $d = 2) => $v === null ? '-' : number_format((float) $v, $d, ',', '.');
    $bulan = fn ($t) => $t ? \Illuminate\Support\Carbon::parse($t)->locale('id')->translatedFormat('F Y') : '-';
    $tanggal = fn ($t) => $t ? \Illuminate\Support\Carbon::parse($t)->locale('id')->translatedFormat('j F Y') : '-';
    $hasil = $k->hasil_verifikasi;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan Kebun {{ $k->kode }} - Pantau PSR</title>
<style>
    @page { margin: 22mm 16mm 20mm 16mm; }
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #1d2733; line-height: 1.4; }
    h1 { font-size: 17pt; margin: 0; color: #0b1f3a; }
    h2 { font-size: 11pt; color: #0b1f3a; margin: 16px 0 6px; padding-bottom: 3px; border-bottom: 1.5px solid #2563eb; }
    .kecil { font-size: 8pt; color: #5b6b80; }
    .kop { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    .kop td { vertical-align: bottom; padding: 0; }
    .merek { font-size: 8pt; letter-spacing: 1.5px; text-transform: uppercase; color: #2563eb; font-weight: bold; }
    table.data { width: 100%; border-collapse: collapse; }
    table.data th, table.data td { border: 0.6px solid #d5dce6; padding: 4px 6px; text-align: left; vertical-align: top; }
    table.data th { background: #eef3fb; color: #0b1f3a; font-weight: bold; font-size: 8.5pt; }
    table.atribut td { border: none; border-bottom: 0.6px solid #e6ebf2; padding: 3px 4px; vertical-align: top; }
    table.atribut td.label { color: #5b6b80; width: 38%; }
    .ringkas { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px; }
    .ringkas td { width: 33%; background: #f3f6fb; border: 0.6px solid #dbe3ee; border-radius: 6px; padding: 7px 9px; vertical-align: top; }
    .ringkas .judul { font-size: 7.5pt; color: #5b6b80; text-transform: uppercase; letter-spacing: 0.5px; }
    .ringkas .isi { font-size: 12pt; font-weight: bold; color: #0b1f3a; margin-top: 2px; }
    .lencana { display: inline-block; padding: 1px 7px; border-radius: 8px; color: #fff; font-weight: bold; font-size: 8.5pt; }
    .catatan { background: #fff8e6; border: 0.6px solid #f0d98c; border-radius: 6px; padding: 7px 9px; font-size: 8.5pt; color: #5c4600; }
    .alasan { background: #f3f6fb; border-left: 3px solid #2563eb; padding: 6px 9px; margin-top: 6px; }
    .grafik { margin-top: 4px; }
    .foto { border: 0.6px solid #d5dce6; border-radius: 4px; }
    .pisah { page-break-inside: avoid; }
    footer { position: fixed; bottom: -13mm; left: 0; right: 0; font-size: 7.5pt; color: #7a889b; border-top: 0.6px solid #d5dce6; padding-top: 4px; }
</style>
</head>
<body>
<footer>
    <table style="width:100%; border-collapse:collapse"><tr>
        <td>Pantau PSR · Laporan verifikasi kebun {{ $k->kode }} · dibuat {{ $dibuat->translatedFormat('j F Y, H:i') }} WIB oleh {{ $pembuat->name }}</td>
    </tr></table>
</footer>

<table class="kop"><tr>
    <td>
        <div class="merek">Pantau PSR · Kabupaten Kampar</div>
        <h1>Laporan Verifikasi Kebun {{ $k->kode }}</h1>
        <div class="kecil">{{ $k->desa ? $k->desa.', ' : '' }}Kec. {{ $k->kecamatan }}, Kabupaten Kampar, Riau</div>
    </td>
    <td style="text-align:right" class="kecil">Dibuat {{ $dibuat->translatedFormat('j F Y') }}</td>
</tr></table>

<table class="ringkas"><tr>
    <td>
        <div class="judul">Status dari citra</div>
        <div class="isi">{{ L::STATUS_CITRA[$k->status_citra] ?? 'Belum dianalisis' }}</div>
        <div class="kecil">{{ $k->bulan_tumbang ? 'Tumbang '.$bulan($k->bulan_tumbang) : 'Tidak ada titik tumbang' }}</div>
    </td>
    <td>
        <div class="judul">Tahap yang diklaim</div>
        <div class="isi">{{ $k->tahap_klaim ?? 'Belum ada klaim' }}</div>
        <div class="kecil">{{ $k->tanggal_klaim ? 'Dilaporkan '.$tanggal($k->tanggal_klaim) : 'Koperasi belum melapor' }}</div>
    </td>
    <td>
        <div class="judul">Hasil verifikasi</div>
        <div class="isi">
            @if ($hasil)
                <span class="lencana" style="background: {{ L::WARNA_HASIL[$hasil] }}">{{ L::HASIL[$hasil] }}</span>
            @else
                <span style="color:#5b6b80">-</span>
            @endif
        </div>
        <div class="kecil">Klaim dibandingkan otomatis dengan citra</div>
    </td>
</tr></table>

@if ($k->alasan_verifikasi)
    <div class="alasan"><b>Alasan:</b> {{ $k->alasan_verifikasi }}</div>
@endif

<h2>1. Identitas kebun</h2>
<table style="width:100%; border-collapse:collapse"><tr>
    <td style="vertical-align:top; padding-right:12px">
        <table class="atribut" style="width:100%; border-collapse:collapse">
            <tr><td class="label">Kode kebun</td><td><b>{{ $k->kode }}</b></td></tr>
            <tr><td class="label">Pemilik</td><td>{{ $k->pemilik }}</td></tr>
            <tr><td class="label">Koperasi</td><td>{{ $k->koperasi?->nama ?? '-' }}</td></tr>
            <tr><td class="label">Desa / kecamatan</td><td>{{ $k->desa ?? '-' }} / {{ $k->kecamatan }}</td></tr>
            <tr><td class="label">Titik tengah (WGS84)</td><td>{{ number_format($lat, 6, '.', '') }}, {{ number_format($lng, 6, '.', '') }}</td></tr>
            <tr><td class="label">Luas poligon</td><td>{{ $angka($k->luas_ha) }} ha (keliling {{ $angka($keliling_m, 0) }} m)</td></tr>
            <tr><td class="label">Tahun tanam awal</td><td>{{ $k->tahun_tanam ?? '-' }}{{ $k->tahun_tanam ? ' (umur sekitar '.(now()->year - $k->tahun_tanam).' tahun)' : '' }}</td></tr>
            <tr><td class="label">Kondisi saat survei citra</td><td>{{ $k->kondisi_survei ?? '-' }}</td></tr>
            <tr><td class="label">Sumber data</td><td>{{ $k->sumber_data ?? '-' }}</td></tr>
        </table>
    </td>
    @if ($sketsa)
        <td style="width:200px; vertical-align:top; text-align:center">
            <img src="{{ $sketsa }}" width="185" height="185" alt="Sketsa poligon">
            <div class="kecil">Bentuk poligon kebun</div>
        </td>
    @endif
</tr></table>

<h2>2. Hasil deteksi dari citra satelit</h2>
<table class="atribut" style="width:100%; border-collapse:collapse">
    <tr><td class="label">Status kebun</td><td>{{ L::STATUS_CITRA[$k->status_citra] ?? '-' }}</td></tr>
    <tr><td class="label">Bulan tumbang terdeteksi</td><td>{{ $bulan($k->bulan_tumbang) }}</td></tr>
    <tr><td class="label">Sumber deteksi</td><td>{{ $k->sumber_deteksi ?? '-' }}</td></tr>
    <tr><td class="label">Periode citra</td><td>{{ $bulan($ringkasan_deret['awal']) }} sampai {{ $bulan($ringkasan_deret['akhir']) }} ({{ $ringkasan_deret['bulan'] }} bulan; {{ $ringkasan_deret['bulan_berawan'] }} bulan optik tertutup awan)</td></tr>
    <tr><td class="label">NDVI rata-rata 12 bulan terakhir</td><td>{{ $angka($ringkasan_deret['ndvi_12'], 3) }}</td></tr>
    <tr><td class="label">VH rata-rata 12 bulan terakhir</td><td>{{ $angka($ringkasan_deret['vh_12'], 2) }} dB</td></tr>
</table>
<div class="pisah">
@if ($grafik_ndvi)
    <div class="grafik"><img src="{{ $grafik_ndvi }}" width="680" height="150" alt="Grafik NDVI"></div>
@endif
@if ($grafik_vh)
    <div class="grafik"><img src="{{ $grafik_vh }}" width="680" height="150" alt="Grafik VH"></div>
@endif
<div class="kecil">NDVI dari Sentinel-2 L2A (piksel awan disaring dengan lapisan SCL); VH dari Sentinel-1 RTC. Garis terputus pada bulan yang tertutup awan. Garis merah putus-putus menandai bulan tumbang.</div>
</div>

<div class="pisah">
<h2>3. Analisis spasial</h2>
<table class="data">
    <tr><th style="width:38%">Pemeriksaan</th><th style="width:22%">Hasil</th><th>Keterangan</th></tr>
    <tr>
        <td>Irisan dengan kawasan hutan</td>
        <td>{{ $k->di_kawasan_hutan ? 'Beririsan' : 'Tidak beririsan' }}</td>
        <td>Indikasi awal saja; lapisan kawasan hutan masih data contoh sampai peta resmi KLHK tersedia.</td>
    </tr>
    <tr>
        <td>Jarak ke sungai terdekat</td>
        <td>{{ $k->jarak_sungai_m === null ? '-' : $angka($k->jarak_sungai_m, 0).' m' }}</td>
        <td>Sungai dari OpenStreetMap.</td>
    </tr>
    <tr>
        <td>Di dalam sempadan sungai 100 m</td>
        <td>{{ $k->di_buffer_sungai ? 'Ya' : 'Tidak' }}</td>
        <td>Buffer 100 m dihitung dengan PostGIS (ST_Buffer pada geografi).</td>
    </tr>
</table>
</div>

<h2>4. Riwayat laporan koperasi</h2>
@if ($laporan->isEmpty())
    <p class="kecil">Belum ada laporan tahap dari koperasi untuk kebun ini.</p>
@else
    <table class="data">
        <tr><th>Diajukan</th><th>Tahap</th><th>Bulan selesai</th><th>Cek citra</th><th>Geotag foto</th><th>Status</th><th>Petugas</th></tr>
        @foreach ($laporan as $l)
            <tr>
                <td>{{ $tanggal($l->created_at) }}<br><span class="kecil">{{ $l->pengaju?->name }}</span></td>
                <td>{{ $l->tahap }}</td>
                <td>{{ $bulan($l->bulan_selesai) }}</td>
                <td>
                    @if ($l->hasil_cek_citra)
                        <span class="lencana" style="background: {{ L::WARNA_HASIL[$l->hasil_cek_citra] }}">{{ L::HASIL[$l->hasil_cek_citra] }}</span>
                    @else
                        -
                    @endif
                </td>
                <td>{{ L::GEOTAG[$l->foto_geotag] ?? ($l->foto_path ? 'Tidak diketahui' : 'Tanpa foto') }}{{ $l->foto_jarak_m ? ' ('.$angka($l->foto_jarak_m, 0).' m)' : '' }}</td>
                <td>{{ L::STATUS_LAPORAN[$l->status] ?? $l->status }}</td>
                <td>{{ $l->verifikator?->name ?? '-' }}{!! $l->diverifikasi_at ? '<br><span class="kecil">'.e($tanggal($l->diverifikasi_at)).'</span>' : '' !!}</td>
            </tr>
            @if ($l->alasan_cek_citra || $l->catatan || $l->catatan_petugas || $l->foto_data)
                <tr>
                    <td colspan="7" style="background:#fafbfd">
                        <table style="width:100%; border-collapse:collapse"><tr>
                            <td style="border:none; padding:0; vertical-align:top">
                                @if ($l->alasan_cek_citra)<div><b>Cek citra:</b> {{ $l->alasan_cek_citra }}</div>@endif
                                @if ($l->catatan)<div><b>Catatan koperasi:</b> {{ $l->catatan }}</div>@endif
                                @if ($l->catatan_petugas)<div><b>Catatan petugas:</b> {{ $l->catatan_petugas }}</div>@endif
                                @if ($l->foto_lat)<div class="kecil">Lokasi foto: {{ number_format($l->foto_lat, 6, '.', '') }}, {{ number_format($l->foto_lng, 6, '.', '') }}{{ $l->foto_diambil_at ? ', diambil '.$tanggal($l->foto_diambil_at) : '' }}</div>@endif
                            </td>
                            @if ($l->foto_data)
                                <td style="border:none; padding:0 0 0 8px; width:150px; vertical-align:top">
                                    <img src="{{ $l->foto_data }}" class="foto" width="150" alt="Foto lapangan">
                                </td>
                            @endif
                        </tr></table>
                    </td>
                </tr>
            @endif
        @endforeach
    </table>
@endif

@if ($survei)
    <div class="pisah">
    <h2>5. Data survei citra kelompok</h2>
    <table style="width:100%; border-collapse:collapse"><tr>
        <td style="vertical-align:top; padding-right:12px">
            <table class="atribut" style="width:100%; border-collapse:collapse">
                <tr><td class="label">Titik survei</td><td>{{ $survei->kode }}</td></tr>
                <tr><td class="label">Kondisi tanaman</td><td>{{ $survei->kondisi_tanaman ?? '-' }}</td></tr>
                <tr><td class="label">Perkiraan umur</td><td>{{ $survei->perkiraan_umur_tahun ? $angka($survei->perkiraan_umur_tahun, 0).' tahun' : '-' }}</td></tr>
                <tr><td class="label">Akses jalan</td><td>{{ $survei->nama_jalan_akses ?? '-' }}</td></tr>
                <tr><td class="label">Jarak titik ke poligon</td><td>{{ $survei->jarak_kebun_m === null ? '-' : $angka($survei->jarak_kebun_m, 0).' m' }}</td></tr>
                <tr><td class="label">Tanggal survei</td><td>{{ $tanggal($survei->tanggal_survei) }}</td></tr>
            </table>
        </td>
        @if ($foto_survei)
            <td style="width:230px; vertical-align:top; text-align:center">
                <img src="{{ $foto_survei }}" class="foto" width="220" alt="Foto survei">
                <div class="kecil">Foto citra saat survei</div>
            </td>
        @endif
    </tr></table>
    </div>
@endif

<div class="pisah">
<h2>{{ $survei ? '6' : '5' }}. Ringkasan deret waktu per tahun</h2>
<table class="data">
    <tr><th>Tahun</th><th>NDVI rata-rata</th><th>NDVI terendah</th><th>VH rata-rata (dB)</th><th>Bulan berawan</th></tr>
    @foreach ($deret_tahunan as $t)
        <tr>
            <td>{{ $t['tahun'] }}</td>
            <td>{{ $angka($t['ndvi'], 3) }}</td>
            <td>{{ $angka($t['ndvi_min'], 3) }}</td>
            <td>{{ $angka($t['vh'], 2) }}</td>
            <td>{{ $t['berawan'] }} dari {{ $t['bulan'] }}</td>
        </tr>
    @endforeach
</table>
<p class="kecil">Deret bulanan lengkap tersedia di berkas CSV kebun ini (menu Unduh CSV).</p>
</div>

<div class="catatan pisah">
    <b>Catatan.</b> Kebun ini adalah kebun sawit rakyat yang dipantau dari survei citra Kelompok 1, bukan daftar peserta PSR resmi;
    pemilik dan klaim tahap akan memakai data resmi Disbunnakkeswan Kampar bila sudah tersedia.
    Hasil verifikasi otomatis adalah alat bantu; keputusan akhir tetap pada petugas verifikasi.
</div>
</body>
</html>
