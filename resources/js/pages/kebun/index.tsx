import { LencanaHasil } from '@/components/lencana';
import { Input } from '@/components/ui/input';
import { UnduhLaporanKebun, UnduhRingkasanKebun } from '@/components/unduh-laporan';
import AppLayout from '@/layouts/app-layout';
import { angka, bulanTahun, STATUS_CITRA } from '@/lib/status';
import type { BreadcrumbItem, Kebun } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { Droplets, MapPin, TreePine } from 'lucide-react';
import { useMemo, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Data Kebun', href: '/kebun' }];

export default function DataKebun({ kebun }: { kebun: Kebun[] }) {
    // kata kunci bisa datang dari kotak cari di sidebar (?cari=...)
    const { url } = usePage();
    const [cari, setCari] = useState(() => new URLSearchParams(url.split('?')[1] ?? '').get('cari') ?? '');
    const daftar = useMemo(() => {
        const q = cari.toLowerCase();
        return kebun.filter((k) => [k.kode, k.pemilik, k.kecamatan, k.koperasi?.nama ?? ''].some((s) => s.toLowerCase().includes(q)));
    }, [kebun, cari]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Data Kebun" />
            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Data kebun yang dipantau</h1>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari kebun" className="w-64" />
                        <UnduhRingkasanKebun />
                    </div>
                </div>
                <div className="kaca-padat overflow-x-auto rounded-2xl">
                    <table className="w-full text-sm">
                        <thead className="bg-[rgb(37_99_235/0.06)] text-left">
                            <tr>
                                {['Kode', 'Pemilik', 'Kecamatan', 'Koperasi', 'Luas (ha)', 'Klaim', 'Status citra', 'Hasil', 'Spasial', ''].map(
                                    (h) => (
                                        <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                                            {h}
                                        </th>
                                    ),
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {daftar.map((k) => (
                                <tr key={k.id} className="hover:bg-[rgb(37_99_235/0.05)]">
                                    <td className="px-3 py-2 font-medium">{k.kode}</td>
                                    <td className="px-3 py-2">{k.pemilik}</td>
                                    <td className="px-3 py-2">{k.kecamatan}</td>
                                    <td className="px-3 py-2">{k.koperasi?.nama}</td>
                                    <td className="px-3 py-2 text-right">{angka(k.luas_ha)}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        {k.tahap_klaim ?? <span className="text-muted-foreground">Belum ada</span>}
                                        {k.tahap_klaim && <span className="text-muted-foreground block text-xs">{bulanTahun(k.tanggal_klaim)}</span>}
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">{k.status_citra ? STATUS_CITRA[k.status_citra] : '-'}</td>
                                    <td className="px-3 py-2">
                                        <LencanaHasil hasil={k.hasil_verifikasi} />
                                    </td>
                                    <td className="px-3 py-2">
                                        <span className="flex gap-1">
                                            {k.di_kawasan_hutan && <TreePine className="size-4 text-red-600" aria-label="Beririsan kawasan hutan" />}
                                            {k.di_buffer_sungai && <Droplets className="size-4 text-amber-600" aria-label="Dalam buffer sungai" />}
                                        </span>
                                    </td>
                                    <td className="py-2 pr-3 pl-1">
                                        <div className="flex items-center gap-1.5">
                                            <UnduhLaporanKebun id={k.id} kode={k.kode} ringkas className="gap-1" />
                                            <Link
                                                href={route('peta', { kebun: k.id })}
                                                className="text-kobalt flex items-center gap-1 hover:underline dark:text-[#8fb2ff]"
                                            >
                                                <MapPin className="size-4" /> Peta
                                            </Link>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
