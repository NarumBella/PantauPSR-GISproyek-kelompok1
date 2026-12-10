<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Log asisten AI untuk audit: setiap pertanyaan, tool yang dipanggil beserta hasilnya, jawaban, dan pemakaian token.
 * Dipakai juga untuk uji konsistensi (pertanyaan yang sama diulang) sesuai target proposal.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('log_asisten', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('peran', 20);
            $table->text('pertanyaan');
            $table->string('kunci_pertanyaan', 32)->index();   // md5 pertanyaan yang dinormalkan, untuk mengelompokkan ulangan
            $table->unsignedSmallInteger('panjang_riwayat')->default(0);
            $table->text('jawaban')->nullable();
            $table->jsonb('langkah')->nullable();               // [{tool, input, hasil, galat}]
            $table->string('status', 20);                       // selesai, ditolak, batas_putaran, galat
            $table->text('pesan_galat')->nullable();
            $table->string('model')->nullable();
            $table->unsignedSmallInteger('putaran')->default(0);
            $table->unsignedInteger('token_masuk')->default(0);
            $table->unsignedInteger('token_keluar')->default(0);
            $table->unsignedInteger('token_cache')->default(0);
            $table->unsignedInteger('durasi_ms')->default(0);
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('log_asisten');
    }
};
