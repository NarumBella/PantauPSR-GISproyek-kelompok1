<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Akun koperasi baru berstatus "menunggu" sampai disetujui admin; arahkan ke halaman tunggu. */
class PastikanAkunAktif
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() && $request->user()->status !== 'aktif') {
            return to_route('akun.menunggu');
        }

        return $next($request);
    }
}
