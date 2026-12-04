<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Lokasi GPS (EXIF) foto lapangan pada laporan kemajuan dan hasil pengecekannya terhadap poligon kebun. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('laporan_kemajuan', function (Blueprint $table) {
            $table->decimal('foto_lat', 10, 7)->nullable()->after('foto_path');
            $table->decimal('foto_lng', 10, 7)->nullable()->after('foto_lat');
            $table->timestamp('foto_diambil_at')->nullable()->after('foto_lng');
            $table->integer('foto_jarak_m')->nullable()->after('foto_diambil_at');       // jarak titik foto ke poligon kebun, 0 = di dalam
            $table->string('foto_geotag', 20)->nullable()->after('foto_jarak_m');         // di_kebun, di_luar, tanpa_gps
        });
    }

    public function down(): void
    {
        Schema::table('laporan_kemajuan', function (Blueprint $table) {
            $table->dropColumn(['foto_lat', 'foto_lng', 'foto_diambil_at', 'foto_jarak_m', 'foto_geotag']);
        });
    }
};
