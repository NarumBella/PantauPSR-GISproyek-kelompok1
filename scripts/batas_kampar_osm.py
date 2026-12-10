"""Ambil batas administrasi Kabupaten Kampar (admin_level 5) dari OpenStreetMap lewat Overpass API (ODbL).
Keluaran: database/data/kampar_osm.geojson (Polygon/MultiPolygon), dipakai LapisanReferensiSeeder menggantikan
batas Kampar versi ringkas geoBoundaries. Pemakaian: scripts/.venv/Scripts/python scripts/batas_kampar_osm.py"""
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

from shapely.geometry import LineString, mapping
from shapely.ops import polygonize, unary_union

DATA = Path(__file__).resolve().parent.parent / 'database' / 'data'
UA = 'PantauPSR-TugasSIG/1.0 (proyek kuliah Politeknik Caltex Riau)'
# kotak di sekitar Riau, supaya tidak tertukar dengan Kampar di negara lain
q = ('[out:json][timeout:180];'
     'rel["boundary"="administrative"]["admin_level"="5"]["name"~"^(Kabupaten )?Kampar$"](-1.0,100.0,1.5,102.5);'
     'out geom;')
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
if not el:
    raise SystemExit('Relasi batas Kampar tidak ditemukan atau server Overpass tidak bisa dihubungi.')

rel = el[0]
print('relasi', rel['id'], rel['tags'].get('name'), '| anggota', len(rel['members']))
garis = {'outer': [], 'inner': []}
for m in rel['members']:
    if m['type'] == 'way' and 'geometry' in m:
        garis['inner' if m.get('role') == 'inner' else 'outer'].append(LineString([(p['lon'], p['lat']) for p in m['geometry']]))
luar = unary_union(list(polygonize(unary_union(garis['outer']))))
if garis['inner']:
    luar = luar.difference(unary_union(list(polygonize(unary_union(garis['inner'])))))
if luar.is_empty:
    raise SystemExit('Gagal merakit poligon dari anggota relasi.')
fitur = {'type': 'Feature', 'properties': {'nama': 'Kampar', 'sumber': f'OpenStreetMap relasi {rel["id"]} (ODbL)'}, 'geometry': mapping(luar)}
(DATA / 'kampar_osm.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': [fitur]}), encoding='utf-8')
titik = sum(len(p.exterior.coords) for p in (luar.geoms if hasattr(luar, 'geoms') else [luar]))
print('tersimpan kampar_osm.geojson |', luar.geom_type, '| titik', titik, '| luas derajat', round(luar.area, 4))
