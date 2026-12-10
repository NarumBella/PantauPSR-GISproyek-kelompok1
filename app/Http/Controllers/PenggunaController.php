<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PenggunaController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('pengguna/index', [
            'pengguna' => User::with('koperasi:id,nama')
                ->orderByRaw("CASE status WHEN 'menunggu' THEN 0 ELSE 1 END")->orderBy('peran')->orderBy('name')
                ->get(['id', 'name', 'email', 'telepon', 'peran', 'status', 'koperasi_id', 'created_at']),
        ]);
    }

    /** Admin menyetujui atau menolak pendaftar, atau mengubah peran pengguna. */
    public function update(Request $request, User $pengguna): RedirectResponse
    {
        $v = $request->validate([
            'status' => ['sometimes', Rule::in(['aktif', 'ditolak', 'menunggu'])],
            'peran' => ['sometimes', Rule::in(User::PERAN)],
        ]);
        abort_if($pengguna->is($request->user()), 422, 'Tidak bisa mengubah akun sendiri.');
        $lama = $pengguna->status;
        $pengguna->update($v);

        $pesan = match (true) {
            isset($v['status']) && $v['status'] === 'aktif' && $lama !== 'aktif' => "Akun {$pengguna->name} disetujui. Pengguna kini bisa masuk ke Pantau PSR.",
            isset($v['status']) && $v['status'] === 'ditolak' && $lama === 'aktif' => "Akun {$pengguna->name} dinonaktifkan.",
            isset($v['status']) && $v['status'] === 'ditolak' => "Pendaftaran {$pengguna->name} ditolak.",
            isset($v['peran']) => "Peran {$pengguna->name} diubah.",
            default => "Akun {$pengguna->name} diperbarui.",
        };

        return back()->with('pesan', $pesan);
    }
}
