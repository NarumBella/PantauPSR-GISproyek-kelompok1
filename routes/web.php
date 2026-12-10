<?php

use App\Http\Controllers\AsistenController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EksporController;
use App\Http\Controllers\EvaluasiController;
use App\Http\Controllers\KebunController;
use App\Http\Controllers\LaporanController;
use App\Http\Controllers\LogAsistenController;
use App\Http\Controllers\PenggunaController;
use App\Http\Controllers\PetaController;
use App\Http\Controllers\SurveiController;
use App\Models\DeretWaktu;
use App\Models\Kebun;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    // angka agregat saja (tanpa data pribadi) untuk halaman depan
    return Inertia::render('welcome', [
        'statistik' => [
            'kebun' => Kebun::count(),
            'luas_ha' => round((float) Kebun::sum('luas_ha'), 1),
            'bulan_citra' => DeretWaktu::distinct('bulan')->count('bulan'),
            'per_hasil' => Kebun::whereNotNull('hasil_verifikasi')->selectRaw('hasil_verifikasi, count(*) AS n')->groupBy('hasil_verifikasi')->pluck('n', 'hasil_verifikasi'),
            'per_status' => Kebun::whereNotNull('status_citra')->selectRaw('status_citra, count(*) AS n')->groupBy('status_citra')->pluck('n', 'status_citra'),
        ],
        // deret NDVI asli 30 bulan terakhir beberapa kebun untuk chip melayang: kebun yang ditanam ulang lebih dulu
        'contoh' => Kebun::whereNotNull('status_citra')
            ->orderByRaw("CASE status_citra WHEN 'tumbuh' THEN 0 WHEN 'tumbang' THEN 1 ELSE 2 END")->orderBy('kode')->limit(6)
            ->with(['deretWaktu' => fn ($q) => $q->where('bulan', '>=', now()->subMonths(30)->startOfMonth())])->get()
            ->map(fn (Kebun $k) => [
                'kode' => $k->kode,
                'kecamatan' => $k->kecamatan,
                'status' => $k->status_citra,
                'ndvi' => $k->deretWaktu->pluck('ndvi'),
            ]),
        // satu kebun yang terdeteksi tumbang, untuk contoh "titik patahan" di bagian cara kerja
        'tumbang' => ($t = Kebun::whereNotNull('bulan_tumbang')->orderBy('bulan_tumbang')->with('deretWaktu')->first()) ? [
            'kode' => $t->kode,
            'bulan' => $t->bulan_tumbang->locale('id')->translatedFormat('M Y'),
            'ndvi' => $t->deretWaktu->pluck('ndvi'),
        ] : null,
    ]);
})->name('home');

Route::middleware('auth')->group(function () {
    // halaman tunggu untuk pendaftar koperasi yang belum disetujui admin
    Route::get('akun/menunggu', function () {
        // halaman tunggu memeriksa ulang secara berkala; begitu disetujui admin, pengguna langsung diarahkan ke dashboard
        return auth()->user()->status === 'aktif'
            ? to_route('dashboard')->with('pesan', 'Akun Anda sudah disetujui admin BPDP. Selamat datang di Pantau PSR!')
            : Inertia::render('akun/menunggu', ['didaftarkan' => auth()->user()->created_at]);
    })->name('akun.menunggu');
});

Route::middleware(['auth', 'aktif'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // AI agent tanya-jawab (Claude API); jawaban dibatasi hak akses pengguna
    Route::get('asisten', [AsistenController::class, 'index'])->name('asisten');
    Route::post('asisten/tanya', [AsistenController::class, 'tanya'])->middleware('throttle:20,1')->name('asisten.tanya');

    Route::get('peta', [PetaController::class, 'index'])->name('peta');
    Route::get('peta/sekitar', [PetaController::class, 'sekitar'])->name('peta.sekitar');

    Route::get('kebun', [KebunController::class, 'index'])->name('kebun.index');
    // digitasi poligon kebun: admin untuk semua koperasi, koperasi untuk kebunnya sendiri
    Route::middleware('peran:admin,koperasi')->group(function () {
        Route::post('kebun/cek-poligon', [KebunController::class, 'cekPoligon'])->name('kebun.cek');
        Route::post('kebun', [KebunController::class, 'store'])->name('kebun.store');
        Route::patch('kebun/{kebun}/geometri', [KebunController::class, 'ubahGeometri'])->name('kebun.geometri');
    });
    // ekspor laporan sebagai bukti yang dapat diaudit (koperasi hanya kebunnya sendiri)
    Route::get('kebun/ekspor.csv', [EksporController::class, 'semua'])->name('kebun.ekspor');
    Route::get('kebun/{kebun}/laporan.pdf', [EksporController::class, 'pdf'])->name('kebun.laporan.pdf');
    Route::get('kebun/{kebun}/laporan.csv', [EksporController::class, 'csv'])->name('kebun.laporan.csv');
    Route::get('kebun/{kebun}', [KebunController::class, 'show'])->name('kebun.show');

    Route::get('laporan', [LaporanController::class, 'index'])->name('laporan.index');
    Route::middleware('peran:koperasi')->group(function () {
        Route::get('laporan/buat', [LaporanController::class, 'create'])->name('laporan.create');
        Route::post('laporan', [LaporanController::class, 'store'])->name('laporan.store');
    });
    Route::patch('laporan/{laporan}/verifikasi', [LaporanController::class, 'verifikasi'])
        ->middleware('peran:admin,petugas')->name('laporan.verifikasi');

    // data survei lapangan (riil): dilihat admin dan petugas, diimpor admin
    Route::middleware('peran:admin,petugas')->group(function () {
        // evaluasi kinerja sistem terhadap target proposal
        Route::get('evaluasi', [EvaluasiController::class, 'index'])->name('evaluasi');
        Route::get('survei', [SurveiController::class, 'index'])->name('survei.index');
        Route::get('survei/template', [SurveiController::class, 'template'])->name('survei.template');
    });
    Route::middleware('peran:admin')->group(function () {
        Route::post('survei/impor', [SurveiController::class, 'impor'])->name('survei.impor');
        Route::post('survei/foto', [SurveiController::class, 'foto'])->name('survei.foto');
        Route::delete('survei/{titik}', [SurveiController::class, 'destroy'])->name('survei.destroy');
    });

    Route::middleware('peran:admin')->group(function () {
        // log asisten AI untuk audit dan uji konsistensi
        Route::get('asisten/log', [LogAsistenController::class, 'index'])->name('asisten.log');
        Route::get('asisten/log/ekspor.csv', [LogAsistenController::class, 'ekspor'])->name('asisten.log.ekspor');
        Route::get('pengguna', [PenggunaController::class, 'index'])->name('pengguna.index');
        Route::patch('pengguna/{pengguna}', [PenggunaController::class, 'update'])->name('pengguna.update');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
