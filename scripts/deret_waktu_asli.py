"""Deret waktu bulanan asli untuk 30 kebun final: NDVI Sentinel-2 L2A (median bulanan, piksel awan dibuang via SCL,
koreksi offset baseline 04.00) dan VH Sentinel-1 RTC (median bulanan, dB). Sumber: Microsoft Planetary Computer, tanpa akun.
Masukan: database/data/kebun_survei.json (30 kebun hasil survei kelompok)
Keluaran: database/data/deret_waktu_asli.json, dibaca KebunSeeder.
Pemakaian (dari folder proyek):
    py -m venv scripts/.venv
    scripts/.venv/Scripts/python -m pip install -r scripts/requirements.txt
    scripts/.venv/Scripts/python scripts/deret_waktu_asli.py
Lama proses sekitar 15 sampai 60 menit, tergantung koneksi dan luas wilayah.
Untuk kebun tertentu (dipakai `php artisan citra:perbarui`):
    scripts/.venv/Scripts/python scripts/deret_waktu_asli.py --masukan kebun.json --keluaran hasil.json --akhir 2026-11
    (kebun.json berisi daftar {kode, lat, lng, geom?})
Bila kebun membawa poligon (geom, GeoJSON), nilai dihitung dari piksel di dalam poligon yang diperkecil 10 m dari tepinya
(buffer negatif, agar tidak tercampur jalan atau kebun tetangga). Tanpa poligon dipakai kotak 100 x 100 m di sekitar titik."""
import argparse
import json
import sys
import time
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import planetary_computer as pc
import rasterio
from pyproj import Transformer
from pystac_client import Client
from rasterio.features import geometry_mask
from rasterio.windows import from_bounds
from rasterio.windows import transform as transform_jendela
from shapely.geometry import Point, shape
from shapely.ops import transform as proyeksikan

sys.stdout.reconfigure(encoding='utf-8')
DATA = Path(__file__).resolve().parent.parent / 'database' / 'data'
arg = argparse.ArgumentParser(description='Deret NDVI Sentinel-2 dan VH Sentinel-1 bulanan per kebun')
arg.add_argument('--masukan', default=str(DATA / 'kebun_survei.json'), help='JSON daftar kebun {kode, lat, lng}')
arg.add_argument('--keluaran', default=str(DATA / 'deret_waktu_asli.json'))
arg.add_argument('--akhir', default='2026-11', help='bulan terakhir, YYYY-MM')
arg = arg.parse_args()
TH_AKHIR, BL_AKHIR = map(int, arg.akhir.split('-'))
MULAI, AKHIR = '2021-01-01', f'{arg.akhir}-28'
BUF = 50
kebun = json.load(open(arg.masukan, encoding='utf-8'))
bbox = [min(k['lng'] for k in kebun) - 0.01, min(k['lat'] for k in kebun) - 0.01, max(k['lng'] for k in kebun) + 0.01, max(k['lat'] for k in kebun) + 0.01]
cat = Client.open('https://planetarycomputer.microsoft.com/api/stac/v1', modifier=pc.sign_inplace)

s2 = list(cat.search(collections=['sentinel-2-l2a'], bbox=bbox, datetime=f'{MULAI}/{AKHIR}', query={'eo:cloud_cover': {'lt': 60}}).items())
s1 = list(cat.search(collections=['sentinel-1-rtc'], bbox=bbox, datetime=f'{MULAI}/{AKHIR}').items())
print('adegan S2:', len(s2), '| adegan S1:', len(s1), flush=True)

BUFFER_TEPI_M = 10
_poligon = {}


def area(k, crs, transform_raster):
    """Jendela baca dan fungsi masker untuk satu kebun pada CRS raster tertentu."""
    t = Transformer.from_crs('EPSG:4326', crs, always_xy=True)
    if k.get('geom'):
        kunci = (k['kode'], str(crs))
        if kunci not in _poligon:
            poli = proyeksikan(lambda x, y, z=None: t.transform(x, y), shape(k['geom']))
            kecil = poli.buffer(-BUFFER_TEPI_M)
            _poligon[kunci] = kecil if not kecil.is_empty and kecil.area > 0 else poli
        poli = _poligon[kunci]
        w = from_bounds(*poli.bounds, transform_raster)

        def masker(bentuk):
            return geometry_mask([poli], out_shape=bentuk, transform=transform_jendela(w, transform_raster), invert=True)
        return w, masker
    x, y = t.transform(k['lng'], k['lat'])
    return from_bounds(x - BUF, y - BUF, x + BUF, y + BUF, transform_raster), (lambda bentuk: np.ones(bentuk, dtype=bool))


obs_s2 = defaultdict(list)   # kode -> [(tanggal, ndvi)]
obs_s1 = defaultdict(list)   # kode -> [(tanggal, vh_db)]


