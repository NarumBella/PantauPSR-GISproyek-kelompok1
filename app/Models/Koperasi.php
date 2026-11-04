<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Koperasi extends Model
{
    protected $table = 'koperasi';

    protected $fillable = ['nama', 'kecamatan', 'kabupaten', 'ketua', 'telepon'];

    public function kebun(): HasMany
    {
        return $this->hasMany(Kebun::class);
    }

    public function anggota(): HasMany
    {
        return $this->hasMany(User::class);
    }
}
