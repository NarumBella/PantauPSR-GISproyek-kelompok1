import TextLink from '@/components/text-link';
import AuthLayout from '@/layouts/auth-layout';
import type { SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';

export default function MenungguPersetujuan() {
    const { auth } = usePage<SharedData>().props;
    const ditolak = auth.user.status === 'ditolak';

    return (
        <AuthLayout
            title={ditolak ? 'Pendaftaran ditolak' : 'Menunggu persetujuan admin'}
            description={
                ditolak
                    ? 'Akun ini tidak disetujui. Hubungi pengurus koperasi atau admin BPDP untuk informasi lebih lanjut.'
                    : `Terima kasih, ${auth.user.name}. Akun koperasi Anda (${auth.user.koperasi?.nama ?? '-'}) sedang diperiksa admin. Halaman ini akan terbuka setelah akun disetujui.`
            }
        >
            <Head title="Menunggu persetujuan" />
            <div className="space-y-3 text-center text-sm">
                <TextLink href={route('akun.menunggu')}>Periksa lagi</TextLink>
                <div>
                    <TextLink href={route('logout')} method="post" as="button">
                        Keluar
                    </TextLink>
                </div>
            </div>
        </AuthLayout>
    );
}
