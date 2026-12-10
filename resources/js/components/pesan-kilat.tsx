import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * Pop-up pemberitahuan di pojok kanan atas untuk pesan kilat dari server (flash "pesan"),
 * misalnya "Pendaftaran berhasil" atau "Akun disetujui". Hilang sendiri setelah 6 detik.
 */
export function PesanKilat() {
    const { flash } = usePage<SharedData>().props;
    const [pesan, setPesan] = useState<string | null>(null);

    useEffect(() => {
        if (!flash?.pesan) return;
        setPesan(flash.pesan);
        const t = setTimeout(() => setPesan(null), 6000);
        return () => clearTimeout(t);
    }, [flash?.pesan]);

    if (!pesan) return null;

    return (
        <div
            role="status"
            aria-live="polite"
            className="fixed top-4 right-4 left-4 z-[100] mx-auto flex max-w-sm animate-[muncul-kilat_320ms_ease-out] items-start gap-3 rounded-2xl border border-emerald-300/60 bg-white p-4 text-sm text-[#0b1f3a] shadow-[0_18px_40px_-12px_rgba(11,31,58,0.35)] sm:left-auto dark:border-emerald-500/30 dark:bg-[#0f1d36] dark:text-[#e6edf8]"
        >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="flex-1 leading-relaxed">{pesan}</p>
            <button onClick={() => setPesan(null)} aria-label="Tutup pemberitahuan" className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
            </button>
        </div>
    );
}
