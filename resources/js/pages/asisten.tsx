import { CONTOH, GelembungPesan, useObrolan } from '@/components/asisten/obrolan';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem, SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';
import { Loader2, SendHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Asisten AI', href: '/asisten' }];

export default function Asisten({ model, penyedia }: { model: string; penyedia: string }) {
    const { auth } = usePage<SharedData>().props;
    const { pesan, menunggu, kirim: kirimKeServer } = useObrolan();
    const [masukan, setMasukan] = useState('');
    const bawah = useRef<HTMLDivElement>(null);

    // badan blok: scrollIntoView di Chrome baru mengembalikan Promise, yang tidak boleh dikembalikan dari efek
    useEffect(() => {
        bawah.current?.scrollIntoView({ behavior: 'smooth' });
    }, [pesan, menunggu]);

    const kirim = (teks: string) => {
        setMasukan('');
        void kirimKeServer(teks);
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
                        <GelembungPesan key={i} p={p} />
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
