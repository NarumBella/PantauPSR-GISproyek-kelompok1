import { LencanaHasil, LencanaLaporan } from '@/components/lencana';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { bulanTahun, STATUS_LAPORAN, tanggalPanjang } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, Laporan, Paginasi, SharedData, StatusLaporan } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { FilePlus2, ImageIcon, MapPin, MapPinOff } from 'lucide-react';
import { useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Laporan Kemajuan', href: '/laporan' }];

export default function DaftarLaporan({ laporan, filter }: { laporan: Paginasi<Laporan>; filter: { status: string | null } }) {
    const { auth } = usePage<SharedData>().props;
    const petugas = auth.user.peran !== 'koperasi';
    const [catatan, setCatatan] = useState<Record<number, string>>({});

    const putuskan = (l: Laporan, status: StatusLaporan) =>
        router.patch(route('laporan.verifikasi', l.id), { status, catatan_petugas: catatan[l.id] ?? '' }, { preserveScroll: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Laporan Kemajuan" />
            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Laporan kemajuan tahap</h1>
                    {auth.user.peran === 'koperasi' && (
                        <Button asChild>
                            <Link href={route('laporan.create')}>
                                <FilePlus2 className="size-4" /> Ajukan laporan
                            </Link>
                        </Button>
                    )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {[null, ...(Object.keys(STATUS_LAPORAN) as StatusLaporan[])].map((s) => (
                        <Button key={s ?? 'semua'} size="sm" variant={filter.status === s ? 'default' : 'outline'} asChild>
                            <Link href={route('laporan.index', s ? { status: s } : {})} preserveScroll>
                                {s ? STATUS_LAPORAN[s].label : 'Semua'}
                            </Link>
                        </Button>
                    ))}
                </div>

                <ul className="flex flex-col gap-3">
                    {laporan.data.map((l) => (
                        <li key={l.id} className="kaca-padat rounded-2xl p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                    <Link href={route('peta', { kebun: l.kebun_id })} className="font-medium hover:underline">
                                        {l.kebun?.kode} · {l.kebun?.pemilik}
                                    </Link>
                                    <p className="text-muted-foreground text-sm">
                                        Tahap <b>{l.tahap}</b> selesai {bulanTahun(l.bulan_selesai)} · diajukan {l.pengaju?.name},{' '}
                                        {tanggalPanjang(l.created_at)}
                                    </p>
                                </div>
                                <LencanaLaporan status={l.status} />
                            </div>
                            {l.catatan && <p className="mt-1 text-sm">{l.catatan}</p>}
                            <div className="mt-2 flex flex-col gap-1 rounded-xl bg-[rgb(37_99_235/0.06)] px-3 py-2 text-sm">
                                <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground text-xs">Cek citra otomatis:</span>
                                    <LencanaHasil hasil={l.hasil_cek_citra} />
                                    {l.foto_path && (
                                        <a
                                            href={`/storage/${l.foto_path}`}
                                            target="_blank"
                                            className="ml-auto flex items-center gap-1 text-xs hover:underline"
                                        >
                                            <ImageIcon className="size-3" /> Foto lapangan
                                        </a>
                                    )}
                                </div>
                                {l.foto_geotag && <LencanaGeotag laporan={l} />}
                                <span>{l.alasan_cek_citra}</span>
                            </div>
                            {l.status !== 'diajukan' && l.verifikator && (
                                <p className="text-muted-foreground mt-2 text-sm">
                                    Diputuskan {l.verifikator.name}, {tanggalPanjang(l.diverifikasi_at)}
                                    {l.catatan_petugas && `: ${l.catatan_petugas}`}
                                </p>
                            )}
                            {petugas && l.status === 'diajukan' && (
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <input
                                        className="border-input h-8 min-w-48 flex-1 rounded-md border bg-transparent px-2 text-sm"
                                        placeholder="Catatan petugas (wajib jika ditolak)"
                                        value={catatan[l.id] ?? ''}
                                        onChange={(e) => setCatatan({ ...catatan, [l.id]: e.target.value })}
                                    />
                                    <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800" onClick={() => putuskan(l, 'disetujui')}>
                                        Setujui
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => putuskan(l, 'kunjungan')}>
                                        Kunjungan lapangan
                                    </Button>
                                    <Button size="sm" variant="destructive" onClick={() => putuskan(l, 'ditolak')}>
                                        Tolak
                                    </Button>
                                </div>
                            )}
                        </li>
                    ))}
                    {!laporan.data.length && <li className="text-muted-foreground text-sm">Belum ada laporan.</li>}
                </ul>

                {laporan.links.length > 3 && (
                    <nav className="flex flex-wrap gap-1">
                        {laporan.links.map((t, i) => (
                            <Link
                                key={i}
                                href={t.url ?? '#'}
                                preserveScroll
                                className={cn(
                                    'rounded-md border px-3 py-1 text-sm',
                                    t.active && 'bg-primary text-primary-foreground',
                                    !t.url && 'pointer-events-none opacity-40',
                                )}
                                dangerouslySetInnerHTML={{
                                    __html: t.label.replace('&laquo; Previous', '&laquo;').replace('Next &raquo;', '&raquo;'),
                                }}
                            />
                        ))}
                    </nav>
                )}
            </div>
        </AppLayout>
    );
}

/** Status lokasi GPS foto lapangan terhadap poligon kebun (dibaca dari EXIF di server). */
function LencanaGeotag({ laporan: l }: { laporan: Laporan }) {
    const jarak = l.foto_jarak_m ?? 0;
    const teks =
        l.foto_geotag === 'di_kebun'
            ? `Lokasi GPS foto di dalam kebun${jarak > 0 ? ` (selisih ${jarak} m)` : ''}`
            : l.foto_geotag === 'di_luar'
              ? `Lokasi GPS foto ${jarak >= 1000 ? `${(jarak / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} km` : `${jarak} m`} dari kebun`
              : 'Foto tanpa data lokasi GPS';
    return (
        <span
            className={cn(
                'flex items-center gap-1.5 text-xs',
                l.foto_geotag === 'di_kebun' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300',
            )}
        >
            {l.foto_geotag === 'tanpa_gps' ? <MapPinOff className="size-3.5" /> : <MapPin className="size-3.5" />}
            {teks}
            {l.foto_lat !== null && l.foto_lng !== null && (
                <span className="text-muted-foreground">
                    · {l.foto_lat.toFixed(5)}, {l.foto_lng.toFixed(5)}
                    {l.foto_diambil_at && ` · diambil ${tanggalPanjang(l.foto_diambil_at)}`}
                </span>
            )}
        </span>
    );
}
