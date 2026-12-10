import { cn } from '@/lib/utils';
import { FileSpreadsheet, FileText } from 'lucide-react';

// Tautan unduh biasa (bukan navigasi Inertia) karena server mengirim berkas, bukan halaman.
const gayaTombol =
    'inline-flex items-center gap-1.5 rounded-lg border border-[var(--kaca-tepi)] px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary';

/** Tombol unduh laporan verifikasi satu kebun dalam PDF dan deret waktunya dalam CSV. */
export function UnduhLaporanKebun({ id, kode, ringkas = false, className }: { id: number; kode: string; ringkas?: boolean; className?: string }) {
    return (
        <span className={cn('inline-flex gap-1.5', className)}>
            <a
                href={`/kebun/${id}/laporan.pdf`}
                download
                className={cn(gayaTombol, ringkas && 'px-1.5')}
                title={`Unduh laporan verifikasi ${kode} (PDF)`}
                aria-label={`Unduh laporan verifikasi ${kode} (PDF)`}
            >
                <FileText className="size-3.5" /> {!ringkas && 'Laporan PDF'}
            </a>
            <a
                href={`/kebun/${id}/laporan.csv`}
                download
                className={cn(gayaTombol, ringkas && 'px-1.5')}
                title={`Unduh deret waktu NDVI/VH ${kode} (CSV)`}
                aria-label={`Unduh deret waktu NDVI/VH ${kode} (CSV)`}
            >
                <FileSpreadsheet className="size-3.5" /> {!ringkas && 'Deret CSV'}
            </a>
        </span>
    );
}

/** Ringkasan semua kebun yang boleh dilihat pengguna dalam satu CSV. */
export function UnduhRingkasanKebun({ className }: { className?: string }) {
    return (
        <a href="/kebun/ekspor.csv" download className={cn(gayaTombol, 'py-2 text-sm', className)} title="Unduh ringkasan semua kebun (CSV)">
            <FileSpreadsheet className="size-4" /> Unduh ringkasan CSV
        </a>
    );
}
