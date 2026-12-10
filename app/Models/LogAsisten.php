<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Satu pertanyaan ke asisten AI beserta jejak tool dan jawabannya. */
class LogAsisten extends Model
{
    protected $table = 'log_asisten';

    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    protected $casts = ['langkah' => 'array', 'created_at' => 'datetime'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Pertanyaan dinormalkan (huruf kecil, spasi dirapikan, tanda baca akhir dibuang) agar ulangan yang sama tergabung. */
    public static function kunci(string $pertanyaan): string
    {
        $t = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $pertanyaan)));

        return md5(rtrim($t, ' ?.!'));
    }
}
