"""Ambil sungai (waterway=river) di sekitar Kabupaten Kampar dari OpenStreetMap lewat Overpass API (ODbL).
Keluaran: database/data/sungai_kampar.geojson, satu fitur MultiLineString per nama sungai; dipotong ke batas Kampar oleh LapisanReferensiSeeder.
Pemakaian: python scripts/sungai_osm.py  (cukup pustaka bawaan Python)"""
import json
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'database' / 'data'
UA = 'PantauPSR-TugasSIG/1.0 (proyek kuliah Politeknik Caltex Riau)'


def batas_kampar():
    geo = json.load(open(DATA / 'riau_kabupaten.geojson', encoding='utf-8'))
    g = [f for f in geo['features'] if f['properties']['nama'] == 'Kampar'][0]['geometry']
    titik = [p for poli in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]) for cincin in poli for p in cincin]
    return min(p[1] for p in titik), min(p[0] for p in titik), max(p[1] for p in titik), max(p[0] for p in titik)


s, w, n, e = batas_kampar()
q = f'[out:json][timeout:180];way["waterway"="river"]({s:.4f},{w:.4f},{n:.4f},{e:.4f});out geom;'
SERVER = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
el = None
for usaha in range(6):
    url = SERVER[usaha % len(SERVER)]
    try:
        req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=240) as r:
            el = json.load(r)['elements']
        break
    except Exception as err:
        print('gagal', url, err, '| coba lagi', flush=True)
        time.sleep(15)
if el is None:
    raise SystemExit('Server Overpass tidak bisa dihubungi, coba lagi nanti.')

per_nama = defaultdict(list)
for x in el:
    if len(x.get('geometry', [])) >= 2:
        per_nama[x.get('tags', {}).get('name', 'Sungai tanpa nama')].append([[p['lon'], p['lat']] for p in x['geometry']])

fitur = [{'type': 'Feature', 'properties': {'nama': nama, 'ruas': len(garis)}, 'geometry': {'type': 'MultiLineString', 'coordinates': garis}}
         for nama, garis in sorted(per_nama.items())]
json.dump({'type': 'FeatureCollection', 'sumber': 'OpenStreetMap contributors (ODbL), waterway=river, via Overpass API', 'features': fitur},
          open(DATA / 'sungai_kampar.geojson', 'w', encoding='utf-8'), ensure_ascii=False)
print('ruas:', len(el), '| sungai bernama:', len(fitur))
for f in fitur:
    print(' ', f['properties']['nama'], f['properties']['ruas'])
