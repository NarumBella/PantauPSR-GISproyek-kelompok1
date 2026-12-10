<?php

namespace App\Http\Middleware;

use App\Models\Kebun;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user()?->loadMissing('koperasi:id,nama');

        return array_merge(parent::share($request), [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'flash' => [
                'pesan' => fn () => $request->session()->get('pesan'),
            ],
            // jumlah pendaftar koperasi yang menunggu persetujuan, untuk lencana di menu admin
            'menungguPersetujuan' => fn () => $user?->punyaPeran('admin') ? User::where('status', 'menunggu')->count() : 0,
            // angka agregat (tanpa data pribadi) untuk kartu di halaman masuk dan daftar
            'statistikPublik' => fn () => $user ? null : [
                'kebun' => Kebun::count(),
                'luas_ha' => round((float) Kebun::sum('luas_ha'), 1),
                'contoh' => Kebun::where('status_citra', 'tumbuh')->whereNotNull('bulan_tumbang')->orderByDesc('bulan_tumbang')
                    ->first(['kode', 'kecamatan', 'bulan_tumbang'])?->only(['kode', 'kecamatan', 'bulan_tumbang']),
            ],
        ]);
    }
}
