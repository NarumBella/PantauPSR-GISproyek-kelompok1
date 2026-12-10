<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Riwayat setiap pengambilan citra (citra:perbarui), untuk mengukur waktu analisis per kebun (target proposal 3). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('riwayat_citra', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('jumlah_kebun');
            $table->text('kode_kebun');
            $table->string('bulan_akhir', 7);
            $table->unsignedInteger('durasi_detik');      // dari mulai unduh citra sampai status kebun tersimpan
            $table->boolean('berhasil');
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_citra');
    }
};
