<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\KebunController;
use App\Http\Controllers\LaporanController;
use App\Http\Controllers\PenggunaController;
use App\Http\Controllers\PetaController;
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
            'per_hasil' => Kebun::selectRaw('hasil_verifikasi, count(*) AS n')->groupBy('hasil_verifikasi')->pluck('n', 'hasil_verifikasi'),
        ],
        // deret NDVI 30 bulan terakhir beberapa kebun contoh untuk chip melayang (tanpa nama pemilik)
        'contoh' => Kebun::whereIn('kode', ['K03', 'K06', 'K10', 'K04', 'K12', 'K23'])->orderBy('kode')
            ->with(['deretWaktu' => fn ($q) => $q->where('bulan', '>=', '2024-04-01')])->get()
            ->map(fn (Kebun $k) => [
                'kode' => $k->kode,
                'kecamatan' => $k->kecamatan,
                'hasil' => $k->hasil_verifikasi,
                'ndvi' => $k->deretWaktu->pluck('ndvi'),
            ]),
    ]);
})->name('home');

Route::middleware('auth')->group(function () {
    // halaman tunggu untuk pendaftar koperasi yang belum disetujui admin
    Route::get('akun/menunggu', function () {
        return auth()->user()->status === 'aktif' ? to_route('dashboard') : Inertia::render('akun/menunggu');
    })->name('akun.menunggu');
});

Route::middleware(['auth', 'aktif'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::get('peta', [PetaController::class, 'index'])->name('peta');
    Route::get('peta/sekitar', [PetaController::class, 'sekitar'])->name('peta.sekitar');

    Route::get('kebun', [KebunController::class, 'index'])->name('kebun.index');
    Route::get('kebun/{kebun}', [KebunController::class, 'show'])->name('kebun.show');

    Route::get('laporan', [LaporanController::class, 'index'])->name('laporan.index');
    Route::middleware('peran:koperasi')->group(function () {
        Route::get('laporan/buat', [LaporanController::class, 'create'])->name('laporan.create');
        Route::post('laporan', [LaporanController::class, 'store'])->name('laporan.store');
    });
    Route::patch('laporan/{laporan}/verifikasi', [LaporanController::class, 'verifikasi'])
        ->middleware('peran:admin,petugas')->name('laporan.verifikasi');

    Route::middleware('peran:admin')->group(function () {
        Route::get('pengguna', [PenggunaController::class, 'index'])->name('pengguna.index');
        Route::patch('pengguna/{pengguna}', [PenggunaController::class, 'update'])->name('pengguna.update');
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
