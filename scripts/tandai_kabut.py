"""Tandai bulan berkabut asap pada deret NDVI bulanan (database/data/deret_waktu_asli.json).

Kabut asap tipis sering lolos dari masker awan SCL Sentinel-2 dan menurunkan NDVI semua kebun sekaligus,
sedangkan radar VH Sentinel-1 tidak terpengaruh. Bulan dianggap berkabut bila median NDVI seluruh kebun
turun lebih dari AMBANG di bawah median keseluruhan. NDVI bulan itu dikosongkan (seperti bulan berawan);
nilai aslinya tetap disimpan di kolom ndvi_asli. Dipanggil otomatis oleh deret_waktu_asli.py, atau sendiri:
    scripts/.venv/Scripts/python scripts/tandai_kabut.py"""
import json
import statistics
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / 'database' / 'data' / 'deret_waktu_asli.json'
AMBANG = 0.15
MIN_KEBUN = 3


def tandai(data: dict) -> list[str]:
    bulanan = data['bulanan']
    for deret in bulanan.values():   # kembalikan dulu bila pernah ditandai, agar hasilnya sama setiap dijalankan
        for r in deret:
            if r.pop('kabut', False):
                r['ndvi'] = r.pop('ndvi_asli')
    semua_bulan = sorted({r['bulan'] for deret in bulanan.values() for r in deret})
    median_bulan = {}
    for b in semua_bulan:
        v = [r['ndvi'] for deret in bulanan.values() for r in deret if r['bulan'] == b and r['ndvi'] is not None]
        if len(v) >= MIN_KEBUN:
            median_bulan[b] = statistics.median(v)
    if not median_bulan:  # terlalu sedikit kebun (misalnya satu kebun hasil digitasi): tidak bisa dibandingkan antarkebun
        data['bulan_kabut'] = []
        return []
    acuan = statistics.median(median_bulan.values())
    kabut = [b for b, m in median_bulan.items() if m < acuan - AMBANG]
    for deret in bulanan.values():
        for r in deret:
            if r['bulan'] in kabut and r['ndvi'] is not None:
                r['ndvi_asli'], r['ndvi'], r['kabut'] = r['ndvi'], None, True
    data['bulan_kabut'] = kabut
    data['acuan_median_ndvi'] = round(acuan, 3)
    return kabut


if __name__ == '__main__':
    data = json.load(open(DATA))
    kabut = tandai(data)
    json.dump(data, open(DATA, 'w'), indent=1)
    print('acuan median NDVI:', data['acuan_median_ndvi'], '| bulan berkabut:', kabut)
