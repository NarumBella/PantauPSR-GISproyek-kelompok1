import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { Database, Loader2, SendHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Langkah {
    tool: string;
    input: Record<string, unknown>;
}

interface Pesan {
    role: 'user' | 'assistant';
    teks: string;
    langkah?: Langkah[];
    galat?: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Asisten AI', href: '/asisten' }];

const NAMA_TOOL: Record<string, string> = {
    ringkasan_pemantauan: 'Ringkasan pemantauan',
    cari_kebun: 'Cari kebun',
    detail_kebun: 'Detail kebun',
    kebun_dalam_radius: 'Kebun dalam radius (ST_DWithin)',
    antrean_laporan: 'Antrean laporan',
};

const CONTOH = [
    'Ringkas kondisi semua kebun yang dipantau.',
    'Kebun mana saja yang terdeteksi ditumbang, dan kapan?',
    'Jelaskan kondisi kebun S21 berdasarkan citra.',
    'Kebun apa saja dalam radius 5 km dari S07?',
];

function tokenXsrf() {
    const c = document.cookie.split('; ').find((x) => x.startsWith('XSRF-TOKEN='));
    return c ? decodeURIComponent(c.slice(11)) : '';
}

/** Teks sebaris: **tebal** dan `kode`. */
function Sebaris({ teks }: { teks: string }) {
    return (
        <>
            {teks.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((b, j) =>
                b.startsWith('**') ? (
                    <b key={j}>{b.slice(2, -2)}</b>
                ) : b.startsWith('`') ? (
                    <code key={j} className="rounded bg-black/[0.06] px-1 text-[0.85em] dark:bg-white/10">
                        {b.slice(1, -1)}
                    </code>
                ) : (
                    b
                ),
            )}
        </>
    );
}

/** Sisipkan baris kosong di antara teks biasa dan tabel, supaya tabel yang menempel pada kalimat tetap dikenali. */
function pisahkanTabel(teks: string) {
    const hasil: string[] = [];
    let sebelumnyaTabel = false;
    for (const baris of teks.split('\n')) {
        const tabel = baris.trim().startsWith('|');
        if (hasil.length && baris.trim() !== '' && tabel !== sebelumnyaTabel) hasil.push('');
        hasil.push(baris);
        if (baris.trim() !== '') sebelumnyaTabel = tabel;
    }
    return hasil.join('\n');
}

const selTabel = (baris: string) =>
    baris
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((s) => s.trim());

/**
 * Format ringan untuk jawaban model: paragraf, **tebal**, `kode`, daftar berawalan "-", "*" atau angka,
 * dan tabel markdown (baris berawalan "|"). Model yang berbeda memakai gaya markdown yang berbeda.
 */
function Teks({ teks }: { teks: string }) {
    return (
        <div className="space-y-2 text-sm leading-relaxed">
            {pisahkanTabel(teks)
                .split(/\n{2,}/)
                .map((paragraf, i) => {
                    const baris = paragraf.split('\n').filter((b) => b.trim() !== '');
                    if (baris.length >= 2 && baris.every((b) => b.trim().startsWith('|'))) {
                        const [kepala, ...isi] = baris;
                        const data = isi.filter((b) => !/^\s*\|?\s*:?-{2,}/.test(b));
                        return (
                            <div key={i} className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-[var(--kaca-tepi)] text-left">
                                            {selTabel(kepala).map((s, j) => (
                                                <th key={j} className="px-2 py-1 font-semibold">
                                                    <Sebaris teks={s} />
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.map((b, r) => (
                                            <tr key={r} className="border-b border-[var(--kaca-tepi)] last:border-0">
                                                {selTabel(b).map((s, j) => (
                                                    <td key={j} className="px-2 py-1">
                                                        <Sebaris teks={s} />
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        );
                    }
                    return (
                        <p key={i} className="whitespace-pre-wrap">
                            {baris.map((b, j) => {
                                const butir = b.match(/^(\s*)[*-]\s+(.*)$/);
                                return (
                                    <span key={j}>
                                        {j > 0 && '\n'}
                                        {butir ? (
                                            <>
                                                {butir[1]}• <Sebaris teks={butir[2]} />
                                            </>
                                        ) : (
                                            <Sebaris teks={b} />
                                        )}
                                    </span>
                                );
                            })}
                        </p>
                    );
                })}
        </div>
    );
}

export default function Asisten({ model, penyedia }: { model: string; penyedia: string }) {
    const { auth } = usePage<SharedData>().props;
    const [pesan, setPesan] = useState<Pesan[]>([]);
    const [masukan, setMasukan] = useState('');
    const [menunggu, setMenunggu] = useState(false);
    const bawah = useRef<HTMLDivElement>(null);

    // badan blok: scrollIntoView di Chrome baru mengembalikan Promise, yang tidak boleh dikembalikan dari efek
    useEffect(() => {
        bawah.current?.scrollIntoView({ behavior: 'smooth' });
    }, [pesan, menunggu]);

    const kirim = async (teks: string) => {
        const pertanyaan = teks.trim();
        if (!pertanyaan || menunggu) return;
        const riwayat = pesan.filter((p) => !p.galat).map(({ role, teks }) => ({ role, teks }));
        setPesan((p) => [...p, { role: 'user', teks: pertanyaan }]);
        setMasukan('');
        setMenunggu(true);
        try {
            const r = await fetch(route('asisten.tanya'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': tokenXsrf() },
                body: JSON.stringify({ pertanyaan, riwayat: riwayat.slice(-20) }),
            });
            const data = await r.json();
            setPesan((p) => [
                ...p,
                r.ok
                    ? { role: 'assistant', teks: data.jawaban, langkah: data.langkah }
                    : { role: 'assistant', teks: data.galat ?? data.message ?? 'Terjadi galat.', galat: true },
            ]);
        } catch {
            setPesan((p) => [...p, { role: 'assistant', teks: 'Tidak dapat menghubungi server.', galat: true }]);
        } finally {
            setMenunggu(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Asisten AI" />
            <div className="mx-auto flex h-[calc(100svh-4rem)] w-full max-w-3xl flex-col gap-3 p-4">
                <div>
                    <h1 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-tight">
                        <Sparkles className="text-kobalt size-6" /> Asisten AI
                    </h1>
                    <p className="text-muted-foreground text-sm">
                        Tanyakan kondisi kebun dalam bahasa sehari-hari. Asisten menjawab hanya dari hasil hitungan pasti di basis data PostGIS
                        {auth.user.peran === 'koperasi' ? ' untuk kebun anggota koperasi Anda' : ''}; langkah yang dipakai ditampilkan di bawah setiap
                        jawaban. Pertanyaan dan jawaban dicatat untuk audit.
                    </p>
                </div>

                <div className="kaca-padat flex-1 space-y-4 overflow-y-auto rounded-2xl p-4">
                    {!pesan.length && (
                        <div className="grid gap-2 sm:grid-cols-2">
                            {CONTOH.map((c) => (
                                <button
                                    key={c}
                                    onClick={() => kirim(c)}
                                    className="rounded-xl border p-3 text-left text-sm hover:bg-[rgb(37_99_235/0.07)]"
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    )}
                    {pesan.map((p, i) => (
                        <div key={i} className={cn('flex', p.role === 'user' ? 'justify-end' : 'justify-start')}>
                            <div
                                className={cn(
                                    'max-w-[85%] rounded-2xl px-4 py-2.5',
                                    p.role === 'user' ? 'bg-kobalt text-white' : 'border bg-[rgb(255_255_255/0.6)] dark:bg-[rgb(255_255_255/0.05)]',
                                    p.galat && 'border-red-300 text-red-700 dark:text-red-300',
                                )}
                            >
                                <Teks teks={p.teks} />
                                {!!p.langkah?.length && (
                                    <div className="text-muted-foreground mt-2 flex flex-wrap gap-1.5 border-t pt-2 text-xs">
                                        {p.langkah.map((l, j) => (
                                            <span
                                                key={j}
                                                className="flex items-center gap-1 rounded-full border px-2 py-0.5"
                                                title={JSON.stringify(l.input)}
                                            >
                                                <Database className="size-3" />
                                                {NAMA_TOOL[l.tool] ?? l.tool}
                                                {typeof l.input.kode === 'string' && ` ${l.input.kode}`}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {menunggu && (
                        <div className="text-muted-foreground flex items-center gap-2 text-sm">
                            <Loader2 className="size-4 animate-spin" /> Asisten sedang memeriksa data...
                        </div>
                    )}
                    <div ref={bawah} />
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        kirim(masukan);
                    }}
                    className="flex gap-2"
                >
                    <input
                        value={masukan}
                        onChange={(e) => setMasukan(e.target.value)}
                        placeholder="Contoh: kebun mana yang perlu dikunjungi minggu ini?"
                        className="border-input bg-background h-11 flex-1 rounded-xl border px-3 text-sm"
                        maxLength={2000}
                    />
                    <Button type="submit" className="h-11" disabled={menunggu || !masukan.trim()}>
                        <SendHorizontal className="size-4" /> Kirim
                    </Button>
                </form>
                <p className="text-muted-foreground text-center text-xs">
                    Model {model} ({penyedia}). Jawaban AI dapat keliru; keputusan verifikasi tetap di tangan petugas.
                </p>
            </div>
        </AppLayout>
    );
}
