<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LapisanReferensi extends Model
{
    protected $table = 'lapisan_referensi';

    public $timestamps = false;

    protected $guarded = ['id', 'geom'];
}
