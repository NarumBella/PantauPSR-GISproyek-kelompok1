<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Titik survei lapangan (data riil): koordinat GPS, foto, dan atribut hasil survei kelompok.
 * Kolom hasil analisis diisi PostGIS setelah impor: kabupaten tempat titik berada dan kebun terdekat.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('titik_survei', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 20)->unique();
            $table->string('foto')->nullable();                    // nama file di lembar survei
            $table->string('foto_path')->nullable();               // lokasi foto di disk public bila sudah diunggah
            $table->string('desa_kelurahan')->nullable();
            $table->string('kecamatan')->nullable();
            $table->string('kabupaten_kota')->nullable();
            $table->string('nama_jalan_akses')->nullable();
            $table->string('kondisi_tanaman', 20)->nullable();     // Sawit tua, Tumbang, Land clearing, Baru tanam, TBM
            $table->decimal('perkiraan_umur_tahun', 5, 1)->nullable();
            $table->decimal('perkiraan_luas_ha', 8, 2)->nullable();
            $table->date('tanggal_survei')->nullable();
            $table->string('surveyor')->nullable();
            $table->text('keterangan')->nullable();
            // hasil analisis PostGIS
            $table->string('kabupaten_terdeteksi')->nullable();
            $table->foreignId('kebun_terdekat_id')->nullable()->constrained('kebun')->nullOnDelete();
            $table->integer('jarak_kebun_m')->nullable();
            $table->timestamps();
        });
        DB::statement('ALTER TABLE titik_survei ADD COLUMN geom geometry(Point, 4326) NOT NULL');
        DB::statement('CREATE INDEX titik_survei_geom_gist ON titik_survei USING GIST (geom)');
    }

    public function down(): void
    {
        Schema::dropIfExists('titik_survei');
    }
};
