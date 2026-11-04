import { HASIL, STATUS_LAPORAN } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { HasilVerifikasi, StatusLaporan } from '@/types';

export function LencanaHasil({ hasil, className }: { hasil: HasilVerifikasi | null; className?: string }) {
    if (!hasil) return <span className="text-muted-foreground">-</span>;
    return (
        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', HASIL[hasil].kelas, className)}>
            <span className="size-1.5 rounded-full" style={{ background: HASIL[hasil].css }} />
            {HASIL[hasil].label}
        </span>
    );
}

export function LencanaLaporan({ status }: { status: StatusLaporan }) {
    return (
        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', STATUS_LAPORAN[status].kelas)}>
            {STATUS_LAPORAN[status].label}
        </span>
    );
}