def coba(fungsi, it):
    for usaha in range(4):
        try:
            return fungsi(it)
        except Exception as e:
            if usaha == 3:
                print('gagal', it.id, type(e).__name__, flush=True)
            time.sleep(2 + usaha * 3)


def baca_s2(it):
    jejak = shape(it.geometry)
    di = [k for k in kebun if jejak.contains(Point(k['lng'], k['lat']))]
    if not di:
        return
    tgl = it.datetime.date().isoformat()
    offset = 1000.0 if float(it.properties.get('s2:processing_baseline', '0') or 0) >= 4.0 else 0.0
    with rasterio.open(it.assets['B04'].href) as sm, rasterio.open(it.assets['B08'].href) as sn, rasterio.open(it.assets['SCL'].href) as ss:
        for k in di:
            w, masker = area(k, sm.crs, sm.transform)
            m0 = sm.read(1, window=w, boundless=True, fill_value=0).astype('float32')
            n0 = sn.read(1, window=w, boundless=True, fill_value=0).astype('float32')
            m, n = np.clip(m0 - offset, 1, None), np.clip(n0 - offset, 1, None)
            w_scl, _ = area(k, ss.crs, ss.transform)
            scl = ss.read(1, window=w_scl, boundless=True, fill_value=0, out_shape=m.shape)
            dalam = masker(m.shape)
            bersih = np.isin(scl, [4, 5]) & (m0 > 0) & (n0 > 0) & dalam
            # minimal 60 % piksel di dalam kebun bebas awan
            if dalam.sum() > 0 and bersih.sum() / dalam.sum() >= 0.6:
                obs_s2[k['kode']].append((tgl, float(np.median(((n - m) / (n + m))[bersih]))))


def baca_s1(it):
    jejak = shape(it.geometry)
    di = [k for k in kebun if jejak.contains(Point(k['lng'], k['lat']))]
    if not di or 'vh' not in it.assets:
        return
    tgl = it.datetime.date().isoformat()
    with rasterio.open(it.assets['vh'].href) as s:
        for k in di:
            w, masker = area(k, s.crs, s.transform)
            v = s.read(1, window=w, boundless=True, fill_value=0).astype('float32')
            v = v[masker(v.shape) & np.isfinite(v) & (v > 0)]
            if v.size >= 20:
                obs_s1[k['kode']].append((tgl, float(10 * np.log10(np.median(v)))))


mulai = time.time()
for nama, daftar, f in [('S2', s2, baca_s2), ('S1', s1, baca_s1)]:
    with ThreadPoolExecutor(max_workers=16) as ex:
        for i, _ in enumerate(ex.map(lambda it: coba(f, it), daftar), start=1):
            if i % 100 == 0:
                print(f'{nama} {i}/{len(daftar)}, {time.time() - mulai:.0f} detik', flush=True)

bulan = []
y, m = 2021, 1
while (y, m) <= (TH_AKHIR, BL_AKHIR):
    bulan.append(f'{y}-{m:02d}')
    y, m = (y + 1, 1) if m == 12 else (y, m + 1)

hasil = {}
for k in kebun:
    per_s2, per_s1 = defaultdict(list), defaultdict(list)
    for t, v in obs_s2[k['kode']]:
        per_s2[t[:7]].append(v)
    for t, v in obs_s1[k['kode']]:
        per_s1[t[:7]].append(v)
    hasil[k['kode']] = [{'bulan': b, 'ndvi': round(float(np.median(per_s2[b])), 3) if per_s2[b] else None,
                         'vh_db': round(float(np.median(per_s1[b])), 2) if per_s1[b] else None,
                         'n_s2': len(per_s2[b]), 'n_s1': len(per_s1[b])} for b in bulan]
keluaran = {'sumber': 'Sentinel-2 L2A dan Sentinel-1 RTC, Microsoft Planetary Computer', 'dibuat': time.strftime('%Y-%m-%d'),
            'obs_s2': {k: sorted(v) for k, v in obs_s2.items()}, 'obs_s1': {k: sorted(v) for k, v in obs_s1.items()}, 'bulanan': hasil}
sys.path.insert(0, str(Path(__file__).resolve().parent))
from tandai_kabut import tandai  # noqa: E402

print('bulan berkabut asap:', tandai(keluaran))
json.dump(keluaran, open(arg.keluaran, 'w'), indent=1)
print('selesai', f'{time.time() - mulai:.0f} detik')
for k in kebun:
    d = hasil[k['kode']]
    print(k['kode'], k.get('kondisi', ''), '| bulan NDVI:', sum(1 for r in d if r['ndvi'] is not None), '| bulan VH:', sum(1 for r in d if r['vh_db'] is not None))
