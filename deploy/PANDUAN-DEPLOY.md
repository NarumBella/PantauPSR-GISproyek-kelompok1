# Panduan Deploy Pantau PSR

Ada dua cara menampilkan Pantau PSR selain di `localhost`:

1. **Demo sementara dari laptop** (tanpa VPS): laptop tetap menjalankan web, lalu dibuka ke internet lewat Cloudflare Tunnel. Cocok untuk presentasi.
2. **VPS** (permanen): web berjalan di server dengan Docker dan HTTPS otomatis.

---

## 1. Demo sementara dari laptop (Cloudflare Tunnel, gratis, tanpa akun)

Syarat: web sudah jalan di laptop (`php artisan serve` dan `npm run build`, lihat README), dan Docker Desktop menyala.

1. Unduh `cloudflared` untuk Windows dari halaman resmi Cloudflare: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
2. Jalankan:

   ```bash
   cloudflared tunnel --url http://localhost:8000
   ```

3. Terminal menampilkan alamat seperti `https://kata-acak.trycloudflare.com`. Alamat itu bisa dibuka dari HP atau laptop dosen selama terminal tetap terbuka.
4. Ubah `APP_URL` di `.env` menjadi alamat tersebut, lalu jalankan `php artisan config:clear`, agar tautan dan foto memakai alamat publik.

Catatan: alamat berganti setiap kali `cloudflared` dijalankan ulang, dan web hanya bisa dibuka selama laptop menyala. Jangan pakai akun uji berkata sandi `password` untuk demo yang dibuka lama di internet; ganti kata sandinya dulu.

---

## 2. VPS (Ubuntu 22.04/24.04, minimal 2 GB RAM)

### 2.1 Siapkan server

```bash
# di VPS, sebagai root atau pengguna sudo
curl -fsSL https://get.docker.com | sh
git clone https://github.com/NarumBella/PantauPSR-GISproyek-kelompok1.git pantau-psr
cd pantau-psr
cp .env.example .env
```

### 2.2 Isi `.env`

Ubah minimal baris berikut:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://pantaupsr.contoh.id        # domain yang sudah diarahkan (A record) ke IP VPS
DOMAIN=pantaupsr.contoh.id                 # sama dengan APP_URL tanpa https://; tanpa domain isi :80
DB_PASSWORD=kata-sandi-panjang-acak        # jangan pakai kata sandi lokal
ASISTEN_API_KEY=                           # key Gemini (tingkat gratis) untuk mengaktifkan Asisten AI
```

Lalu buat kunci aplikasi:

```bash
docker run --rm -v "$PWD":/app -w /app php:8.4-cli php -r "echo 'base64:'.base64_encode(random_bytes(32)).PHP_EOL;"
# salin hasilnya ke APP_KEY= di .env
```

### 2.3 Jalankan

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build
```

Migrasi dan `storage:link` berjalan otomatis saat kontainer aplikasi mulai. Isi data awal (kebun, deret citra, titik survei, sungai, akun) **sekali saja**:

```bash
docker compose -f deploy/docker-compose.prod.yml exec app php artisan db:seed --force
```

Buka `https://domain-anda`. Caddy mengurus sertifikat HTTPS otomatis (butuh port 80 dan 443 terbuka).

### 2.4 Setelah ada perubahan kode

```bash
git pull
docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build
```

### 2.5 Perintah berguna

| Tujuan | Perintah |
|---|---|
| Melihat log aplikasi | `docker compose -f deploy/docker-compose.prod.yml logs -f app` |
| Mengambil citra Sentinel kebun baru (hasil digitasi) | `docker compose -f deploy/docker-compose.prod.yml exec app php artisan citra:perbarui` |
| Mengganti kata sandi akun uji | `docker compose -f deploy/docker-compose.prod.yml exec app php artisan tinker` |
| Cadangan basis data | `docker compose -f deploy/docker-compose.prod.yml exec db pg_dump -U pantau_psr pantau_psr > cadangan.sql` |

### 2.6 Keamanan sebelum dibuka publik

- Ganti kata sandi semua akun uji (`admin@pantaupsr.test` dan lainnya), atau hapus akun yang tidak dipakai.
- Pastikan `APP_DEBUG=false`.
- `ASISTEN_API_KEY` (dan `ANTHROPIC_API_KEY` bila memakai Claude) hanya di `.env` server; jangan di-commit ke Git.
- Batasi akses SSH (kunci SSH, bukan kata sandi) dan buka hanya port 22, 80, 443.
