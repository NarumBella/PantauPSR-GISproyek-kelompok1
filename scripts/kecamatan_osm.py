"""Ambil nama dan titik tengah kecamatan se-Provinsi Riau (admin_level 6) dari OpenStreetMap lewat Overpass API (ODbL).
Keluaran: database/data/kecamatan_riau_osm.geojson (Point per kecamatan), dipakai LapisanReferensiSeeder untuk label
nama daerah di peta. Pemakaian: scripts/.venv/Scripts/python scripts/kecamatan_osm.py"""
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'database' / 'data'
UA = 'PantauPSR-TugasSIG/1.0 (proyek kuliah Politeknik Caltex Riau)'
# kotak koordinat Riau dipecah per 1 derajat supaya kueri ringan untuk server Overpass yang sibuk; kecamatan provinsi
# tetangga di tepi kotak disaring di PostGIS (LapisanReferensiSeeder::kecamatan). "out center" cukup untuk label.
SERVER = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']


def ambil(s, w, n, e):
    q = f'[out:json][timeout:180];rel["boundary"="administrative"]["admin_level"="6"]({s},{w},{n},{e});out center tags;'
    for usaha in range(12):
        url = SERVER[usaha % len(SERVER)]
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=240) as r:
                return json.load(r)['elements']
        except Exception as err:
            print('  gagal', url.split('/')[2], err, '| coba lagi', flush=True)
            time.sleep(20 + 10 * usaha)
    raise SystemExit(f'Kotak {s},{w},{n},{e} gagal diambil; server Overpass tidak bisa dihubungi.')


# kotak yang sudah berhasil disimpan sementara, jadi bila server putus skrip cukup dijalankan ulang untuk melanjutkan
SIMPAN = Path(__file__).resolve().parent.parent / 'storage' / 'app' / 'kecamatan_osm_kotak.json'
selesai = json.load(open(SIMPAN, encoding='utf-8')) if SIMPAN.exists() else {}
semua = {}
for daftar in selesai.values():
    for e in daftar:
        semua[e['id']] = e
lintang = [-1.15, -0.15, 0.85, 1.85, 2.95]
bujur = [100.0, 101.0, 102.0, 103.0, 103.85]
for i in range(len(lintang) - 1):
    for j in range(len(bujur) - 1):
        kunci = f'{i},{j}'
        if kunci in selesai:
            continue
        hasil = ambil(lintang[i], bujur[j], lintang[i + 1], bujur[j + 1])
        selesai[kunci] = hasil
        json.dump(selesai, open(SIMPAN, 'w', encoding='utf-8'))
        for e in hasil:
            semua[e['id']] = e
        print(f'kotak {i},{j}: {len(hasil)} relasi, total unik {len(semua)}', flush=True)
        time.sleep(3)
el = list(semua.values())
SIMPAN.unlink()

fitur = []
for e in el:
    nama = (e.get('tags', {}).get('name') or '').strip()
    if not nama or 'center' not in e:
        continue
    # OSM kadang menulis "Kecamatan X"; label cukup nama daerahnya
    for awalan in ('Kecamatan ', 'Kec. '):
        if nama.startswith(awalan):
            nama = nama[len(awalan):]
    fitur.append({'type': 'Feature',
                  'properties': {'nama': nama, 'osm_id': e['id']},
                  'geometry': {'type': 'Point', 'coordinates': [round(e['center']['lon'], 6), round(e['center']['lat'], 6)]}})
fitur.sort(key=lambda f: f['properties']['nama'])
keluar = DATA / 'kecamatan_riau_osm.geojson'
json.dump({'type': 'FeatureCollection', 'sumber': 'OpenStreetMap (ODbL), Overpass API, admin_level 6 di sekitar Provinsi Riau',
           'features': fitur}, open(keluar, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(fitur), 'kecamatan ->', keluar.name, keluar.stat().st_size, 'byte')
