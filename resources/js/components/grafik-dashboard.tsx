import { angka, HASIL } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { HasilVerifikasi } from '@/types';
import { useState } from 'react';

/**
 * Grafik dashboard dibuat sebagai HTML biasa (tanpa Chart.js) agar ikut palet dan tema:
 * batang tipis berujung bulat, celah 2 px antarsegmen, label angka langsung, dan tooltip saat disorot.
 * Warna status memakai variabel --status-* yang sudah diuji buta warna untuk mode terang dan gelap.
 */
const URUTAN: HasilVerifikasi[] = ['ok', 'cek', 'bad'];

interface Tip {
    x: number;
    y: number;
    judul: string;
    isi: string;
}

/** Tooltip mengambang yang mengikuti kursor di dalam kartu. */
function useTooltip() {
    const [tip, setTip] = useState<Tip | null>(null);
    const pasang = (judul: string, isi: string) => ({
        onMouseMove: (e: React.MouseEvent) => {
            const kotak = (e.currentTarget.closest('[data-grafik]') as HTMLElement).getBoundingClientRect();
            setTip({ x: e.clientX - kotak.left, y: e.clientY - kotak.top, judul, isi });
        },
        onMouseLeave: () => setTip(null),
    });
    const elemen = tip && (
        <div
            className="bg-popover text-popover-foreground pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg"
            style={{ left: tip.x, top: tip.y }}
        >
            <div className="font-semibold">{tip.judul}</div>
            <div className="text-muted-foreground">{tip.isi}</div>
        </div>
    );
    return { pasang, elemen };
}

function Legenda() {
    return (
        <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {URUTAN.map((h) => (
                <li key={h} className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: HASIL[h].css }} />
                    {HASIL[h].label}
                </li>
            ))}
        </ul>
    );
}

/** Angka utama + satu batang tersegmen untuk komposisi hasil cek seluruh kebun. */
export function KomposisiHasil({ perHasil }: { perHasil: Partial<Record<HasilVerifikasi, number>> }) {
    const { pasang, elemen } = useTooltip();
    const total = URUTAN.reduce((a, h) => a + (perHasil[h] ?? 0), 0) || 1;
    const persen = (h: HasilVerifikasi) => ((perHasil[h] ?? 0) * 100) / total;

    return (
        <div data-grafik className="relative flex h-full flex-col gap-5">
            <div>
                <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-semibold tracking-tight">{angka(persen('ok'), 0)}%</span>
                    <span className="text-muted-foreground text-sm">klaim sesuai citra</span>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                    {perHasil.ok ?? 0} dari {total} kebun cocok dengan pola NDVI dan radar.
                </p>
            </div>

            <div className="flex h-3.5 w-full gap-[2px]" role="img" aria-label={URUTAN.map((h) => `${HASIL[h].label} ${perHasil[h] ?? 0}`).join(', ')}>
                {URUTAN.filter((h) => perHasil[h]).map((h) => (
                    <div
                        key={h}
                        className="h-full rounded-[4px] transition-opacity hover:opacity-80"
                        style={{ width: `${persen(h)}%`, background: HASIL[h].css }}
                        {...pasang(HASIL[h].label, `${perHasil[h]} kebun · ${angka(persen(h), 1)}%`)}
                    />
                ))}
            </div>

            <ul className="divide-border divide-y text-sm">
                {URUTAN.map((h) => (
                    <li key={h} className="flex items-center gap-2.5 py-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: HASIL[h].css }} />
                        <span className="flex-1">{HASIL[h].label}</span>
                        <span className="font-semibold tabular-nums">{perHasil[h] ?? 0}</span>
                        <span className="text-muted-foreground w-12 text-right tabular-nums">{angka(persen(h), 0)}%</span>
                    </li>
                ))}
            </ul>
            {elemen}
        </div>
    );
}

export interface BarisKoperasi {
    koperasi: string;
    jumlah: number;
    ok: number;
    cek: number;
    bad: number;
}

/** Batang horizontal bertumpuk per koperasi; panjang batang sebanding jumlah kebun. */
export function HasilPerKoperasi({ data }: { data: BarisKoperasi[] }) {
    const { pasang, elemen } = useTooltip();
    const maks = Math.max(1, ...data.map((d) => d.jumlah));

    return (
        <div data-grafik className="relative flex flex-col gap-4">
            <Legenda />
            <ul className="flex flex-col gap-5">
                {data.map((d) => (
                    <li key={d.koperasi} className="grid grid-cols-[minmax(0,10.5rem)_1fr] items-center gap-3 max-sm:grid-cols-1 max-sm:gap-1">
                        <span className="truncate text-sm" title={d.koperasi}>
                            {d.koperasi}
                        </span>
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-3.5 gap-[2px]" style={{ width: `${(d.jumlah / maks) * 100}%` }}>
                                {URUTAN.filter((h) => d[h]).map((h) => (
                                    <div
                                        key={h}
                                        className="h-full rounded-[4px] transition-opacity hover:opacity-80"
                                        style={{ flexGrow: d[h], flexBasis: 0, background: HASIL[h].css }}
                                        {...pasang(d.koperasi, `${HASIL[h].label}: ${d[h]} kebun`)}
                                    />
                                ))}
                            </div>
                            <span className="text-muted-foreground shrink-0 text-xs tabular-nums">{d.jumlah} kebun</span>
                        </div>
                    </li>
                ))}
            </ul>
            {elemen}
        </div>
    );
}

/** Batang tunggal satu warna untuk membandingkan jumlah per kategori. */
export function BatangTunggal({ data, satuan = 'kebun' }: { data: { label: string; nilai: number }[]; satuan?: string }) {
    const { pasang, elemen } = useTooltip();
    const maks = Math.max(1, ...data.map((d) => d.nilai));
    return (
        <div data-grafik className="relative">
            <ul className="flex flex-col gap-3">
                {data.map((d) => (
                    <li key={d.label} className="text-sm">
                        <div className="mb-1 flex justify-between">
                            <span>{d.label}</span>
                            <span className="font-semibold tabular-nums">{d.nilai}</span>
                        </div>
                        <div className="bg-muted h-2 w-full rounded-full">
                            <div
                                className={cn('h-full rounded-full transition-opacity hover:opacity-80', d.nilai === 0 && 'hidden')}
                                style={{ width: `${(d.nilai / maks) * 100}%`, background: 'var(--data-1)' }}
                                {...pasang(d.label, `${d.nilai} ${satuan}`)}
                            />
                        </div>
                    </li>
                ))}
            </ul>
            {elemen}
        </div>
    );
}
