<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeretWaktu extends Model
{
    protected $table = 'deret_waktu';

    public $timestamps = false;

    protected $fillable = ['kebun_id', 'bulan', 'ndvi', 'vh_db'];

    protected $casts = ['bulan' => 'date', 'ndvi' => 'float', 'vh_db' => 'float'];
}
