<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tabel inti Pantau PSR. Kolom geometri memakai PostGIS (SRID 4326, WGS84)
 * dan diberi indeks GIST agar kueri overlay, buffer, dan tumpang tindih cepat.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('CREATE EXTENSION IF NOT EXISTS postgis');

        Schema::create('koperasi', function (Blueprint $table) {
            $table->id();
            $table->string('nama');
            $table->string('kecamatan');
            $table->string('kabupaten')->default('Kampar');
            $table->string('ketua')->nullable();
            $table->string('telepon')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('peran', 20)->default('koperasi')->after('email');      // admin, petugas, koperasi
            $table->string('status', 20)->default('menunggu')->after('peran');      // menunggu, aktif, ditolak
            $table->foreignId('koperasi_id')->nullable()->after('status')->constrained('koperasi')->nullOnDelete();
            $table->string('telepon')->nullable()->after('koperasi_id');
        });

        Schema::create('kebun', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 10)->unique();
            $table->foreignId('koperasi_id')->constrained('koperasi')->cascadeOnDelete();
            $table->string('pemilik');
            $table->string('kecamatan');
            $table->decimal('luas_ha', 8, 2)->nullable();                 // dihitung PostGIS dari poligon
            $table->string('tahap_klaim')->nullable();                      // tahap terakhir yang dilaporkan
            $table->date('tanggal_klaim')->nullable();
            $table->boolean('ada_foto')->default(false);
            // hasil deteksi citra dan pembandingan klaim (diisi layanan DeteksiStatus)
            $table->string('status_citra', 20)->nullable();                // tua, tumbang, tumbuh, kurang
            $table->date('bulan_tumbang')->nullable();
            $table->string('sumber_deteksi')->nullable();
            $table->string('hasil_verifikasi', 10)->nullable();            // ok, bad, cek
            $table->text('alasan_verifikasi')->nullable();
            // hasil analisis spasial PostGIS
            $table->boolean('di_kawasan_hutan')->default(false);
            $table->boolean('di_buffer_sungai')->default(false);
            $table->integer('jarak_sungai_m')->nullable();
            $table->timestamps();
        });
        DB::statement('ALTER TABLE kebun ADD COLUMN geom geometry(Polygon, 4326) NOT NULL');
        DB::statement('CREATE INDEX kebun_geom_gist ON kebun USING GIST (geom)');

        Schema::create('deret_waktu', function (Blueprint $table) {
            $table->id();
            $table->foreignId('kebun_id')->constrained('kebun')->cascadeOnDelete();
            $table->date('bulan');
            $table->decimal('ndvi', 5, 3)->nullable();                      // null = citra optik tertutup awan
            $table->decimal('vh_db', 6, 2)->nullable();                     // hamburan balik Sentinel-1 VH (dB)
            $table->unique(['kebun_id', 'bulan']);
        });

        Schema::create('laporan_kemajuan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('kebun_id')->constrained('kebun')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();   // pengaju (koperasi)
            $table->string('tahap');
            $table->date('bulan_selesai');
            $table->text('catatan')->nullable();
            $table->string('foto_path')->nullable();
            $table->string('hasil_cek_citra', 10)->nullable();             // ok, bad, cek saat diajukan
            $table->text('alasan_cek_citra')->nullable();
            $table->string('status', 20)->default('diajukan');             // diajukan, disetujui, ditolak, kunjungan
            $table->foreignId('diverifikasi_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->text('catatan_petugas')->nullable();
            $table->timestamp('diverifikasi_at')->nullable();
            $table->timestamps();
        });

        Schema::create('lapisan_referensi', function (Blueprint $table) {
            $table->id();
            $table->string('jenis', 20);                                    // kabupaten, hutan, sungai
            $table->string('nama');
            $table->string('sumber')->nullable();
        });
        DB::statement('ALTER TABLE lapisan_referensi ADD COLUMN geom geometry(Geometry, 4326) NOT NULL');
        DB::statement('CREATE INDEX lapisan_referensi_geom_gist ON lapisan_referensi USING GIST (geom)');
    }

    public function down(): void
    {
        Schema::dropIfExists('lapisan_referensi');
        Schema::dropIfExists('laporan_kemajuan');
        Schema::dropIfExists('deret_waktu');
        Schema::dropIfExists('kebun');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('koperasi_id');
            $table->dropColumn(['peran', 'status', 'telepon']);
        });
        Schema::dropIfExists('koperasi');
    }
};
