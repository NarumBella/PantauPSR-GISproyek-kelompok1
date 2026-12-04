<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Atribut kebun dari survei berbasis citra kelompok (data asli), terpisah dari data peserta PSR
 * (pemilik, koperasi, klaim tahap) yang masih menunggu data Disbunnakkeswan Kampar.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kebun', function (Blueprint $table) {
            $table->string('desa')->nullable()->after('kecamatan');
            $table->smallInteger('tahun_tanam')->nullable()->after('luas_ha');       // tahun tanam awal menurut peta Descals dkk. (2024)
            $table->string('kondisi_survei', 30)->nullable()->after('tahun_tanam');  // hasil verifikasi visual citra resolusi tinggi
            $table->string('sumber_data')->nullable()->after('kondisi_survei');
        });
    }

    public function down(): void
    {
        Schema::table('kebun', function (Blueprint $table) {
            $table->dropColumn(['desa', 'tahun_tanam', 'kondisi_survei', 'sumber_data']);
        });
    }
};
