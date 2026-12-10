<?php

namespace App\Exceptions;

use RuntimeException;

/** Galat dari penyedia LLM yang sudah diterjemahkan menjadi pesan untuk pengguna dan kode HTTP. */
class AsistenGagal extends RuntimeException
{
    public function __construct(string $pesan, public readonly int $status = 502)
    {
        parent::__construct($pesan);
    }
}
