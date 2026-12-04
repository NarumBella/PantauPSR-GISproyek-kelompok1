import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { angka, tanggalPanjang } from '@/lib/status';
import type { BreadcrumbItem, SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Download, LoaderCircle, MapPin, Trash2 } from 'lucide-react';
import { FormEventHandler } from 'react';

interface Titik {
    id: number;
    kode: string;
    lat: number;
    lng: number;
    foto: string | null;
    foto_url: string | null;
    desa_kelurahan: string | null;
    kecamatan: string | null;
    kabupaten_kota: string | null;
    nama_jalan_akses: string | null;
    kondisi_tanaman: string | null;
    perkiraan_umur_tahun: number | null;
    perkiraan_luas_ha: number | null;
    tanggal_survei: string | null;
    surveyor: string | null;
    kabupaten_terdeteksi: string | null;
    jarak_kebun_m: number | null;
    kebun_terdekat: { id: number; kode: string; pemilik: string } | null;
}

interface Catatan {
    baris: number;
    kode: string;
    pesan: string;
}

interface Laporan {
    baru: number;
    diperbarui: number;
    foto: number;
    galat: Catatan[];
    peringatan: Catatan[];
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Data Survei', href: '/survei' }];

export default function DataSurvei({ titik, laporan }: { titik: Titik[]; laporan: Laporan | null }) {
    const { auth } = usePage<SharedData>().props;
    const admin = auth.user.peran === 'admin';
    const impor = useForm<{ csv: File | null; foto: File[] }>({ csv: null, foto: [] });
    const susulan = useForm<{ foto: File[] }>({ foto: [] });
    const tanpaFoto = titik.filter((t) => !t.foto_url).length;
    const luarKampar = titik.filter((t) => t.kabupaten_terdeteksi !== 'Kampar').length;

    const kirimImpor: FormEventHandler = (e) => {
        e.preventDefault();
        impor.post(route('survei.impor'), { forceFormData: true, onSuccess: () => impor.reset() });
    };
    const kirimFoto: FormEventHandler = (e) => {
        e.preventDefault();
        susulan.post(route('survei.foto'), { forceFormData: true, onSuccess: () => susulan.reset() });
    };
    const fileInput = 'border-input bg-background block w-full rounded-lg border px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[var(--data-1)] file:px-3 file:py-1 file:text-white';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Data Survei" />
            <div className="flex flex-col gap-4 p-4">
                <div>
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Data survei lapangan</h1>
                    <p className="text-muted-foreground text-sm">
                        Titik kebun hasil survei kelompok (data riil): foto, koordinat GPS, dan atribut lokasi. Titik juga tampil sebagai lapisan di peta.
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    {[
                        ['Titik survei', titik.length, 'tersimpan di PostGIS'],
                        ['Belum ada foto', tanpaFoto, 'unggah foto susulan di bawah'],
                        ['Di luar Kampar', luarKampar, 'berdasarkan batas kabupaten BPS'],
                    ].map(([judul, n, ket]) => (
                        <Card key={judul as string} className="p-5">
                            <span className="text-muted-foreground text-sm">{judul}</span>
                            <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{n}</div>
                            <div className="text-muted-foreground mt-1 text-xs">{ket}</div>
                        </Card>
                    ))}
                </div>

                {admin && (
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card className="p-5">
                            <h2 className="font-semibold">Impor dari Google Sheet</h2>
                            <p className="text-muted-foreground mt-1 text-sm">
                                Di Google Sheet pilih File, Download, Comma-separated values (.csv). Baris dengan kode yang sudah ada akan diperbarui.
                            </p>
                            <form onSubmit={kirimImpor} className="mt-4 grid gap-3">
                                <label className="grid gap-1.5 text-sm">
                                    Berkas CSV
                                    <input type="file" accept=".csv,text/csv" className={fileInput} onChange={(e) => impor.setData('csv', e.target.files?.[0] ?? null)} />
                                    <InputError message={impor.errors.csv} />
                                </label>
                                <label className="grid gap-1.5 text-sm">
                                    Foto (opsional, bisa pilih banyak sekaligus)
                                    <input type="file" accept="image/*" multiple className={fileInput} onChange={(e) => impor.setData('foto', Array.from(e.target.files ?? []))} />
                                    <InputError message={impor.errors.foto ?? Object.entries(impor.errors).find(([k]) => k.startsWith('foto.'))?.[1]} />
                                </label>
                                {impor.progress && <progress value={impor.progress.percentage} max="100" className="w-full" />}
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button type="submit" disabled={!impor.data.csv || impor.processing}>
                                        {impor.processing && <LoaderCircle className="size-4 animate-spin" />}
                                        Impor
                                    </Button>
                                    <Button variant="outline" asChild>
                                        <a href={route('survei.template')}>
                                            <Download className="size-4" /> Template CSV
                                        </a>
                                    </Button>
                                </div>
                            </form>
                        </Card>
                        <Card className="p-5">
                            <h2 className="font-semibold">Unggah foto susulan</h2>
                            <p className="text-muted-foreground mt-1 text-sm">
                                Foto dicocokkan ke titik survei lewat nama file pada kolom foto (contoh S01.jpg). Server menerima paling banyak sekitar 20 foto per
                                unggahan, jadi unggah bertahap bila fotonya banyak.
                            </p>
                            <form onSubmit={kirimFoto} className="mt-4 grid gap-3">
                                <input type="file" accept="image/*" multiple className={fileInput} onChange={(e) => susulan.setData('foto', Array.from(e.target.files ?? []))} />
                                <InputError message={susulan.errors.foto ?? Object.entries(susulan.errors).find(([k]) => k.startsWith('foto.'))?.[1]} />
                                {susulan.progress && <progress value={susulan.progress.percentage} max="100" className="w-full" />}
                                <Button type="submit" className="w-fit" disabled={!susulan.data.foto.length || susulan.processing}>
                                    {susulan.processing && <LoaderCircle className="size-4 animate-spin" />}
                                    Unggah {susulan.data.foto.length ? `${susulan.data.foto.length} foto` : 'foto'}
                                </Button>
                            </form>
                        </Card>
                    </div>
                )}

                {laporan && (laporan.galat.length > 0 || laporan.peringatan.length > 0) && (
                    <Card className="p-5">
                        <h2 className="font-semibold">Catatan impor terakhir</h2>
                        <p className="text-muted-foreground text-sm">
                            {laporan.baru} titik baru, {laporan.diperbarui} diperbarui, {laporan.foto} foto tersimpan.
                        </p>
                        <ul className="mt-3 space-y-1 text-sm">
                            {laporan.galat.map((c, i) => (
                                <li key={'g' + i} className="text-[var(--status-tidak)]">
                                    Baris {c.baris} ({c.kode}): {c.pesan} Baris ini tidak diimpor.
                                </li>
                            ))}
                            {laporan.peringatan.map((c, i) => (
                                <li key={'p' + i} className="text-muted-foreground">
                                    Baris {c.baris} ({c.kode}): {c.pesan}
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}

                <div className="kaca-padat overflow-x-auto rounded-2xl">
                    <table className="w-full text-sm">
                        <thead className="bg-[rgb(37_99_235/0.06)] text-left">
                            <tr>
                                {['Foto', 'Kode', 'Lokasi', 'Kondisi', 'Koordinat', 'Analisis PostGIS', 'Survei', ''].map((h) => (
                                    <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {titik.map((t) => (
                                <tr key={t.id} className="align-top hover:bg-[rgb(37_99_235/0.05)]">
                                    <td className="px-3 py-2">
                                        {t.foto_url ? (
                                            <a href={t.foto_url} target="_blank" rel="noreferrer">
                                                <img src={t.foto_url} alt={`Foto ${t.kode}`} className="size-14 rounded-lg object-cover" loading="lazy" />
                                            </a>
                                        ) : (
                                            <div className="bg-muted text-muted-foreground flex size-14 items-center justify-center rounded-lg text-center text-[10px] leading-tight">
                                                {t.foto ?? 'tanpa foto'}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-2 font-medium">{t.kode}</td>
                                    <td className="px-3 py-2">
                                        {[t.desa_kelurahan, t.kecamatan, t.kabupaten_kota].filter(Boolean).join(', ') || '-'}
                                        {t.nama_jalan_akses && <span className="text-muted-foreground block text-xs">{t.nama_jalan_akses}</span>}
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        {t.kondisi_tanaman ?? '-'}
                                        <span className="text-muted-foreground block text-xs">
                                            {[t.perkiraan_umur_tahun != null && `${angka(t.perkiraan_umur_tahun, 0)} th`, t.perkiraan_luas_ha != null && `${angka(t.perkiraan_luas_ha)} ha`]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    </td>
                                    <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                                        {t.lat.toFixed(6)}
                                        <br />
                                        {t.lng.toFixed(6)}
                                    </td>
                                    <td className="px-3 py-2 text-xs">
                                        <div>Kabupaten: {t.kabupaten_terdeteksi ?? 'di luar Riau'}</div>
                                        {t.kebun_terdekat && (
                                            <div className="text-muted-foreground">
                                                Kebun terdekat {t.kebun_terdekat.kode} ({t.jarak_kebun_m != null ? angka(t.jarak_kebun_m / 1000, 1) : '-'} km)
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-3 py-2 text-xs whitespace-nowrap">
                                        {t.surveyor ?? '-'}
                                        <span className="text-muted-foreground block">{tanggalPanjang(t.tanggal_survei)}</span>
                                    </td>
                                    <td className="px-3 py-2">
                                        <div className="flex gap-1">
                                            <Button size="sm" variant="outline" asChild>
                                                <Link href={route('peta', { survei: t.id })}>
                                                    <MapPin className="size-4" /> Peta
                                                </Link>
                                            </Button>
                                            {admin && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    aria-label={`Hapus titik ${t.kode}`}
                                                    onClick={() => confirm(`Hapus titik survei ${t.kode}?`) && router.delete(route('survei.destroy', t.id), { preserveScroll: true })}
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!titik.length && (
                                <tr>
                                    <td colSpan={8} className="text-muted-foreground px-3 py-10 text-center">
                                        Belum ada data survei. {admin ? 'Impor berkas CSV dari Google Sheet di atas.' : 'Admin belum mengimpor data survei.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
