import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import L from '@/lib/leaflet-global';
import { angka } from '@/lib/status';
import { cn } from '@/lib/utils';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import { router } from '@inertiajs/react';
import type { Polygon } from 'geojson';
import { CheckCircle2, CircleAlert, Droplets, PenLine, TreePine, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMap } from 'react-leaflet';

export type ModeDigitasi = { mode: 'baru' } | { mode: 'ubah'; id: number; kode: string; geometri: Polygon };

export interface PilihanKebun {
    kecamatan: string[];
    koperasi: { id: number; nama: string }[];
}

interface HasilCek {
    valid: boolean;
    luas_ha: number;
    di_kampar: boolean;
    tumpang_tindih: string | null;
    di_kawasan_hutan: boolean;
    jarak_sungai_m: number | null;
    masalah: string[];
}

const GAYA = { color: '#2563eb', weight: 3, fillColor: '#2563eb', fillOpacity: 0.2 };

/** Ambil token XSRF dari cookie Laravel untuk permintaan fetch biasa. */
function tokenXsrf() {
    const c = document.cookie.split('; ').find((x) => x.startsWith('XSRF-TOKEN='));
    return c ? decodeURIComponent(c.slice(11)) : '';
}

/**
 * Alat gambar di dalam peta (Leaflet-Geoman). Mode "baru": menggambar poligon baru lalu bisa digeser titiknya.
 * Mode "ubah": poligon kebun yang dipilih langsung bisa diedit. Setiap perubahan dikirim lewat onGeometri.
 */
