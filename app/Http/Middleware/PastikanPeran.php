<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Batasi rute untuk peran tertentu, contoh: ->middleware('peran:admin,petugas'). */
class PastikanPeran
{
    public function handle(Request $request, Closure $next, string ...$peran): Response
    {
        abort_unless($request->user()?->punyaPeran(...$peran), 403, 'Halaman ini tidak tersedia untuk peran Anda.');

        return $next($request);
    }
}
