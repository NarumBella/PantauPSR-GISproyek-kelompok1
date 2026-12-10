import { BatangTunggal, HasilPerKoperasi, KomposisiHasil } from '@/components/grafik-dashboard';
import { LencanaHasil, LencanaLaporan } from '@/components/lencana';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { angka, bulanTahun, STATUS_CITRA } from '@/lib/status';
import type { BreadcrumbItem, HasilVerifikasi, Laporan, SharedData, StatusCitra } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { UserPlus } from 'lucide-react';

interface Props {
    ringkasan: { jumlah_kebun: number; total_luas_ha: number; laporan_menunggu: number; perlu_perhatian: number; belum_dilaporkan: number };
    per_hasil: Partial<Record<HasilVerifikasi, number>>;
    per_status: Partial<Record<StatusCitra, number>>;
    per_koperasi: { koperasi: string; jumlah: number; luas_ha: number; ok: number; cek: number; bad: number }[];
    perhatian: {
        id: number;
        kode: string;
        pemilik: string;
        kecamatan: string;
        tahap_klaim: string;
        hasil_verifikasi: HasilVerifikasi;
        alasan_verifikasi: string;
    }[];
    laporan_terbaru: Laporan[];
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Dashboard', href: '/dashboard' }];

export default function Dashboard({ ringkasan, per_hasil, per_status, per_koperasi, perhatian, laporan_terbaru }: Props) {
    const { auth, menungguPersetujuan } = usePage<SharedData>().props;
    const n = Math.max(1, ringkasan.jumlah_kebun);
    const kartu = [
        { judul: 'Kebun dipantau', nilai: ringkasan.jumlah_kebun, ket: `${per_koperasi.length} koperasi` },
        {
            judul: 'Total luas',
            nilai: `${angka(ringkasan.total_luas_ha, 1)} ha`,
            ket: `rata-rata ${angka(ringkasan.total_luas_ha / n)} ha per kebun`,
        },
        { judul: 'Laporan menunggu', nilai: ringkasan.laporan_menunggu, ket: 'belum diputuskan petugas' },
        {
            judul: 'Perlu perhatian',
            nilai: ringkasan.perlu_perhatian,
            ket: `${angka((ringkasan.perlu_perhatian * 100) / n, 0)}% kebun perlu dicek atau tidak sesuai`,
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <div>
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Selamat datang, {auth.user.name}</h1>
                    <p className="text-muted-foreground text-sm">
                        {auth.user.peran === 'koperasi'
                            ? `Ringkasan kebun anggota ${auth.user.koperasi?.nama ?? ''}.`
                            : 'Ringkasan pemantauan peremajaan sawit rakyat di Kabupaten Kampar.'}
                    </p>
                </div>

                {auth.user.peran === 'admin' && menungguPersetujuan > 0 && (
                    <Link
                        href={route('pengguna.index')}
                        className="flex items-center gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-950 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100 dark:hover:bg-amber-500/15"
                    >
                        <UserPlus className="size-5 shrink-0" />
                        <span className="flex-1">
                            <b>{menungguPersetujuan} pendaftar koperasi</b> menunggu persetujuan Anda.
                        </span>
                        <span className="font-medium underline-offset-2 hover:underline">Tinjau sekarang</span>
                    </Link>
                )}

                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {kartu.map((k) => (
                        <Card key={k.judul} className="p-5">
                            <span className="text-muted-foreground text-sm">{k.judul}</span>
                            <div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{k.nilai}</div>
                            <div className="text-muted-foreground mt-1 text-xs">{k.ket}</div>
                        </Card>
                    ))}
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="py-4">
                        <CardHeader className="px-4">
                            <CardTitle className="text-base">Klaim dibandingkan citra</CardTitle>
                            <CardDescription>Hasil cek otomatis kebun yang sudah dilaporkan koperasi</CardDescription>
                        </CardHeader>
                        <CardContent className="px-4">
                            {ringkasan.belum_dilaporkan < ringkasan.jumlah_kebun ? (
                                <KomposisiHasil perHasil={per_hasil} />
                            ) : (
                                <p className="text-muted-foreground text-sm">
                                    Belum ada laporan tahap dari koperasi, jadi belum ada klaim yang dibandingkan dengan citra.
                                </p>
                            )}
                            {ringkasan.belum_dilaporkan > 0 && ringkasan.belum_dilaporkan < ringkasan.jumlah_kebun && (
                                <p className="text-muted-foreground mt-2 text-xs">{ringkasan.belum_dilaporkan} kebun belum dilaporkan.</p>
                            )}
                        </CardContent>
                    </Card>
                    <Card className="py-4 lg:col-span-2">
                        <CardHeader className="px-4">
                            <CardTitle className="text-base">Hasil per koperasi</CardTitle>
                            <CardDescription>Panjang batang menunjukkan jumlah kebun; sorot segmen untuk rinciannya</CardDescription>
                        </CardHeader>
                        <CardContent className="px-4">
                            <HasilPerKoperasi data={per_koperasi} />
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="py-4 lg:col-span-2">
                        <CardHeader className="px-4">
                            <CardTitle className="text-base">Kebun yang perlu perhatian</CardTitle>
                        </CardHeader>
                        <CardContent className="px-4">
                            <ul className="divide-y">
                                {perhatian.map((k) => (
                                    <li key={k.id} className="py-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <Link href={route('peta', { kebun: k.id })} className="font-medium hover:underline">
                                                {k.kode} · {k.pemilik} <span className="text-muted-foreground font-normal">({k.kecamatan})</span>
                                            </Link>
                                            <LencanaHasil hasil={k.hasil_verifikasi} />
                                        </div>
                                        <p className="text-muted-foreground text-sm">{k.alasan_verifikasi}</p>
                                    </li>
                                ))}
                                {!perhatian.length && (
                                    <li className="text-muted-foreground py-2 text-sm">
                                        {ringkasan.belum_dilaporkan === ringkasan.jumlah_kebun
                                            ? 'Belum ada klaim yang perlu dicek.'
                                            : 'Semua klaim sesuai citra.'}
                                    </li>
                                )}
                            </ul>
                        </CardContent>
                    </Card>
                    <div className="flex flex-col gap-4">
                        <Card className="py-4">
                            <CardHeader className="px-4">
                                <CardTitle className="text-base">Status dari citra</CardTitle>
                            </CardHeader>
                            <CardContent className="px-4">
                                <BatangTunggal
                                    data={(Object.keys(STATUS_CITRA) as StatusCitra[]).map((s) => ({
                                        label: STATUS_CITRA[s],
                                        nilai: per_status[s] ?? 0,
                                    }))}
                                />
                            </CardContent>
                        </Card>
                        <Card className="py-4">
                            <CardHeader className="px-4">
                                <CardTitle className="text-base">Laporan terbaru</CardTitle>
                            </CardHeader>
                            <CardContent className="px-4">
                                <ul className="divide-y text-sm">
                                    {laporan_terbaru.map((l) => (
                                        <li key={l.id} className="flex items-center justify-between gap-2 py-1.5">
                                            <span>
                                                {l.kebun?.kode} · {l.tahap}
                                                <span className="text-muted-foreground block text-xs">{bulanTahun(l.bulan_selesai)}</span>
                                            </span>
                                            <LencanaLaporan status={l.status} />
                                        </li>
                                    ))}
                                    {!laporan_terbaru.length && <li className="text-muted-foreground py-1.5">Belum ada laporan.</li>}
                                </ul>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
