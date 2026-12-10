import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { angka } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { ChevronDown, FileSpreadsheet, Repeat, ScrollText, Search, X } from 'lucide-react';
import { useState } from 'react';

type StatusLog = 'selesai' | 'ditolak' | 'batas_putaran' | 'galat';

interface Langkah {
    tool: string;
    input: Record<string, unknown>;
    hasil: string;
    galat: boolean;
}

interface Log {
    id: number;
    user: { id: number; name: string } | null;
    peran: string;
    pertanyaan: string;
    kunci_pertanyaan: string;
    panjang_riwayat: number;
    jawaban: string | null;
    langkah: Langkah[] | null;
    status: StatusLog;
    pesan_galat: string | null;
    model: string | null;
    putaran: number;
    token_masuk: number;
    token_keluar: number;
    token_cache: number;
    durasi_ms: number;
    created_at: string;
}

interface Halaman<T> {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    total: number;
    from: number | null;
    to: number | null;
}

interface Statistik {
    total: number;
    galat: number;
    selesai: number;
    durasi_ms: number | null;
    token_masuk: number;
    token_keluar: number;
    pengguna: number;
    tool: { tool: string; n: number }[];
    angka_tanpa_tool: number;
}

interface Ulangan {
    kunci: string;
    pertanyaan: string;
    jumlah: number;
    tool_sama_persen: number;
    jawaban_berbeda: number;
}

interface Filter {
    status?: StatusLog;
    cari?: string;
    kunci?: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Asisten AI', href: '/asisten' },
    { title: 'Log', href: '/asisten/log' },
];

