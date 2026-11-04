# Pantau PSR

WebGIS pemantauan Peremajaan Sawit Rakyat (PSR) di Kabupaten Kampar, Riau. Proyek UAS mata kuliah Sistem Informasi Geografis, Kelompok 1, Politeknik Caltex Riau.

Sistem membandingkan tahap peremajaan yang dilaporkan koperasi dengan deret waktu citra satelit (NDVI Sentinel-2 dan VH Sentinel-1), lalu menampilkan hasilnya di peta untuk petugas verifikasi. Pada tahap progres ini data kebun dan citra masih **data dummy**.

**Teknologi:** Laravel 12 (PHP), React 19 + TypeScript + Inertia.js, Tailwind CSS, Leaflet, PostgreSQL 16 + PostGIS 3.4 (lewat Docker).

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

### 6. Siapkan aplikasi dan data dummy

```bash
php artisan key:generate
php artisan migrate:fresh --seed
php artisan storage:link
```

`migrate:fresh --seed` membuat semua tabel spasial lalu mengisi data dummy: 5 koperasi, 8 akun uji, 30 kebun di Kabupaten Kampar beserta deret NDVI/VH bulanan, batas kabupaten Riau, kawasan hutan, dan sungai.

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

Semua akun uji memakai kata sandi `password` (hanya untuk data dummy di lokal).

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

> `migrate:fresh --seed` menghapus semua data lalu mengisi ulang data dummy. Pakai juga perintah ini kapan saja ingin mengembalikan data ke kondisi awal.

## Masalah yang sering muncul

| Pesan / gejala | Penyebab dan solusi |
|---|---|
| `could not find driver` | Ekstensi `pdo_pgsql` belum aktif. Lihat langkah 1. |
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
| `database/seeders/` | Data dummy koperasi, akun, 30 kebun, deret waktu, lapisan referensi |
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
- Kebun, deret waktu citra, kawasan hutan, dan sungai: data contoh (dummy) untuk tahap progres.
