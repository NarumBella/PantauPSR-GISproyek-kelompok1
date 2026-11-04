import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { PERAN_LABEL, tanggalPanjang } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, Peran, SharedData, User } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Pengguna', href: '/pengguna' }];

const KELAS_STATUS = {
    menunggu: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    aktif: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    ditolak: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
};

export default function Pengguna({ pengguna }: { pengguna: User[] }) {
    const { auth } = usePage<SharedData>().props;
    const ubah = (u: User, data: Partial<Pick<User, 'status' | 'peran'>>) => router.patch(route('pengguna.update', u.id), data, { preserveScroll: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pengguna" />
            <div className="flex flex-col gap-4 p-4">
                <div>
                    <h1 className="font-display text-2xl font-semibold tracking-tight">Pengguna dan persetujuan akun</h1>
                    <p className="text-muted-foreground text-sm">Pendaftar koperasi baru berstatus menunggu sampai disetujui admin.</p>
                </div>
                <div className="kaca-padat overflow-x-auto rounded-2xl">
                    <table className="w-full text-sm">
                        <thead className="bg-[rgb(37_99_235/0.06)] text-left">
                            <tr>
                                {['Nama', 'Email', 'Telepon', 'Koperasi', 'Peran', 'Status', 'Terdaftar', 'Tindakan'].map((h) => (
                                    <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {pengguna.map((u) => (
                                <tr key={u.id} className={cn(u.status === 'menunggu' && 'bg-amber-50/60 dark:bg-amber-950/20')}>
                                    <td className="px-3 py-2 font-medium">{u.name}</td>
                                    <td className="px-3 py-2">{u.email}</td>
                                    <td className="px-3 py-2">{u.telepon ?? '-'}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{u.koperasi?.nama ?? '-'}</td>
                                    <td className="px-3 py-2">
                                        <select
                                            className="border-input h-8 rounded-md border bg-transparent px-2"
                                            value={u.peran}
                                            disabled={u.id === auth.user.id}
                                            onChange={(e) => ubah(u, { peran: e.target.value as Peran })}
                                        >
                                            {(Object.keys(PERAN_LABEL) as Peran[]).map((p) => (
                                                <option key={p} value={p}>
                                                    {PERAN_LABEL[p]}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="px-3 py-2">
                                        <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', KELAS_STATUS[u.status])}>{u.status}</span>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">{tanggalPanjang(u.created_at)}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        {u.id !== auth.user.id && (
                                            <span className="flex gap-1">
                                                {u.status !== 'aktif' && (
                                                    <Button size="sm" className="bg-emerald-700 hover:bg-emerald-800" onClick={() => ubah(u, { status: 'aktif' })}>
                                                        Setujui
                                                    </Button>
                                                )}
                                                {u.status !== 'ditolak' && (
                                                    <Button size="sm" variant="outline" onClick={() => ubah(u, { status: 'ditolak' })}>
                                                        {u.status === 'aktif' ? 'Nonaktifkan' : 'Tolak'}
                                                    </Button>
                                                )}
                                            </span>
                                        )}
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
