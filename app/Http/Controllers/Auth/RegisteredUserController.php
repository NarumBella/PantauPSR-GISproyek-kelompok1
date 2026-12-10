<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Koperasi;
use App\Models\User;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Show the registration page.
     */
    public function create(): Response
    {
        return Inertia::render('auth/register', [
            'koperasi' => Koperasi::orderBy('nama')->get(['id', 'nama', 'kecamatan']),
        ]);
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'telepon' => 'required|string|max:20',
            'koperasi_id' => 'required|exists:koperasi,id',
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ], [], ['name' => 'nama', 'telepon' => 'nomor telepon', 'koperasi_id' => 'koperasi', 'password' => 'kata sandi']);

        // Pendaftar selalu berperan koperasi dan menunggu persetujuan admin.
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'telepon' => $request->telepon,
            'koperasi_id' => $request->koperasi_id,
            'peran' => 'koperasi',
            'status' => 'menunggu',
            'password' => Hash::make($request->password),
        ]);

        event(new Registered($user));

        Auth::login($user);

        return to_route('akun.menunggu')->with('pesan', 'Pendaftaran berhasil! Akun Anda sekarang menunggu persetujuan admin BPDP.');
    }
}
