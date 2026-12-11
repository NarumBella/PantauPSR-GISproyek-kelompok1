import { AsistenPeta } from '@/components/asisten/asisten-peta';
import { AlatDigitasi, PanelDigitasi, type ModeDigitasi, type PilihanKebun } from '@/components/digitasi-kebun';
import GrafikDeret from '@/components/grafik-deret';
import { LencanaHasil, LencanaLaporan } from '@/components/lencana';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { UnduhLaporanKebun } from '@/components/unduh-laporan';
import AppLayout from '@/layouts/app-layout';
import { angka, bulanTahun, HASIL, STATUS_CITRA } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, DeretWaktu, HasilVerifikasi, Kebun, Laporan, SharedData, StatusCitra } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, Crosshair, Droplets, FilePlus2, PanelRightClose, PanelRightOpen, PenLine, Search, TreePine, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
    Circle,
    CircleMarker,
    GeoJSON,
    LayerGroup,
    LayersControl,
    MapContainer,
    Marker,
    Popup,
    TileLayer,
    Tooltip,
    useMap,
    useMapEvents,
} from 'react-leaflet';

/** Ikuti peta dasar yang aktif, supaya garis batas bisa disesuaikan dengan latarnya. */
function PantauDasar({ onUbah }: { onUbah: (satelit: boolean) => void }) {
    useMapEvents({ baselayerchange: (e) => onUbah(e.name.startsWith('Citra')) });
    return null;
}

/** Gaya batas kabupaten: di citra satelit garis terang dengan pendar, di OSM biru tua. */
const gayaBatas = (satelit: boolean, lapis: 'pendar' | 'garis') => (f?: Feature) => {
    const kampar = f?.properties?.nama === 'Kampar';
    if (lapis === 'pendar') {
        return kampar
            ? { color: satelit ? '#fde68a' : '#0b1f3a', weight: satelit ? 9 : 7, opacity: satelit ? 0.35 : 0.12, fillOpacity: 0 }
            : { weight: 0, opacity: 0, fillOpacity: 0 };
    }
    return kampar
        ? { color: satelit ? '#fff7d6' : '#0b1f3a', weight: 2.5, opacity: 1, fillOpacity: 0 }
        : { color: satelit ? '#ffffff' : '#0b1f3a', weight: satelit ? 1.2 : 1, opacity: satelit ? 0.75 : 1, dashArray: '4 4', fillOpacity: 0 };
};

/** Label nama wilayah (teks saja, tanpa ikon): huruf kapital berjarak dengan halo gelap agar terbaca di atas citra. */
const ikonLabel = (nama: string, kelas: string) =>
    L.divIcon({
        className: 'label-wilayah',
        html: `<span class="${kelas}">${nama.replace(/[<>&"]/g, '')}</span>`,
        iconSize: [0, 0],
    });

/** Warna kebun yang belum punya klaim tahap (belum dilaporkan koperasi). */
const WARNA_BELUM = '#64748b';

interface PropKebun {
    id: number;
    kode: string;
    pemilik: string;
    kecamatan: string;
    koperasi: string;
    luas_ha: number;
    tahap_klaim: string | null;
    kondisi_survei: string | null;
    status_citra: StatusCitra | null;
    hasil_verifikasi: HasilVerifikasi | null;
    di_kawasan_hutan: boolean;
    di_buffer_sungai: boolean;
    lat: number;
    lng: number;
}

type FiturKebun = Feature<Polygon, PropKebun>;

/** Titik survei lapangan (data riil hasil survei kelompok). */
interface PropSurvei {
    id: number;
    kode: string;
    kondisi: string | null;
    lokasi: string;
    jalan: string | null;
    tanggal: string | null;
    surveyor: string | null;
    foto_url: string | null;
    lat: number;
    lng: number;
}

interface Props {
    kebun: FeatureCollection<Polygon, PropKebun>;
    lapisan: Record<'kabupaten' | 'hutan' | 'sungai' | 'buffer_sungai', FeatureCollection> & { kecamatan?: FeatureCollection };
    pilih: number | null;
    survei: FeatureCollection<Point, PropSurvei>;
    pilihSurvei: number | null;
    pilihan: PilihanKebun;
}

