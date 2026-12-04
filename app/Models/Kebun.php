<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Kebun sawit rakyat yang dipantau (calon atau peserta PSR). Kolom geom (PostGIS) tidak diambil lewat Eloquent biasa;
 * pakai scope denganGeoJson() agar poligon dikirim sebagai GeoJSON.
 */
class Kebun extends Model
{
    protected $table = 'kebun';

    protected $guarded = ['id', 'geom'];

    protected $casts = [
        'tanggal_klaim' => 'date',
        'bulan_tumbang' => 'date',
        'ada_foto' => 'boolean',
        'di_kawasan_hutan' => 'boolean',
        'di_buffer_sungai' => 'boolean',
        'luas_ha' => 'float',
        'tahun_tanam' => 'integer',
    ];

    public function koperasi(): BelongsTo
    {
        return $this->belongsTo(Koperasi::class);
    }

    public function deretWaktu(): HasMany
    {
        return $this->hasMany(DeretWaktu::class)->orderBy('bulan');
    }

    public function laporan(): HasMany
    {
        return $this->hasMany(LaporanKemajuan::class)->latest();
    }

    public function scopeDenganGeoJson(Builder $q): Builder
    {
        return $q->select('kebun.*')
            ->selectRaw('ST_AsGeoJSON(kebun.geom, 6) AS geojson')
            ->selectRaw('ST_Y(ST_Centroid(kebun.geom)) AS lat, ST_X(ST_Centroid(kebun.geom)) AS lng');
    }

    /** Koperasi hanya melihat kebunnya sendiri; admin dan petugas melihat semua. */
    public function scopeTerlihatOleh(Builder $q, User $user): Builder
    {
        return $user->peran === 'koperasi' ? $q->where('kebun.koperasi_id', $user->koperasi_id) : $q;
    }
}
