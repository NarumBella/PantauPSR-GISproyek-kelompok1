import TextLink from '@/components/text-link';
import AuthLayout from '@/layouts/auth-layout';
import { tanggalPanjang } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { Check, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const JEDA_DETIK = 8;

export default function MenungguPersetujuan({ didaftarkan }: { didaftarkan?: string }) {
    const { auth } = usePage<SharedData>().props;
    const ditolak = auth.user.status === 'ditolak';
    const [hitung, setHitung] = useState(JEDA_DETIK);

    // periksa status otomatis; begitu admin menyetujui, server mengarahkan ke dashboard
    useEffect(() => {
        if (ditolak) return;
        const t = setInterval(() => {
            setHitung((h) => {
                if (h <= 1) {
                    router.reload();
                    return JEDA_DETIK;
                }
                return h - 1;
            });
        }, 1000);
        return () => clearInterval(t);
    }, [ditolak]);

    const tahap = [
        { judul: 'Pendaftaran terkirim', ket: didaftarkan ? tanggalPanjang(didaftarkan) : 'Data akun tersimpan', status: 'selesai' },
        {
            judul: ditolak ? 'Pendaftaran ditolak admin' : 'Diperiksa admin BPDP',
            ket: ditolak ? 'Hubungi admin BPDP untuk informasi lebih lanjut' : 'Admin mencocokkan nama, koperasi, dan nomor telepon',
            status: ditolak ? 'gagal' : 'berjalan',
        },
        { judul: 'Akun aktif', ket: 'Anda bisa melapor kemajuan PSR dan melihat kebun koperasi', status: 'menunggu' },
    ] as const;

    return (
        <AuthLayout
            title={ditolak ? 'Pendaftaran ditolak' : 'Menunggu persetujuan admin'}
            description={
                ditolak ? 'Akun ini tidak disetujui oleh admin BPDP.' : `Terima kasih, ${auth.user.name}. Akun koperasi Anda sedang diperiksa admin.`
            }
        >
            <Head title="Menunggu persetujuan" />
            <div className="space-y-5">
                <ol className="space-y-3">
                    {tahap.map((t, i) => (
                        <li key={t.judul} className="flex gap-3">
                            <span
                                className={cn(
                                    'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                                    t.status === 'selesai' && 'bg-emerald-600 text-white',
                                    t.status === 'berjalan' && 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
                                    t.status === 'gagal' && 'bg-red-600 text-white',
                                    t.status === 'menunggu' && 'text-muted-foreground border border-[var(--kaca-tepi)]',
                                )}
                            >
                                {t.status === 'selesai' ? (
                                    <Check className="size-4" />
                                ) : t.status === 'berjalan' ? (
                                    <Loader2 className="size-4 animate-spin" />
                                ) : t.status === 'gagal' ? (
                                    <X className="size-4" />
                                ) : (
                                    i + 1
                                )}
                            </span>
                            <div>
                                <div className={cn('text-sm font-medium', t.status === 'menunggu' && 'text-muted-foreground')}>{t.judul}</div>
                                <div className="text-muted-foreground text-xs">{t.ket}</div>
                            </div>
                        </li>
                    ))}
                </ol>

                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl border border-[var(--kaca-tepi)] p-3 text-sm">
                    <dt className="text-muted-foreground">Nama</dt>
                    <dd>{auth.user.name}</dd>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="truncate">{auth.user.email}</dd>
                    <dt className="text-muted-foreground">Koperasi</dt>
                    <dd>{auth.user.koperasi?.nama ?? '-'}</dd>
                </dl>

                {!ditolak && (
                    <p className="text-muted-foreground text-center text-xs" aria-live="polite">
                        Status diperiksa otomatis dalam {hitung} detik. Halaman akan langsung terbuka setelah akun disetujui.
                    </p>
                )}

                <div className="text-center text-sm">
                    <TextLink href={route('logout')} method="post" as="button">
                        Keluar
                    </TextLink>
                </div>
            </div>
        </AuthLayout>
    );
}