interface Detail {
    kebun: Kebun;
    deret: DeretWaktu[];
    laporan: Laporan[];
}

interface HasilRadius {
    jumlah: number;
    total_luas_ha: number;
    kebun: { id: number; kode: string; pemilik: string; luas_ha: number; hasil_verifikasi: HasilVerifikasi; jarak_m: number }[];
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Peta Kebun', href: '/peta' }];
const PUSAT: [number, number] = [0.36, 101.1];

/** Terbang ke kebun yang dipilih. */
function FokusKebun({ fitur }: { fitur: FiturKebun | undefined }) {
    const map = useMap();
    useEffect(() => {
        if (!fitur) return;
        const t = setTimeout(() => map.flyToBounds(L.geoJSON(fitur).getBounds(), { maxZoom: 17, duration: 0.8 }), 100);
        return () => clearTimeout(t);
    }, [fitur, map]);
    return null;
}

/** Terbang ke titik survei yang dipilih dari halaman Data Survei. */
function FokusTitik({ titik }: { titik: PropSurvei | undefined }) {
    const map = useMap();
    useEffect(() => {
        if (!titik) return;
        const t = setTimeout(() => map.flyTo([titik.lat, titik.lng], 17, { duration: 0.8 }), 100);
        return () => clearTimeout(t);
    }, [titik, map]);
    return null;
}

function PantauPeta({ onZoom, onKlik, awal }: { onZoom: (z: number) => void; onKlik: (ll: L.LatLng) => void; awal: FeatureCollection }) {
    const map = useMapEvents({ zoomend: (e) => onZoom(e.target.getZoom()), click: (e) => onKlik(e.latlng) });
    // ukuran kontainer baru final setelah tata letak selesai; hitung ulang lalu tampilkan semua kebun
    useEffect(() => {
        const t = setTimeout(() => {
            map.invalidateSize();
            if (awal.features.length) map.fitBounds(L.geoJSON(awal).getBounds(), { padding: [30, 30] });
        }, 50);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map]); // hanya sekali saat peta dibuat
    return null;
}

export default function Peta({ kebun, lapisan, pilih, survei, pilihSurvei, pilihan }: Props) {
    const { auth } = usePage<SharedData>().props;
    const bisaDigitasi = auth.user.peran === 'admin' || auth.user.peran === 'koperasi';
    const [digitasi, setDigitasi] = useState<ModeDigitasi | null>(null);
    const [geomDigitasi, setGeomDigitasi] = useState<Polygon | null>(null);
    const [dipilih, setDipilih] = useState<number | null>(pilih);
    // halaman yang sama dimuat ulang Inertia (misalnya sesudah kebun baru disimpan): ikuti kebun pilihan dari server
    useEffect(() => {
        setDipilih(pilih);
    }, [pilih]);
    // panel kanan bisa disembunyikan supaya peta terlihat penuh; muncul lagi saat kebun dipilih atau digitasi dimulai
    const [panelTampil, setPanelTampil] = useState(true);
    const [dasarSatelit, setDasarSatelit] = useState(true);
    useEffect(() => {
        if (dipilih || digitasi) setPanelTampil(true);
    }, [dipilih, digitasi]);
    const [detail, setDetail] = useState<Detail | null>(null);
    const [memuat, setMemuat] = useState(false);
    const [filterHasil, setFilterHasil] = useState<HasilVerifikasi | 'semua'>('semua');
    const [cari, setCari] = useState('');
    const [zoom, setZoom] = useState(10);
    const [modeRadius, setModeRadius] = useState(false);
    const [radiusKm, setRadiusKm] = useState(5);
    const [titikRadius, setTitikRadius] = useState<L.LatLng | null>(null);
    const [hasilRadius, setHasilRadius] = useState<HasilRadius | null>(null);

    const terlihat = useMemo(() => {
        const q = cari.trim().toLowerCase();
        return kebun.features.filter((f) => {
            const p = f.properties;
            if (digitasi?.mode === 'ubah' && p.id === digitasi.id) return false; // sedang diedit, digambar oleh alat digitasi
            if (filterHasil !== 'semua' && p.hasil_verifikasi !== filterHasil) return false;
            return !q || [p.kode, p.pemilik, p.kecamatan, p.koperasi].some((s) => s.toLowerCase().includes(q));
        });
    }, [kebun, filterHasil, cari, digitasi]);

    const fiturDipilih = kebun.features.find((f) => f.properties.id === dipilih);
    const jumlah = useMemo(() => {
        const c: Record<string, number> = { ok: 0, cek: 0, bad: 0, belum: 0 };
        kebun.features.forEach((f) => c[f.properties.hasil_verifikasi ?? 'belum']++);
        return c;
    }, [kebun]);

    useEffect(() => {
        if (!dipilih) return setDetail(null);
        setMemuat(true);
        fetch(route('kebun.show', dipilih), { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then(setDetail)
            .finally(() => setMemuat(false));
    }, [dipilih, kebun]); // kebun berubah = halaman dimuat ulang sesudah simpan, ambil detail terbaru

    const klikPeta = (ll: L.LatLng) => {
        if (!modeRadius || digitasi) return;
        setTitikRadius(ll);
        fetch(route('peta.sekitar', { lat: ll.lat.toFixed(6), lng: ll.lng.toFixed(6), radius_km: radiusKm }), {
            headers: { Accept: 'application/json' },
        })
            .then((r) => r.json())
            .then(setHasilRadius);
    };

    const gaya = (f?: Feature) => {
        const p = f?.properties as PropKebun;
        const warna = p.hasil_verifikasi ? HASIL[p.hasil_verifikasi].warna : WARNA_BELUM;
        const aktif = p.id === dipilih;
        // kebun yang belum dilaporkan koperasi: garis putus-putus, belum ada klaim untuk dicek
        return {
            color: aktif ? '#0b1f3a' : warna,
            weight: aktif ? 3 : 2,
            fillColor: warna,
            fillOpacity: 0.35,
            dashArray: p.hasil_verifikasi ? undefined : '5 4',
        };
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Peta Kebun" />
            {/* peta penuh dengan panel kaca melayang di kanan (desktop); di HP panel turun ke bawah peta */}
            <div className="relative flex flex-col gap-3 px-3 pb-3 lg:block lg:h-[calc(100svh-4rem)] lg:flex-none">
                <div
                    className={cn(
                        'kaca relative h-[60vh] overflow-hidden rounded-2xl p-0 lg:h-full',
                        modeRadius && '[&_.leaflet-container]:cursor-crosshair',
                    )}
                >
                    <MapContainer center={PUSAT} zoom={10} className="h-full w-full" preferCanvas={false}>
                        <PantauPeta
                            onZoom={setZoom}
                            onKlik={klikPeta}
                            awal={pilih || pilihSurvei ? { type: 'FeatureCollection', features: [] } : kebun}
                        />
                        <FokusKebun fitur={fiturDipilih} />
                        <FokusTitik titik={survei.features.find((f) => f.properties.id === pilihSurvei)?.properties} />
                        <PantauDasar onUbah={setDasarSatelit} />
                        <LayersControl position="topleft">
                            {/* citra satelit sebagai peta dasar bawaan: kondisi kebun langsung terlihat */}
                            <LayersControl.BaseLayer checked name="Citra satelit (Esri)">
                                <TileLayer
                                    attribution="Tiles &copy; Esri"
                                    url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                                    maxZoom={19}
                                />
                            </LayersControl.BaseLayer>
                            <LayersControl.BaseLayer name="OpenStreetMap">
                                <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
                            </LayersControl.BaseLayer>
                            <LayersControl.Overlay checked name="Batas kabupaten (BPS)">
                                <LayerGroup>
                                    {/* dua lapis: garis lebar transparan sebagai pendar, lalu garis tipis tajam di atasnya */}
                                    <GeoJSON
                                        key={`pendar-${dasarSatelit}`}
                                        data={lapisan.kabupaten}
                                        style={gayaBatas(dasarSatelit, 'pendar')}
                                        interactive={false}
                                    />
                                    <GeoJSON
                                        key={`garis-${dasarSatelit}`}
                                        data={lapisan.kabupaten}
                                        style={gayaBatas(dasarSatelit, 'garis')}
                                        interactive={false}
                                    />
                                </LayerGroup>
                            </LayersControl.Overlay>
                            <LayersControl.Overlay checked name="Nama kabupaten">
                                <LayerGroup>
                                    {lapisan.kabupaten.features.map((f) => {
                                        const titik = f.properties?.label as [number, number] | null;
                                        const nama = String(f.properties?.nama ?? '');
                                        if (!titik) return null;
                                        return (
                                            <Marker
                                                key={nama}
                                                position={[titik[1], titik[0]]}
                                                icon={ikonLabel(nama, nama === 'Kampar' ? 'label-kabupaten label-utama' : 'label-kabupaten')}
                                                interactive={false}
                                                keyboard={false}
                                            />
                                        );
                                    })}
                                </LayerGroup>
                            </LayersControl.Overlay>
                            {!!lapisan.kecamatan?.features.length && (
                                <LayersControl.Overlay checked name="Nama kecamatan (saat diperbesar)">
                                    <LayerGroup>
                                        {/* label bertingkat sesuai skala: nama kecamatan baru muncul mulai zoom 11 agar peta tidak penuh tulisan */}
                                        {zoom >= 11 &&
                                            lapisan.kecamatan.features.map((f, i) => {
                                                const [lng, lat] = (f.geometry as Point).coordinates;
                                                return (
                                                    <Marker
                                                        key={i}
                                                        position={[lat, lng]}
                                                        icon={ikonLabel(String(f.properties?.nama ?? ''), 'label-kecamatan')}
                                                        interactive={false}
                                                        keyboard={false}
                                                    />
                                                );
                                            })}
                                    </LayerGroup>
                                </LayersControl.Overlay>
                            )}
                            <LayersControl.Overlay checked name="Kawasan hutan (contoh)">
                                <GeoJSON
                                    data={lapisan.hutan}
                                    style={{ color: '#2e7d32', weight: 1.5, dashArray: '6 4', fillColor: '#2e7d32', fillOpacity: 0.15 }}
                                />
                            </LayersControl.Overlay>
                            {/* sungai disembunyikan bawaan agar peta tidak ramai; tetap bisa dinyalakan dari tombol lapisan */}
                            <LayersControl.Overlay name="Sungai OSM dan buffer 100 m">
                                <GeoJSON
                                    data={
                                        {
                                            type: 'FeatureCollection',
                                            features: [...lapisan.buffer_sungai.features, ...lapisan.sungai.features],
                                        } as FeatureCollection
                                    }
                                    style={(f) =>
                                        f?.geometry.type.endsWith('LineString')
                                            ? { color: '#1565c0', weight: 2 }
                                            : { color: '#1565c0', weight: 1, dashArray: '3 3', fillColor: '#64b5f6', fillOpacity: 0.2 }
                                    }
                                    onEachFeature={(f, l) =>
                                        f.geometry.type.endsWith('LineString') && l.bindTooltip(f.properties.nama, { sticky: true })
                                    }
                                />
                            </LayersControl.Overlay>
                            {survei.features.length > 0 && (
                                <LayersControl.Overlay checked name={`Titik survei lapangan (${survei.features.length})`}>
                                    <LayerGroup>
                                        {survei.features.map(({ properties: t }) => (
                                            <CircleMarker
                                                key={t.id}
                                                center={[t.lat, t.lng]}
                                                radius={7}
                                                pathOptions={{ color: '#2563eb', weight: 3, fillColor: '#ffffff', fillOpacity: 1 }}
                                                eventHandlers={{ click: (e) => L.DomEvent.stopPropagation(e) }}
                                            >
                                                <Tooltip>Survei {t.kode}</Tooltip>
                                                <Popup minWidth={230} maxWidth={260}>
                                                    <div className="space-y-1.5 text-xs">
                                                        {t.foto_url ? (
                                                            <a href={t.foto_url} target="_blank" rel="noreferrer">
                                                                <img
                                                                    src={t.foto_url}
                                                                    alt={`Foto survei ${t.kode}`}
                                                                    className="h-36 w-full rounded-md object-cover"
                                                                />
                                                            </a>
                                                        ) : (
                                                            <div className="bg-muted text-muted-foreground flex h-16 items-center justify-center rounded-md">
                                                                Foto belum diunggah
                                                            </div>
                                                        )}
                                                        <div className="text-sm font-semibold">Survei {t.kode}</div>
                                                        {t.kondisi && <div>Kondisi: {t.kondisi}</div>}
                                                        {t.lokasi && <div>{t.lokasi}</div>}
                                                        {t.jalan && <div>{t.jalan}</div>}
                                                        <div className="text-muted-foreground">
                                                            {t.lat.toFixed(6)}, {t.lng.toFixed(6)}
                                                            {t.tanggal && ` · ${bulanTahun(t.tanggal)}`}
                                                            {t.surveyor && ` · ${t.surveyor}`}
                                                        </div>
                                                    </div>
                                                </Popup>
                                            </CircleMarker>
                                        ))}
                                    </LayerGroup>
                                </LayersControl.Overlay>
                            )}
                        </LayersControl>

                        <GeoJSON
                            key={terlihat.map((f) => f.properties.id).join(',') + ':' + dipilih}
                            data={{ type: 'FeatureCollection', features: terlihat } as FeatureCollection}
                            style={gaya}
                            onEachFeature={(f, l) => {
                                l.bindTooltip(`${f.properties.kode} · ${f.properties.pemilik}`);
                                l.on('click', (e) => {
                                    L.DomEvent.stopPropagation(e);
                                    setDipilih(f.properties.id);
                                });
                            }}
                        />
                        {/* poligon 2 ha terlalu kecil pada zoom kabupaten, jadi tampilkan titik pusatnya */}
                        {zoom < 14 &&
                            terlihat.map((f) => {
                                const p = f.properties;
                                const warna = p.hasil_verifikasi ? HASIL[p.hasil_verifikasi].warna : WARNA_BELUM;
                                return (
                                    <CircleMarker
                                        key={p.id}
                                        center={[p.lat, p.lng]}
                                        radius={p.id === dipilih ? 9 : 6}
                                        pathOptions={{ color: p.id === dipilih ? '#0b1f3a' : '#fff', weight: 2, fillColor: warna, fillOpacity: 1 }}
                                        eventHandlers={{
                                            click: (e) => {
                                                L.DomEvent.stopPropagation(e);
                                                setDipilih(p.id);
                                            },
                                        }}
                                    >
                                        <Tooltip>
                                            {p.kode} · {p.pemilik}
                                        </Tooltip>
                                    </CircleMarker>
                                );
                            })}
                        {digitasi && <AlatDigitasi mode={digitasi} onGeometri={setGeomDigitasi} />}
                        {modeRadius && titikRadius && (
                            <Circle
                                center={titikRadius}
                                radius={radiusKm * 1000}
                                pathOptions={{ color: '#0b1f3a', weight: 1.5, fillOpacity: 0.06 }}
                            />
                        )}
                    </MapContainer>

                    <div className="kaca absolute bottom-6 left-3 z-[1000] rounded-xl px-3 py-2 text-xs">
                        <div className="mb-1 font-semibold">Hasil cek citra</div>
                        {(Object.keys(HASIL) as HasilVerifikasi[]).map((h) => (
                            <div key={h} className="flex items-center gap-2">
                                <span className="size-3 rounded-sm" style={{ background: HASIL[h].warna }} />
                                {HASIL[h].label} ({jumlah[h]})
                            </div>
                        ))}
                        <div className="flex items-center gap-2">
                            <span
                                className="size-3 rounded-sm border border-dashed"
                                style={{ borderColor: WARNA_BELUM, background: `${WARNA_BELUM}59` }}
                            />
                            Belum dilaporkan ({jumlah.belum})
                        </div>
                    </div>

                    {/* pintasan Asisten AI di atas peta, di kiri panel daftar kebun */}
                    {!digitasi && (
                        <AsistenPeta kode={fiturDipilih?.properties.kode} className={cn('right-3 bottom-6', panelTampil && 'lg:right-[456px]')} />
                    )}

                    <button
                        onClick={() => setPanelTampil((t) => !t)}
                        aria-expanded={panelTampil}
                        aria-controls="panel-kebun"
                        title={panelTampil ? 'Sembunyikan panel' : 'Tampilkan panel'}
                        className={cn(
                            'kaca-padat absolute top-3 right-3 z-[1001] hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium shadow-md lg:flex',
                            panelTampil && 'lg:right-[456px]',
                        )}
                    >
                        {panelTampil ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
                        {!panelTampil && 'Daftar kebun'}
                    </button>
                </div>

                <aside
                    id="panel-kebun"
                    className={cn(
                        'kaca-padat z-[1000] flex flex-col overflow-y-auto rounded-2xl lg:absolute lg:top-3 lg:right-6 lg:bottom-6 lg:w-[420px]',
                        !panelTampil && 'lg:hidden',
                    )}
                >
                    {digitasi ? (
                        <PanelDigitasi
                            mode={digitasi}
                            geometri={geomDigitasi}
                            pilihan={pilihan}
                            admin={auth.user.peran === 'admin'}
                            onBatal={() => {
                                setDigitasi(null);
                                setGeomDigitasi(null);
                            }}
                        />
                    ) : dipilih ? (
                        <PanelDetail
                            detail={detail}
                            memuat={memuat}
                            bisaLapor={auth.user.peran === 'koperasi'}
                            onTutup={() => setDipilih(null)}
                            onUbahBatas={
                                bisaDigitasi
                                    ? (id, kode) => {
                                          const f = kebun.features.find((x) => x.properties.id === id);
                                          if (f) setDigitasi({ mode: 'ubah', id, kode, geometri: f.geometry });
                                      }
                                    : undefined
                            }
                        />
                    ) : (
                        <div className="flex flex-col gap-3 p-4">
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
                                    <Input
                                        value={cari}
                                        onChange={(e) => setCari(e.target.value)}
                                        placeholder="Cari kode, pemilik, kecamatan, koperasi"
                                        className="pl-8"
                                    />
                                </div>
                                {bisaDigitasi && (
                                    <Button
                                        onClick={() => {
                                            setModeRadius(false);
                                            setDigitasi({ mode: 'baru' });
                                        }}
                                    >
                                        <PenLine className="size-4" /> Gambar kebun
                                    </Button>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {(['semua', 'ok', 'cek', 'bad'] as const).map((h) => (
                                    <Button key={h} size="sm" variant={filterHasil === h ? 'default' : 'outline'} onClick={() => setFilterHasil(h)}>
                                        {h === 'semua' ? `Semua (${kebun.features.length})` : `${HASIL[h].label} (${jumlah[h]})`}
                                    </Button>
                                ))}
                            </div>

                            <div className="rounded-xl border bg-[rgb(255_255_255/0.5)] p-3 dark:bg-[rgb(255_255_255/0.04)]">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-sm font-medium">
                                        <Crosshair className="text-tidak size-4" /> Kueri radius (ST_DWithin)
                                    </div>
                                    <Button
                                        size="sm"
                                        variant={modeRadius ? 'default' : 'outline'}
                                        onClick={() => {
                                            setModeRadius(!modeRadius);
                                            setTitikRadius(null);
                                            setHasilRadius(null);
                                        }}
                                    >
                                        {modeRadius ? 'Matikan' : 'Aktifkan'}
                                    </Button>
                                </div>
                                {modeRadius && (
                                    <div className="mt-3 space-y-2 text-sm">
                                        <label className="flex items-center gap-2">
                                            Radius
                                            <Input
                                                type="number"
                                                min={0.5}
                                                max={50}
                                                step={0.5}
                                                value={radiusKm}
                                                onChange={(e) => setRadiusKm(Number(e.target.value))}
                                                className="h-8 w-20"
                                            />
                                            km, lalu klik peta.
                                        </label>
                                        {hasilRadius && (
                                            <div>
                                                <p className="font-medium">
                                                    {hasilRadius.jumlah} kebun, total {angka(hasilRadius.total_luas_ha)} ha
                                                </p>
                                                <ul className="mt-1 divide-y">
                                                    {hasilRadius.kebun.map((k) => (
                                                        <li key={k.id} className="flex items-center justify-between py-1">
                                                            <button className="text-left hover:underline" onClick={() => setDipilih(k.id)}>
                                                                {k.kode} · {k.pemilik}
                                                            </button>
                                                            <span className="text-muted-foreground text-xs">{angka(k.jarak_m / 1000, 1)} km</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <ul className="divide-y overflow-hidden rounded-xl border bg-[rgb(255_255_255/0.5)] dark:bg-[rgb(255_255_255/0.04)]">
                                {terlihat.map(({ properties: p }) => (
                                    <li key={p.id}>
                                        <button
                                            onClick={() => setDipilih(p.id)}
                                            className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-[rgb(37_99_235/0.07)]"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-medium">
                                                    {p.kode} · {p.pemilik}
                                                </span>
                                                <LencanaHasil hasil={p.hasil_verifikasi} />
                                            </div>
                                            <span className="text-muted-foreground text-xs">
                                                {p.kecamatan} · {p.status_citra ? STATUS_CITRA[p.status_citra] : (p.kondisi_survei ?? '-')} ·{' '}
                                                {p.tahap_klaim ? `klaim ${p.tahap_klaim}` : 'belum ada klaim'}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                                {!terlihat.length && <li className="text-muted-foreground p-4 text-sm">Tidak ada kebun yang cocok.</li>}
                            </ul>
                        </div>
                    )}
                </aside>
            </div>
        </AppLayout>
    );
}

function PanelDetail({
    detail,
    memuat,
    bisaLapor,
    onTutup,
    onUbahBatas,
}: {
    detail: Detail | null;
    memuat: boolean;
    bisaLapor: boolean;
    onTutup: () => void;
    onUbahBatas?: (id: number, kode: string) => void;
}) {
    if (memuat || !detail) return <div className="text-muted-foreground p-4 text-sm">Memuat data kebun...</div>;
    const { kebun: k, deret, laporan } = detail;
    const hasil = k.hasil_verifikasi;

    return (
        <div className="flex flex-col gap-4 p-4">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <button onClick={onTutup} className="text-muted-foreground mb-1 flex items-center gap-1 text-xs hover:underline">
                        <ArrowLeft className="size-3" /> Daftar kebun
                    </button>
                    <h2 className="font-display text-xl font-semibold tracking-tight">
                        {k.kode} · {k.pemilik}
                    </h2>
                    <p className="text-muted-foreground text-sm">
                        {[k.desa, k.kecamatan, 'Kampar'].filter(Boolean).join(', ')} · {k.koperasi?.nama}
                    </p>
                </div>
                <button onClick={onTutup} aria-label="Tutup">
                    <X className="size-4" />
                </button>
            </div>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <div>
                    <dt className="text-muted-foreground text-xs">Luas (PostGIS)</dt>
                    <dd className="font-medium">{angka(k.luas_ha)} ha</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground text-xs">Tahap yang diklaim</dt>
                    <dd className="font-medium">{k.tahap_klaim ? `${k.tahap_klaim} (${bulanTahun(k.tanggal_klaim)})` : 'Belum ada laporan'}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground text-xs">Kondisi survei citra</dt>
                    <dd className="font-medium">{k.kondisi_survei ?? '-'}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground text-xs">Tahun tanam (peta 2021)</dt>
                    <dd className="font-medium">{k.tahun_tanam ?? '-'}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground text-xs">Status dari citra</dt>
                    <dd className="font-medium">{k.status_citra ? STATUS_CITRA[k.status_citra] : '-'}</dd>
                </div>
                <div>
                    <dt className="text-muted-foreground text-xs">Bulan tumbang</dt>
                    <dd className="font-medium">{bulanTahun(k.bulan_tumbang)}</dd>
                </div>
            </dl>

            <UnduhLaporanKebun id={k.id} kode={k.kode} />

            {hasil && (
                <div
                    className="rounded-r-xl border-l-4 bg-[rgb(255_255_255/0.55)] px-3 py-2 dark:bg-[rgb(255_255_255/0.05)]"
                    style={{ borderColor: HASIL[hasil].warna }}
                >
                    <div className="mb-1">
                        <LencanaHasil hasil={hasil} />
                    </div>
                    <p className="text-sm">{k.alasan_verifikasi}</p>
                    {k.sumber_deteksi && <p className="text-muted-foreground mt-1 text-xs">Sumber deteksi: {k.sumber_deteksi}</p>}
                </div>
            )}

            {deret.length > 0 ? (
                <div>
                    <h3 className="mb-1 text-sm font-semibold">
                        Deret waktu {bulanTahun(deret[0].bulan)} sampai {bulanTahun(deret[deret.length - 1].bulan)}
                    </h3>
                    <GrafikDeret deret={deret} bulanTumbang={k.bulan_tumbang} />
                    <p className="text-muted-foreground mt-1 text-xs">
                        Citra asli Sentinel-2 L2A dan Sentinel-1 RTC (Microsoft Planetary Computer), median bulanan blok kebun. Garis NDVI yang putus
                        berarti citra optik bulan itu tertutup awan.
                    </p>
                </div>
            ) : (
                <div className="text-muted-foreground rounded-xl border border-dashed p-3 text-sm">
                    Deret citra Sentinel kebun ini belum diambil. Status citra akan terisi setelah pembaruan citra dijalankan (php artisan
                    citra:perbarui).
                </div>
            )}

            <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold">Analisis spasial</h3>
                    {onUbahBatas && (
                        <Button size="sm" variant="outline" onClick={() => onUbahBatas(k.id, k.kode)}>
                            <PenLine className="size-4" /> Ubah batas
                        </Button>
                    )}
                </div>
                <p className="flex items-start gap-2">
                    <TreePine className={cn('mt-0.5 size-4 shrink-0', k.di_kawasan_hutan ? 'text-red-600' : 'text-emerald-600')} />
                    {k.di_kawasan_hutan
                        ? 'Poligon beririsan dengan kawasan hutan. Perlu klarifikasi status lahan.'
                        : 'Tidak beririsan dengan kawasan hutan.'}
                </p>
                <p className="flex items-start gap-2">
                    <Droplets className={cn('mt-0.5 size-4 shrink-0', k.di_buffer_sungai ? 'text-amber-600' : 'text-emerald-600')} />
                    {k.di_buffer_sungai
                        ? `Berada dalam buffer 100 m sungai (jarak ${k.jarak_sungai_m} m). Penanaman di sempadan sungai tidak dianjurkan.`
                        : `Jarak ke sungai terdekat ${angka((k.jarak_sungai_m ?? 0) / 1000, 1)} km, di luar buffer 100 m.`}
                </p>
            </div>

            <div>
                <div className="mb-1 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Riwayat laporan</h3>
                    {bisaLapor && (
                        <Button size="sm" variant="outline" asChild>
                            <Link href={route('laporan.create', { kebun: k.id })}>
                                <FilePlus2 className="size-4" /> Ajukan
                            </Link>
                        </Button>
                    )}
                </div>
                <ul className="divide-y overflow-hidden rounded-xl border bg-[rgb(255_255_255/0.5)] text-sm dark:bg-[rgb(255_255_255/0.04)]">
                    {laporan.map((l) => (
                        <li key={l.id} className="flex items-center justify-between gap-2 px-3 py-2">
                            <span>
                                {l.tahap} · {bulanTahun(l.bulan_selesai)}
                            </span>
                            <LencanaLaporan status={l.status} />
                        </li>
                    ))}
                    {!laporan.length && <li className="text-muted-foreground px-3 py-2">Belum ada laporan.</li>}
                </ul>
            </div>
        </div>
    );
}
