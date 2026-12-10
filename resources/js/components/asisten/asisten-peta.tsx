import { GelembungPesan, useObrolan } from '@/components/asisten/obrolan';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { ExternalLink, Loader2, RotateCcw, SendHorizontal, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * Pintasan Asisten AI di atas peta: tombol melayang yang membuka panel obrolan tanpa pindah halaman.
 * Bila ada kebun yang sedang dipilih di peta, pertanyaan cepat menyesuaikan kebun itu.
 */
export function AsistenPeta({ kode, className }: { kode?: string | null; className?: string }) {
    const [buka, setBuka] = useState(false);
    const [masukan, setMasukan] = useState('');
    const { pesan, menunggu, kirim, kosongkan } = useObrolan();
    const bawah = useRef<HTMLDivElement>(null);
    const kotak = useRef<HTMLInputElement>(null);

    useEffect(() => {
        bawah.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [pesan, menunggu]);
    useEffect(() => {
        if (buka) kotak.current?.focus();
    }, [buka]);

    const cepat = kode
        ? [`Bagaimana kondisi kebun ${kode}?`, `Apakah klaim kebun ${kode} sesuai citra?`, `Kebun apa saja dalam radius 5 km dari ${kode}?`]
        : [
              'Kebun mana yang perlu dikunjungi minggu ini?',
              'Kebun mana saja yang klaimnya tidak sesuai?',
              'Ringkas kondisi semua kebun yang dipantau.',
          ];

    const tanya = (teks: string) => {
        setMasukan('');
        void kirim(teks);
    };

    return (
        <div className={cn('pointer-events-none absolute z-[1001] flex flex-col items-end gap-3', className)}>
            {buka && (
                <section
                    aria-label="Asisten AI"
                    className="kaca-padat pointer-events-auto flex max-h-[min(560px,calc(100svh-12rem))] w-[min(380px,calc(100vw-2rem))] animate-[muncul-kilat_220ms_ease-out] flex-col overflow-hidden rounded-2xl shadow-[0_24px_50px_-16px_rgba(11,31,58,0.45)]"
                >
                    <header className="flex items-center gap-2 border-b border-[var(--kaca-tepi)] px-4 py-3">
                        <Sparkles className="text-kobalt size-4 dark:text-[#8fb2ff]" />
                        <div className="flex-1">
                            <div className="text-sm font-semibold">Asisten AI</div>
                            <div className="text-muted-foreground text-[11px]">
                                {kode ? `Kebun dipilih: ${kode}` : 'Pilih kebun di peta untuk pertanyaan khusus'}
                            </div>
                        </div>
                        {!!pesan.length && (
                            <button onClick={kosongkan} title="Mulai obrolan baru" className="text-muted-foreground hover:text-foreground p-1">
                                <RotateCcw className="size-4" />
                            </button>
                        )}
                        <Link href="/asisten" title="Buka halaman Asisten AI" className="text-muted-foreground hover:text-foreground p-1">
                            <ExternalLink className="size-4" />
                        </Link>
                        <button onClick={() => setBuka(false)} aria-label="Tutup asisten" className="text-muted-foreground hover:text-foreground p-1">
                            <X className="size-4" />
                        </button>
                    </header>

                    <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
                        {!pesan.length && (
                            <p className="text-muted-foreground text-xs">
                                Jawaban dihitung dari basis data PostGIS; tool yang dipakai ditampilkan di bawah jawaban.
                            </p>
                        )}
                        {pesan.map((p, i) => (
                            <GelembungPesan key={i} p={p} ringkas />
                        ))}
                        {menunggu && (
                            <div className="text-muted-foreground flex items-center gap-2 text-xs">
                                <Loader2 className="size-3.5 animate-spin" /> Asisten sedang memeriksa data...
                            </div>
                        )}
                        <div ref={bawah} />
                    </div>

                    <div className="border-t border-[var(--kaca-tepi)] p-3">
                        <div className="mb-2 flex flex-wrap gap-1.5">
                            {cepat.map((c) => (
                                <button
                                    key={c}
                                    onClick={() => tanya(c)}
                                    disabled={menunggu}
                                    className="hover:border-primary/50 hover:bg-primary/10 rounded-full border border-[var(--kaca-tepi)] px-2.5 py-1 text-left text-[11px] disabled:opacity-50"
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                tanya(masukan);
                            }}
                            className="flex gap-2"
                        >
                            <input
                                ref={kotak}
                                value={masukan}
                                onChange={(e) => setMasukan(e.target.value)}
                                placeholder="Tanya tentang kebun di peta..."
                                aria-label="Pertanyaan untuk asisten"
                                maxLength={2000}
                                className="border-input bg-background h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm"
                            />
                            <button
                                type="submit"
                                disabled={menunggu || !masukan.trim()}
                                aria-label="Kirim pertanyaan"
                                className="bg-kobalt flex size-9 items-center justify-center rounded-lg text-white disabled:opacity-50"
                            >
                                <SendHorizontal className="size-4" />
                            </button>
                        </form>
                    </div>
                </section>
            )}

            <button
                onClick={() => setBuka((b) => !b)}
                aria-expanded={buka}
                className="bg-kobalt pointer-events-auto flex items-center gap-2 rounded-full py-2.5 pr-4 pl-3 text-sm font-medium text-white shadow-[0_12px_30px_-8px_rgba(37,99,235,0.7)] transition-transform hover:scale-[1.03]"
            >
                {buka ? <X className="size-4" /> : <Sparkles className="size-4" />}
                {buka ? 'Tutup' : kode ? `Tanya Asisten tentang ${kode}` : 'Tanya Asisten'}
            </button>
        </div>
    );
}
