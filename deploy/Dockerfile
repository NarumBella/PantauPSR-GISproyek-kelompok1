# Image produksi Pantau PSR: PHP 8.4 + Nginx (serversideup/php), aset React hasil build, dan Python untuk skrip citra.
# Dibangun dari folder proyek:  docker build -f deploy/Dockerfile -t pantau-psr .

# 1) dependensi PHP (tanpa paket pengembangan)
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --prefer-dist --ignore-platform-reqs --optimize-autoloader

# 2) aset front-end (Vite); ziggy dibaca dari vendor
FROM node:22-alpine AS aset
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
COPY --from=vendor /app/vendor ./vendor
RUN npm run build

# 3) aplikasi
FROM serversideup/php:8.4-fpm-nginx
USER root
RUN install-php-extensions pgsql pdo_pgsql exif gd \
    && apt-get update && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
COPY --chown=www-data:www-data . .
COPY --chown=www-data:www-data --from=vendor /app/vendor ./vendor
COPY --chown=www-data:www-data --from=aset /app/public/build ./public/build
# daftar paket dibuat ulang dari vendor produksi (cache dari laptop menyebut paket pengembangan)
RUN php artisan package:discover --ansi && chown -R www-data:www-data bootstrap/cache
# lingkungan Python untuk `php artisan citra:perbarui` (pengambilan citra Sentinel)
RUN python3 -m venv scripts/.venv && scripts/.venv/bin/pip install --no-cache-dir -r scripts/requirements.txt \
    && chown -R www-data:www-data scripts/.venv
USER www-data
ENV PHP_OPCACHE_ENABLE=1 \
    AUTORUN_ENABLED=true \
    AUTORUN_LARAVEL_MIGRATION=true \
    AUTORUN_LARAVEL_STORAGE_LINK=true \
    NGINX_WEBROOT=/var/www/html/public