const STATUS: Record<StatusLog, { label: string; kelas: string }> = {
    selesai: { label: 'Selesai', kelas: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
    ditolak: { label: 'Ditolak model', kelas: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
    batas_putaran: { label: 'Batas langkah', kelas: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
    galat: { label: 'Galat', kelas: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' },
};

const waktu = (t: string) =>
    new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const detik = (ms: number | null) => (ms === null ? '-' : `${angka(ms / 1000, 1)} dtk`);

export default function LogAsisten({
    log,
    filter,
    statistik,
    ulangan,
}: {
    log: Halaman<Log>;
    filter: Filter;
    statistik: Statistik;
    ulangan: Ulangan[];
}) {
    const [cari, setCari] = useState(filter.cari ?? '');
    const [terbuka, setTerbuka] = useState<number | null>(null);
    const terapkan = (ubah: Partial<Filter>) => {
        const baru = { ...filter, ...ubah };
        const bersih = Object.fromEntries(Object.entries(baru).filter(([, v]) => v));
        router.get('/asisten/log', bersih, { preserveState: true, preserveScroll: true });
    };
    const persenBerhasil = statistik.total ? Math.round((100 * statistik.selesai) / statistik.total) : 0;
    const tertinggi = Math.max(1, ...statistik.tool.map((t) => t.n));
    const paramEkspor = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Log Asisten AI" />
            <div className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <ScrollText className="text-kobalt size-6" /> Log Asisten AI
                        </h1>
                        <p className="text-muted-foreground max-w-2xl text-sm">
                            Setiap pertanyaan dicatat bersama tool yang dipanggil dan hasilnya, supaya angka di jawaban bisa dicocokkan dengan
                            keluaran PostGIS dan konsistensi jawaban bisa diuji.
                        </p>
                    </div>
                    <a
                        href={`/asisten/log/ekspor.csv${paramEkspor ? `?${paramEkspor}` : ''}`}
                        download
                        className="hover:border-primary/50 hover:bg-primary/10 hover:text-primary inline-flex items-center gap-1.5 rounded-lg border border-[var(--kaca-tepi)] px-3 py-2 text-sm font-medium transition-colors"
                    >
                        <FileSpreadsheet className="size-4" /> Unduh log CSV
                    </a>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Kartu judul="Pertanyaan" isi={angka(statistik.total, 0)} ket={`dari ${statistik.pengguna} pengguna`} />
                    <Kartu
                        judul="Berhasil dijawab"
                        isi={statistik.total ? `${persenBerhasil}%` : '-'}
                        ket={statistik.galat ? `${statistik.galat} galat` : 'tanpa galat'}
                    />
                    <Kartu judul="Rata-rata waktu jawab" isi={detik(statistik.durasi_ms)} ket="pertanyaan yang selesai" />
                    <Kartu
                        judul="Token Claude"
                        isi={angka(statistik.token_masuk + statistik.token_keluar, 0)}
                        ket={`${angka(statistik.token_masuk, 0)} masuk · ${angka(statistik.token_keluar, 0)} keluar`}
                    />
                </div>

                <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
                    <section className="kaca-padat rounded-2xl p-4">
                        <h2 className="font-semibold">Tool yang dipanggil</h2>
                        {statistik.tool.length === 0 ? (
                            <p className="text-muted-foreground mt-2 text-sm">Belum ada tool yang dipanggil.</p>
                        ) : (
                            <ul className="mt-3 space-y-2">
                                {statistik.tool.map((t) => (
                                    <li key={t.tool} className="text-sm">
                                        <div className="flex justify-between gap-2">
                                            <code className="text-xs">{t.tool}</code>
                                            <span className="tabular-nums">{t.n}</span>
                                        </div>
                                        <div className="bg-primary/10 mt-1 h-1.5 overflow-hidden rounded-full">
                                            <div className="bg-primary h-full rounded-full" style={{ width: `${(100 * t.n) / tertinggi}%` }} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <p
                            className={cn(
                                'mt-4 rounded-lg px-3 py-2 text-xs',
                                statistik.angka_tanpa_tool
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
                            )}
                        >
                            {statistik.angka_tanpa_tool
                                ? `${statistik.angka_tanpa_tool} jawaban menyebut angka tanpa memanggil tool. Periksa jawaban itu.`
                                : 'Tidak ada jawaban berangka yang dibuat tanpa memanggil tool.'}
                        </p>
                    </section>

                    <section className="kaca-padat rounded-2xl p-4">
                        <h2 className="flex items-center gap-2 font-semibold">
                            <Repeat className="size-4" /> Uji konsistensi
                        </h2>
                        <p className="text-muted-foreground text-xs">
                            Pertanyaan yang sama diajukan lebih dari sekali. Target proposal: kesimpulan sama pada minimal 90% ulangan. Susunan tool
                            dihitung otomatis; kesamaan kesimpulan dinilai dengan membaca jawabannya.
                        </p>
                        {ulangan.length === 0 ? (
                            <p className="text-muted-foreground mt-3 text-sm">
                                Belum ada pertanyaan yang diulang. Ajukan pertanyaan yang sama beberapa kali di halaman Asisten AI untuk mengujinya.
                            </p>
                        ) : (
                            <div className="mt-2 overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="text-muted-foreground text-left text-xs">
                                        <tr>
                                            <th className="py-1.5 pr-3 font-medium">Pertanyaan</th>
                                            <th className="px-2 py-1.5 font-medium">Ulangan</th>
                                            <th className="px-2 py-1.5 font-medium">Tool sama</th>
                                            <th className="px-2 py-1.5 font-medium">Teks berbeda</th>
                                            <th />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {ulangan.map((u) => (
                                            <tr key={u.kunci}>
                                                <td className="py-1.5 pr-3">{u.pertanyaan}</td>
                                                <td className="px-2 py-1.5 tabular-nums">{u.jumlah}x</td>
                                                <td className="px-2 py-1.5">
                                                    <span
                                                        className={cn(
                                                            'rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
                                                            u.tool_sama_persen >= 90
                                                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                                                        )}
                                                    >
                                                        {u.tool_sama_persen}%
                                                    </span>
                                                </td>
                                                <td className="px-2 py-1.5 tabular-nums">{u.jawaban_berbeda}</td>
                                                <td className="py-1.5 text-right">
                                                    <button
                                                        onClick={() => terapkan({ kunci: u.kunci })}
                                                        className="text-kobalt text-xs hover:underline dark:text-[#8fb2ff]"
                                                    >
                                                        Bandingkan
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>

                <section className="kaca-padat rounded-2xl">
                    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--kaca-tepi)] p-3">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                terapkan({ cari });
                            }}
                            className="relative"
                        >
                            <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                            <Input
                                value={cari}
                                onChange={(e) => setCari(e.target.value)}
                                placeholder="Cari pertanyaan atau jawaban"
                                className="w-72 pl-8"
                            />
                        </form>
                        <select
                            aria-label="Saring status"
                            className="border-input h-9 rounded-md border bg-transparent px-2 text-sm"
                            value={filter.status ?? ''}
                            onChange={(e) => terapkan({ status: (e.target.value || undefined) as StatusLog | undefined })}
                        >
                            <option value="">Semua status</option>
                            {(Object.keys(STATUS) as StatusLog[]).map((s) => (
                                <option key={s} value={s}>
                                    {STATUS[s].label}
                                </option>
                            ))}
                        </select>
                        {filter.kunci && (
                            <button
                                onClick={() => terapkan({ kunci: undefined })}
                                className="bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                            >
                                Hanya ulangan satu pertanyaan <X className="size-3" />
                            </button>
                        )}
                        <span className="text-muted-foreground ml-auto text-xs">
                            {log.total ? `${log.from}–${log.to} dari ${log.total}` : 'Tidak ada log'}
                        </span>
                    </div>

                    {log.data.length === 0 ? (
                        <p className="text-muted-foreground p-6 text-center text-sm">
                            {statistik.total ? 'Tidak ada log yang cocok dengan saringan.' : 'Belum ada pertanyaan ke asisten AI.'}
                        </p>
                    ) : (
                        <ul className="divide-y divide-[var(--kaca-tepi)]">
                            {log.data.map((l) => (
                                <BarisLog key={l.id} l={l} terbuka={terbuka === l.id} onToggle={() => setTerbuka(terbuka === l.id ? null : l.id)} />
                            ))}
                        </ul>
                    )}

                    {log.links.length > 3 && (
                        <nav className="flex flex-wrap justify-center gap-1 border-t border-[var(--kaca-tepi)] p-3" aria-label="Halaman log">
                            {log.links.map((p, i) =>
                                p.url ? (
                                    <Link
                                        key={i}
                                        href={p.url}
                                        preserveScroll
                                        className={cn(
                                            'min-w-8 rounded-md px-2.5 py-1 text-center text-sm',
                                            p.active ? 'bg-primary text-white' : 'hover:bg-primary/10',
                                        )}
                                    >
                                        {labelHalaman(p.label)}
                                    </Link>
                                ) : (
                                    <span key={i} className="text-muted-foreground min-w-8 px-2.5 py-1 text-center text-sm">
                                        {labelHalaman(p.label)}
                                    </span>
                                ),
                            )}
                        </nav>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}

function Kartu({ judul, isi, ket }: { judul: string; isi: string; ket: string }) {
    return (
        <div className="kaca rounded-2xl p-4">
            <div className="text-muted-foreground text-xs">{judul}</div>
            <div className="font-display mt-1 text-2xl font-semibold tabular-nums">{isi}</div>
            <div className="text-muted-foreground text-xs">{ket}</div>
        </div>
    );
}

function BarisLog({ l, terbuka, onToggle }: { l: Log; terbuka: boolean; onToggle: () => void }) {
    const langkah = l.langkah ?? [];
    return (
        <li>
            <button onClick={onToggle} aria-expanded={terbuka} className="hover:bg-primary/5 flex w-full items-start gap-3 px-4 py-3 text-left">
                <ChevronDown className={cn('text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform', terbuka && 'rotate-180')} />
                <div className="min-w-0 flex-1">
                    <div className={cn('text-sm font-medium', !terbuka && 'truncate')}>{l.pertanyaan}</div>
                    <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span>{waktu(l.created_at)}</span>
                        <span>
                            {l.user?.name ?? 'Pengguna dihapus'} · {l.peran}
                        </span>
                        <span>{langkah.length ? langkah.map((s) => s.tool).join(' › ') : 'tanpa tool'}</span>
                    </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', STATUS[l.status].kelas)}>{STATUS[l.status].label}</span>
                    <span className="text-muted-foreground text-xs tabular-nums">
                        {detik(l.durasi_ms)} · {angka(l.token_masuk + l.token_keluar, 0)} token
                    </span>
                </div>
            </button>

            {terbuka && (
                <div className="space-y-3 px-11 pb-4 text-sm">
                    {l.pesan_galat && (
                        <p className="rounded-lg bg-red-100 px-3 py-2 text-red-800 dark:bg-red-950 dark:text-red-300">{l.pesan_galat}</p>
                    )}
                    {l.jawaban && (
                        <div>
                            <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">Jawaban</h3>
                            <p className="whitespace-pre-wrap">{l.jawaban}</p>
                        </div>
                    )}
                    {langkah.length > 0 && (
                        <div>
                            <h3 className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">Tool yang dipanggil</h3>
                            <ol className="space-y-2">
                                {langkah.map((s, i) => (
                                    <li key={i} className="rounded-lg border border-[var(--kaca-tepi)] p-2">
                                        <div className="flex items-center gap-2 text-xs">
                                            <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 font-mono">{i + 1}</span>
                                            <code className="font-semibold">{s.tool}</code>
                                            <code className="text-muted-foreground truncate">{JSON.stringify(s.input)}</code>
                                            {s.galat && <span className="text-xs text-red-600">galat</span>}
                                        </div>
                                        <pre className="mt-1.5 max-h-48 overflow-auto rounded bg-black/[0.04] p-2 text-[11px] leading-snug whitespace-pre-wrap dark:bg-white/[0.05]">
                                            {formatHasil(s.hasil)}
                                        </pre>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    )}
                    <p className="text-muted-foreground text-xs">
                        Model {l.model ?? '-'} · {l.putaran} putaran · {angka(l.token_masuk, 0)} token masuk ({angka(l.token_cache, 0)} dari cache) ·{' '}
                        {angka(l.token_keluar, 0)} token keluar
                        {l.panjang_riwayat ? ` · lanjutan dari ${l.panjang_riwayat} pesan sebelumnya` : ''}
                    </p>
                </div>
            )}
        </li>
    );
}

/** Label paginasi Laravel berbahasa Inggris dan berisi entitas HTML; ganti dengan teks biasa. */
function labelHalaman(label: string) {
    if (label.includes('Previous')) return '‹ Sebelumnya';
    if (label.includes('Next')) return 'Berikutnya ›';
    return label;
}

/** Rapikan hasil tool (JSON) agar mudah dibaca; teks biasa dibiarkan. */
function formatHasil(hasil: string) {
    try {
        return JSON.stringify(JSON.parse(hasil), null, 2);
    } catch {
        return hasil;
    }
}