export function AlatDigitasi({ mode, onGeometri }: { mode: ModeDigitasi; onGeometri: (g: Polygon | null) => void }) {
    const map = useMap();

    useEffect(() => {
        let lapisan: L.Polygon | null = null;
        const kirim = () => lapisan && onGeometri((lapisan.toGeoJSON() as GeoJSON.Feature<Polygon>).geometry);
        const pasangEdit = (l: L.Polygon) => {
            lapisan = l;
            l.setStyle(GAYA);
            l.pm.enable({ allowSelfIntersection: false, snappable: true });
            l.on('pm:edit pm:markerdragend pm:vertexadded pm:vertexremoved', kirim);
            kirim();
        };

        map.pm.setLang('id' as never);
        if (mode.mode === 'baru') {
            onGeometri(null);
            map.pm.enableDraw('Polygon', {
                snappable: true,
                allowSelfIntersection: false,
                templineStyle: GAYA,
                hintlineStyle: { ...GAYA, dashArray: '5 5' },
                pathOptions: GAYA,
            });
            map.on('pm:create', (e) => {
                map.pm.disableDraw();
                pasangEdit(e.layer as L.Polygon);
            });
        } else {
            const l = L.geoJSON(mode.geometri).getLayers()[0] as L.Polygon;
            l.addTo(map);
            map.flyToBounds(l.getBounds(), { maxZoom: 18, duration: 0.6 });
            pasangEdit(l);
        }

        return () => {
            map.pm.disableDraw();
            map.off('pm:create');
            lapisan?.pm.disable();
            lapisan?.remove();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, mode]);

    return null;
}

/** Panel samping saat menggambar atau mengubah batas kebun: hasil cek PostGIS langsung dan formulir atribut. */
export function PanelDigitasi({
    mode,
    geometri,
    pilihan,
    admin,
    onBatal,
}: {
    mode: ModeDigitasi;
    geometri: Polygon | null;
    pilihan: PilihanKebun;
    admin: boolean;
    onBatal: () => void;
}) {
    const [cek, setCek] = useState<HasilCek | null>(null);
    const [memeriksa, setMemeriksa] = useState(false);
    const [data, setData] = useState({ pemilik: '', kecamatan: '', desa: '', koperasi_id: '' });
    const [galat, setGalat] = useState<Record<string, string>>({});
    const [mengirim, setMengirim] = useState(false);

    // cek ke PostGIS sesaat setelah poligon berubah
    useEffect(() => {
        if (!geometri) return setCek(null);
        setMemeriksa(true);
        const t = setTimeout(() => {
            fetch(route('kebun.cek'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': tokenXsrf() },
                body: JSON.stringify({ geometri, abaikan: mode.mode === 'ubah' ? mode.id : null }),
            })
                .then((r) => r.json())
                .then(setCek)
                .finally(() => setMemeriksa(false));
        }, 350);
        return () => clearTimeout(t);
    }, [geometri, mode]);

    const lolos = !!cek && cek.masalah.length === 0 && !memeriksa;
    const opsi = {
        onError: (e: Record<string, string>) => setGalat(e),
        onSuccess: () => onBatal(), // tersimpan: tutup mode gambar, peta memuat ulang kebun
        onFinish: () => setMengirim(false),
        preserveScroll: true,
    };
    const simpan = (e: React.FormEvent) => {
        e.preventDefault();
        if (!geometri) return;
        setMengirim(true);
        if (mode.mode === 'baru') router.post(route('kebun.store'), { geometri: geometri as never, ...data }, opsi);
        else router.patch(route('kebun.geometri', mode.id), { geometri: geometri as never }, opsi);
    };
    const pilih = 'border-input bg-background h-9 w-full rounded-md border px-3 text-sm';

    return (
        <form onSubmit={simpan} className="flex flex-col gap-4 p-4">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <h2 className="font-display flex items-center gap-2 text-xl font-semibold tracking-tight">
                        <PenLine className="size-5" />
                        {mode.mode === 'baru' ? 'Gambar kebun baru' : `Ubah batas ${mode.kode}`}
                    </h2>
                    <p className="text-muted-foreground text-sm">
                        {mode.mode === 'baru'
                            ? 'Klik titik-titik sudut kebun di peta, lalu klik titik pertama untuk menutup poligon. Titik sudut bisa digeser sesudahnya.'
                            : 'Geser titik sudut poligon biru di peta. Klik tengah garis untuk menambah titik, klik kanan titik untuk menghapusnya.'}
                    </p>
                </div>
                <button type="button" onClick={onBatal} aria-label="Batal">
                    <X className="size-4" />
                </button>
            </div>

            <div className="rounded-xl border bg-[rgb(255_255_255/0.5)] p-3 text-sm dark:bg-[rgb(255_255_255/0.04)]">
                <h3 className="mb-2 font-semibold">Cek PostGIS</h3>
                {!geometri && <p className="text-muted-foreground">Menunggu poligon digambar.</p>}
                {geometri && !cek && <p className="text-muted-foreground">Memeriksa...</p>}
                {cek && (
                    <ul className={cn('space-y-1.5', memeriksa && 'opacity-60')}>
                        <Baris ok={cek.valid} teks={cek.valid ? 'Geometri valid' : 'Garis tepi saling memotong'} />
                        <Baris ok={cek.di_kampar} teks={cek.di_kampar ? 'Di dalam Kabupaten Kampar' : 'Keluar dari batas Kampar'} />
                        <Baris
                            ok={!cek.tumpang_tindih}
                            teks={cek.tumpang_tindih ? `Tumpang tindih dengan ${cek.tumpang_tindih}` : 'Tidak tumpang tindih kebun lain'}
                        />
                        <Baris ok={!cek.masalah.some((m) => m.startsWith('Luas'))} teks={`Luas ${angka(cek.luas_ha)} ha`} />
                        <li className="text-muted-foreground flex items-start gap-2 pt-1">
                            <TreePine className={cn('mt-0.5 size-4 shrink-0', cek.di_kawasan_hutan ? 'text-red-600' : 'text-emerald-600')} />
                            {cek.di_kawasan_hutan ? 'Beririsan kawasan hutan (perlu klarifikasi)' : 'Tidak beririsan kawasan hutan'}
                        </li>
                        <li className="text-muted-foreground flex items-start gap-2">
                            <Droplets
                                className={cn('mt-0.5 size-4 shrink-0', (cek.jarak_sungai_m ?? 9999) <= 100 ? 'text-amber-600' : 'text-emerald-600')}
                            />
                            {cek.jarak_sungai_m === null
                                ? 'Jarak sungai tidak diketahui'
                                : `Jarak ke sungai ${angka(cek.jarak_sungai_m / 1000, 2)} km`}
                        </li>
                    </ul>
                )}
                {cek && cek.masalah.length > 0 && (
                    <div className="mt-2 space-y-1 text-xs text-red-700 dark:text-red-300">
                        {cek.masalah.map((m) => (
                            <p key={m}>{m}</p>
                        ))}
                    </div>
                )}
                <InputError message={galat.geometri} className="mt-2" />
            </div>

            {mode.mode === 'baru' && (
                <div className="grid gap-3">
                    <div className="grid gap-1.5">
                        <Label htmlFor="pemilik">Nama pemilik / kelompok tani</Label>
                        <Input id="pemilik" value={data.pemilik} onChange={(e) => setData({ ...data, pemilik: e.target.value })} required />
                        <InputError message={galat.pemilik} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="kecamatan">Kecamatan</Label>
                            <select
                                id="kecamatan"
                                className={pilih}
                                value={data.kecamatan}
                                onChange={(e) => setData({ ...data, kecamatan: e.target.value })}
                                required
                            >
                                <option value="">Pilih</option>
                                {pilihan.kecamatan.map((k) => (
                                    <option key={k}>{k}</option>
                                ))}
                            </select>
                            <InputError message={galat.kecamatan} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="desa">Desa</Label>
                            <Input id="desa" value={data.desa} onChange={(e) => setData({ ...data, desa: e.target.value })} />
                        </div>
                    </div>
                    {admin && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="koperasi_id">Koperasi</Label>
                            <select
                                id="koperasi_id"
                                className={pilih}
                                value={data.koperasi_id}
                                onChange={(e) => setData({ ...data, koperasi_id: e.target.value })}
                                required
                            >
                                <option value="">Pilih koperasi</option>
                                {pilihan.koperasi.map((k) => (
                                    <option key={k.id} value={k.id}>
                                        {k.nama}
                                    </option>
                                ))}
                            </select>
                            <InputError message={galat.koperasi_id} />
                        </div>
                    )}
                </div>
            )}

            <div className="flex gap-2">
                <Button type="submit" disabled={!lolos || mengirim}>
                    {mode.mode === 'baru' ? 'Simpan kebun' : 'Simpan batas'}
                </Button>
                <Button type="button" variant="outline" onClick={onBatal}>
                    Batal
                </Button>
            </div>
            {mode.mode === 'baru' && (
                <p className="text-muted-foreground text-xs">
                    Kebun baru langsung dianalisis secara spasial. Status citranya "Tidak cukup data" sampai deret citra Sentinel kebun itu diambil.
                </p>
            )}
        </form>
    );
}

function Baris({ ok, teks }: { ok: boolean; teks: string }) {
    return (
        <li className="flex items-start gap-2">
            {ok ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            ) : (
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-600" />
            )}
            {teks}
        </li>
    );
}
