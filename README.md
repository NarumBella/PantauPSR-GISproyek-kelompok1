# Pantau PSR

WebGIS pemantauan Peremajaan Sawit Rakyat (PSR) di Kabupaten Kampar, Riau. Proyek UAS mata kuliah Sistem Informasi Geografis, Kelompok 1, Politeknik Caltex Riau.

Sistem membandingkan tahap peremajaan yang dilaporkan koperasi dengan deret waktu citra satelit (NDVI Sentinel-2 dan VH Sentinel-1), lalu menampilkan hasilnya di peta untuk petugas verifikasi. Data kebun, citra, survei, dan sungai sudah **data asli** (lihat [Sumber data](#sumber-data)); koperasi, akun, dan kawasan hutan masih contoh karena data peserta PSR dari Disbunnakkeswan Kampar belum tersedia.

**Teknologi:** Laravel 12 (PHP), React 19 + TypeScript + Inertia.js, Tailwind CSS, Leaflet, PostgreSQL 16 + PostGIS 3.4 (lewat Docker).

## Fitur

| Fitur | Keterangan |
|---|---|
| Peta kebun | Poligon kebun, batas kabupaten, sungai OSM dan buffer 100 m, titik survei berfoto, kueri radius (ST_DWithin) |
| Deteksi status dari citra | Deret NDVI Sentinel-2 dan VH Sentinel-1 bulanan asli; tumbang dikonfirmasi NDVI berikutnya atau radar; bulan berkabut asap dikecualikan |
| Laporan dan verifikasi | Koperasi melapor tahap, sistem langsung mencocokkan dengan citra, petugas memutuskan |
| Geotag foto lapangan | Lokasi GPS (EXIF) foto dicek terhadap poligon kebun; foto di luar kebun atau tanpa GPS ditandai |
| Digitasi poligon | Menggambar dan mengubah batas kebun di peta (admin dan koperasi), divalidasi PostGIS: valid, di dalam Kampar, tidak tumpang tindih |
| Asisten AI | Tanya-jawab dengan LLM (bawaan Gemini, bisa diganti Groq atau Claude API); semua angka dari tool yang menghitung pasti di PostGIS, sesuai hak akses pengguna |
| Data survei | Impor CSV dan foto survei, tautan otomatis ke kebun terdekat |
| Dashboard dan pengguna | Ringkasan per peran, persetujuan akun koperasi, pengaturan peran |

---

## Panduan menjalankan di laptop sendiri

Ikuti urutannya dari atas. Perintah dijalankan di terminal (PowerShell, Git Bash, atau terminal VS Code) dari dalam folder proyek.

### 1. Siapkan perangkat lunak

| Perangkat | Versi | Cara cek | Catatan |
|---|---|---|---|
| Git | terbaru | `git --version` | https://git-scm.com |
| PHP | 8.2 atau lebih baru (disarankan 8.4) | `php -v` | Bisa lewat [Laragon](https://laragon.org) atau [PHP untuk Windows](https://windows.php.net/download) |
| Composer | 2.x | `composer -V` | https://getcomposer.org |
| Node.js + npm | 20 atau lebih baru | `node -v` dan `npm -v` | https://nodejs.org (pilih LTS) |
| Docker Desktop | terbaru | `docker -v` | https://www.docker.com/products/docker-desktop. Dipakai untuk menjalankan PostgreSQL + PostGIS, jadi tidak perlu memasang PostgreSQL manual |

**Ekstensi PHP yang wajib aktif:** `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `fileinfo`, `curl`, `zip`.

Cek dengan:

```bash
php -m
```

Kalau `pdo_pgsql` atau `pgsql` belum ada, buka `php.ini` (lokasinya terlihat di `php --ini`), cari baris `;extension=pdo_pgsql` dan `;extension=pgsql`, hapus tanda `;` di depannya, simpan, lalu tutup dan buka lagi terminal.

### 2. Clone repositori

```bash
git clone https://github.com/NarumBella/PantauPSR-GISproyek-kelompok1.git
cd PantauPSR-GISproyek-kelompok1
```

### 3. Buat file `.env`

```bash
cp .env.example .env
```

(Di Command Prompt Windows: `copy .env.example .env`.)

Buka `.env`, lalu ganti `DB_PASSWORD=ganti_password_lokal` dengan kata sandi bebas, misalnya `DB_PASSWORD=rahasia123`. Kata sandi ini dipakai untuk membuat basis data di Docker, jadi cukup diisi sekali dan jangan diubah lagi setelah langkah 4.

> File `.env` tidak ikut di-push ke GitHub. Setiap anggota membuat `.env` sendiri.

### 4. Nyalakan basis data PostGIS

Pastikan Docker Desktop sudah terbuka dan statusnya *running*, lalu:

```bash
docker compose up -d
```

Cek container-nya sudah sehat (tunggu sampai ada tulisan `healthy`):

```bash
docker ps
```

### 5. Pasang dependensi

```bash
composer install
npm install
```

### 6. Siapkan aplikasi dan data

```bash
php artisan key:generate
php artisan migrate:fresh --seed
php artisan storage:link
```

`migrate:fresh --seed` membuat semua tabel spasial lalu mengisi:

- **data asli**: 30 kebun sawit rakyat hasil survei citra Kelompok 1 beserta deret NDVI Sentinel-2 dan VH Sentinel-1 bulanan Jan 2021 sampai Nov 2026, 30 titik survei dengan fotonya (menu Data Survei), sungai OpenStreetMap, dan batas kabupaten Riau;
- **data contoh**: 5 koperasi, 8 akun uji, dan satu kawasan hutan.

Kebun asli belum punya pemilik dan klaim tahap (pemilik tertulis "Belum diketahui"). Untuk mencoba alur verifikasi, masuk sebagai koperasi lalu ajukan laporan tahap: sistem langsung membandingkannya dengan citra asli kebun itu.

### 7. Jalankan

Buka **dua terminal** di folder proyek:

```bash
php artisan serve
```

```bash
npm run dev
```

Lalu buka **http://127.0.0.1:8000** di peramban.

Kalau tidak sedang mengubah tampilan, terminal kedua bisa diganti dengan `npm run build` sekali saja, lalu cukup jalankan `php artisan serve`.

### 8. Masuk dengan akun uji

Semua akun uji memakai kata sandi `password` (hanya untuk lokal).

| Email | Peran |
|---|---|
| admin@pantaupsr.test | Admin BPDP: semua kebun, persetujuan akun, pengaturan peran |
| petugas@pantaupsr.test | Petugas verifikasi: memutuskan laporan |
| koperasi1@pantaupsr.test sampai koperasi5@pantaupsr.test | Koperasi: hanya kebun sendiri, mengajukan laporan |
| daftar.baru@pantaupsr.test | Koperasi yang masih menunggu persetujuan admin |

---

## Menjalankan lagi di hari berikutnya

1. Buka Docker Desktop (container `pantaupsr-db` akan menyala sendiri).
2. `php artisan serve` dan `npm run dev`.

Setelah `git pull`, jalankan juga bila ada perubahan dependensi atau tabel:

```bash
composer install
npm install
php artisan migrate:fresh --seed
```

> `migrate:fresh --seed` menghapus semua data lalu mengisi ulang data awal. Pakai juga perintah ini kapan saja ingin mengembalikan data ke kondisi awal.

## Asisten AI (opsional)

Asisten AI memanggil model bahasa dengan *function calling*: model memilih tool, server menghitungnya di PostGIS, lalu model merangkai jawaban. Penyedia diatur di `.env`.

**Gemini (bawaan, ada tingkat gratis).** Buat key di https://aistudio.google.com/apikey (pakai akun Google pribadi), lalu isi:

```dotenv
ASISTEN_PENYEDIA=gemini
ASISTEN_URL=https://generativelanguage.googleapis.com/v1beta/openai
ASISTEN_MODEL=gemini-3.5-flash-lite
ASISTEN_API_KEY=isi-key-gemini
ASISTEN_PENALARAN=low
```

`gemini-3.5-flash-lite` menjawab sekitar 1,5 detik. `gemini-3.8-flash` di tingkat gratis bisa butuh lebih dari 1 menit per permintaan. Penyedia lain yang kompatibel OpenAI juga bisa dipakai dengan mengganti `ASISTEN_URL` dan `ASISTEN_MODEL`, misalnya Groq (`https://api.groq.com/openai/v1`, model `openai/gpt-oss-120b`) atau Ollama lokal (`http://localhost:11434/v1`, tanpa key).

**Claude API (berbayar per token, model `claude-opus-5-5`).** Isi `ASISTEN_PENYEDIA=claude` dan `ANTHROPIC_API_KEY`.

Tanpa key, menu Asisten AI tetap terbuka tetapi menampilkan pesan bahwa kredensial belum diatur. Jangan commit key ke Git. Setiap pertanyaan tercatat di menu Log Asisten (admin).

## Deploy

Panduan demo lewat Cloudflare Tunnel dan deploy ke VPS (Docker, PostGIS, HTTPS otomatis) ada di [deploy/PANDUAN-DEPLOY.md](deploy/PANDUAN-DEPLOY.md).

## Masalah yang sering muncul

| Pesan / gejala | Penyebab dan solusi |
|---|---|
| `could not find driver` | Ekstensi `pdo_pgsql` belum aktif. Lihat langkah 1. |
| `cURL error 77: error setting certificate file` | Path sertifikat di `php.ini` (`curl.cainfo`, `openssl.cafile`) menunjuk berkas yang tidak ada. Arahkan ke `cacert.pem` yang ada, misalnya di folder `etc/ssl` Laragon. |
| `SQLSTATE[08006] ... Connection refused` | Docker Desktop belum jalan atau container belum `healthy`. Jalankan `docker compose up -d` lalu tunggu. |
| `password authentication failed` | `DB_PASSWORD` di `.env` diubah setelah container dibuat. Kembalikan ke kata sandi awal, atau hapus volume lalu buat ulang: `docker compose down -v`, `docker compose up -d`, `php artisan migrate:fresh --seed`. |
| `ports are not available ... 5432` | Port 5432 dipakai PostgreSQL lain di laptop. Ganti `DB_PORT=5433` di `.env`, lalu `docker compose up -d` lagi. |
| `Vite manifest not found` | Jalankan `npm run dev` (atau `npm run build`). |
| Halaman `No application encryption key` | Jalankan `php artisan key:generate`. |
| Peta abu-abu tanpa gambar | Perlu koneksi internet untuk memuat peta dasar OpenStreetMap atau citra Esri. |

## Struktur kode penting

| Lokasi | Isi |
|---|---|
| `database/migrations/2026_11_04_000001_create_tabel_pantau_psr.php` | Tabel spasial (geometry SRID 4326 + indeks GIST) |
| `database/seeders/` | Pengisi data: lapisan referensi, koperasi dan akun uji, kebun dan deret waktu asli, titik survei |
| `database/data/` | Data asli yang dibaca seeder: `kebun_survei.json`, `deret_waktu_asli.json`, `survei_kelompok.csv`, `foto_survei/`, `sungai_kampar.geojson`, `riau_kabupaten.geojson` |
| `scripts/` | Skrip Python pengambil data asli (citra Sentinel, sungai OSM) dan pembuat titik ilustrasi landing page |
| `app/Services/DeteksiStatus.php` | Deteksi titik patahan NDVI/VH dan pembandingan klaim |
| `app/Services/AnalisisSpasial.php` | Luas, overlay hutan, buffer sungai, validasi poligon (PostGIS) |
| `app/Http/Controllers/` | Peta, kebun, laporan, dashboard, pengguna |
| `app/Http/Middleware/PastikanPeran.php`, `PastikanAkunAktif.php` | Hak akses per peran dan status akun |
| `routes/web.php` | Daftar rute dan pembagian hak akses |
| `resources/js/pages/` | Halaman React (peta, dashboard, laporan, dll.) |
| `resources/js/components/` | Komponen bersama (grafik, ilustrasi orbit, lencana) |

## Cara kerja tim di Git

```bash
git pull                          # ambil perubahan terbaru dulu
git checkout -b fitur/nama-fitur  # kerjakan di branch sendiri
git add .
git commit -m "Tambah fitur ..."
git push -u origin fitur/nama-fitur
```

Lalu buat Pull Request di GitHub agar dicek anggota lain sebelum digabung ke `main`.

## Sumber data

- Batas kabupaten/kota Riau: [geoBoundaries](https://www.geoboundaries.org) IDN ADM2 (sumber BPS), lisensi CC BY 3.0 IGO.
- Lokasi, poligon blok, dan tahun tanam kebun: peta sawit rakyat [Descals dkk. (2024)](https://zenodo.org/records/13379129), CC-BY-4.0, dipilih dan diverifikasi visual oleh Kelompok 1 pada citra Esri World Imagery.
- Deret waktu: Copernicus Sentinel-2 L2A (NDVI, koreksi offset baseline 04.00, awan dibuang lewat SCL) dan Sentinel-1 RTC (VH), dibaca dari [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com).
- Sungai: OpenStreetMap contributors, ODbL (`waterway=river`, dipotong ke batas Kampar).
- Titik survei: spreadsheet survei Kelompok 1 dan foto citra Esri World Imagery (Esri, Maxar, Earthstar Geographics).
- Koperasi, akun uji, dan kawasan hutan: data contoh (peta kawasan hutan KLHK belum tersedia terbuka).

## Memperbarui data citra

Data di `database/data/` sudah ikut di repo, jadi langkah ini **tidak perlu** untuk menjalankan aplikasi. Jalankan hanya bila ingin mengambil ulang citra terbaru atau mengganti daftar kebun (butuh Python 3.11 ke atas):

```bash
py -m venv scripts/.venv
scripts/.venv/Scripts/python -m pip install -r scripts/requirements.txt
scripts/.venv/Scripts/python scripts/deret_waktu_asli.py   # NDVI dan VH bulanan, sekitar 30 sampai 60 menit
scripts/.venv/Scripts/python scripts/sungai_osm.py         # sungai OpenStreetMap, sekitar 1 menit
php artisan migrate:fresh --seed
php scripts/peta_landing.php                               # titik kebun di ilustrasi landing page
```

Kebun baru hasil digitasi belum punya deret citra. Ambil citranya (sekitar 3 menit per kebun) dengan:

```bash
php artisan citra:perbarui          # semua kebun yang belum punya deret
php artisan citra:perbarui D01      # kebun tertentu
```
