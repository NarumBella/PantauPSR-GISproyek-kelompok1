<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LaporanKemajuan extends Model
{
    protected $table = 'laporan_kemajuan';

    protected $guarded = ['id'];

    protected $casts = ['bulan_selesai' => 'date', 'diverifikasi_at' => 'datetime', 'foto_diambil_at' => 'datetime',
        'foto_lat' => 'float', 'foto_lng' => 'float'];

    public function kebun(): BelongsTo
    {
        return $this->belongsTo(Kebun::class);
    }

    public function pengaju(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function verifikator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diverifikasi_oleh');
    }
}
