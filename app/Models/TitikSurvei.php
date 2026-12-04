<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Titik survei lapangan hasil pengumpulan data riil. Kolom geom diisi lewat layanan ImporSurvei. */
class TitikSurvei extends Model
{
    protected $table = 'titik_survei';

    protected $guarded = ['id', 'geom'];

    protected $casts = [
        'tanggal_survei' => 'date',
        'perkiraan_umur_tahun' => 'float',
        'perkiraan_luas_ha' => 'float',
    ];

    public const KONDISI = ['Sawit tua', 'Sawit produktif (TM)', 'Tumbang', 'Land clearing', 'Baru tanam', 'TBM'];

    public function kebunTerdekat(): BelongsTo
    {
        return $this->belongsTo(Kebun::class, 'kebun_terdekat_id');
    }

    public function scopeDenganKoordinat(Builder $q): Builder
    {
        return $q->select('titik_survei.*')->selectRaw('ST_Y(titik_survei.geom) AS lat, ST_X(titik_survei.geom) AS lng');
    }
}
