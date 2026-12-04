import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, Kebun } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { FormEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Laporan Kemajuan', href: '/laporan' },
    { title: 'Ajukan', href: '/laporan/buat' },
];

type KebunRingkas = Pick<Kebun, 'id' | 'kode' | 'pemilik' | 'kecamatan' | 'tahap_klaim'>;

export default function AjukanLaporan({ kebun, tahap }: { kebun: KebunRingkas[]; tahap: string[] }) {
    const awal = new URLSearchParams(window.location.search).get('kebun') ?? '';
    const { data, setData, post, processing, errors, progress } = useForm<{
        kebun_id: string;
        tahap: string;
        bulan_selesai: string;
        catatan: string;
        foto: File | null;
    }>({ kebun_id: awal, tahap: '', bulan_selesai: '', catatan: '', foto: null });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('laporan.store'), { forceFormData: true });
    };
    const pilih = 'border-input h-9 w-full rounded-md border bg-transparent px-3 text-sm';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Ajukan Laporan" />
            <div className="max-w-2xl p-4">
                <h1 className="font-display text-2xl font-semibold tracking-tight">Ajukan laporan kemajuan tahap</h1>
                <p className="text-muted-foreground mb-4 text-sm">
                    Setelah dikirim, sistem langsung membandingkan tahap yang dilaporkan dengan deret waktu citra Sentinel kebun tersebut. Hasilnya
                    ikut terkirim ke petugas verifikasi.
                </p>
                <form onSubmit={submit} className="kaca grid gap-4 rounded-2xl p-6">
                    <div className="grid gap-2">
                        <Label htmlFor="kebun_id">Kebun</Label>
                        <select id="kebun_id" className={pilih} value={data.kebun_id} onChange={(e) => setData('kebun_id', e.target.value)} required>
                            <option value="">Pilih kebun</option>
                            {kebun.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.kode} · {k.pemilik} ({k.kecamatan}) · tahap terakhir: {k.tahap_klaim ?? 'belum ada'}
                                </option>
                            ))}
                        </select>
                        <InputError message={errors.kebun_id} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="tahap">Tahap yang selesai</Label>
                            <select id="tahap" className={pilih} value={data.tahap} onChange={(e) => setData('tahap', e.target.value)} required>
                                <option value="">Pilih tahap</option>
                                {tahap.map((t) => (
                                    <option key={t}>{t}</option>
                                ))}
                            </select>
                            <InputError message={errors.tahap} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="bulan_selesai">Bulan selesai</Label>
                            <Input
                                id="bulan_selesai"
                                type="month"
                                value={data.bulan_selesai}
                                onChange={(e) => setData('bulan_selesai', e.target.value)}
                                required
                            />
                            <InputError message={errors.bulan_selesai} />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="foto">Foto lapangan bergeotag (opsional, maks. 5 MB)</Label>
                        <p className="text-muted-foreground text-xs">
                            Ambil foto langsung dengan kamera ponsel dengan lokasi (GPS) aktif. Sistem membaca lokasi foto dan mengeceknya terhadap
                            batas kebun; foto tanpa lokasi atau diambil di luar kebun tidak dihitung sebagai bukti lapangan.
                        </p>
                        <Input id="foto" type="file" accept="image/*" onChange={(e) => setData('foto', e.target.files?.[0] ?? null)} />
                        {progress && <progress value={progress.percentage} max="100" className="w-full" />}
                        <InputError message={errors.foto} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="catatan">Catatan</Label>
                        <textarea
                            id="catatan"
                            rows={3}
                            className="border-input rounded-md border bg-transparent px-3 py-2 text-sm"
                            value={data.catatan}
                            onChange={(e) => setData('catatan', e.target.value)}
                            placeholder="Contoh: bibit bersertifikat sudah ditanam 143 batang per hektare"
                        />
                        <InputError message={errors.catatan} />
                    </div>
                    <Button type="submit" disabled={processing} className="w-fit">
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        Kirim laporan
                    </Button>
                </form>
            </div>
        </AppLayout>
    );
}
