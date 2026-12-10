import AdeganOrbit from '@/components/adegan-orbit';
import AppLogoIcon from '@/components/app-logo-icon';
import { PesanKilat } from '@/components/pesan-kilat';
import { angka, bulanTahun } from '@/lib/status';
import type { SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Bot, Layers, Satellite } from 'lucide-react';

interface AuthLayoutProps {
    children: React.ReactNode;
    title?: string;
    description?: string;
}

function Merek() {
    return (
        <>
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#0b1f3a] ring-1 ring-white/15">
                <AppLogoIcon className="size-5 text-white" />
            </span>
            <span className="text-lg font-semibold tracking-tight">Pantau PSR</span>
        </>
    );
}

const KEUNGGULAN = [
    { Ikon: Satellite, judul: 'Citra satelit gratis', ket: 'Sentinel-1 radar dan Sentinel-2 optik' },
    { Ikon: Layers, judul: 'Analisis spasial', ket: 'Overlay, buffer sungai, kueri radius' },
    { Ikon: Bot, judul: 'Asisten AI', ket: 'Jawaban dari hitungan PostGIS' },
];

/** Garis NDVI kecil: stabil, turun saat ditumbang, lalu naik lagi. */
function GarisNdvi() {
    return (
        <svg viewBox="0 0 120 32" className="h-7 w-24" aria-hidden>
            <polyline
                points="2,8 22,7 40,9 52,8 60,27 70,25 84,17 100,11 118,9"
                fill="none"
                stroke="#1a9a72"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <line x1="60" x2="60" y1="2" y2="30" stroke="#e5484d" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
    );
}

/** Latar halaman masuk/daftar: pola titik koordinat dan cahaya lembut, mengikuti tema. */
function Latar() {
    return (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="absolute inset-0 [background-image:radial-gradient(rgba(11,31,58,0.13)_1px,transparent_1.4px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_70%_45%,black,transparent_75%)] dark:[background-image:radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1.4px)]" />
            <div className="absolute -top-32 right-[8%] size-[440px] rounded-full bg-[#3bbf86]/25 blur-[110px] dark:bg-[#3bbf86]/15" />
            <div className="absolute -bottom-40 left-[30%] size-[520px] rounded-full bg-[#2563eb]/20 blur-[120px] dark:bg-[#2563eb]/20" />
            {/* pola piksel sawit samar di pojok kanan bawah, gema dari logo */}
            <AppLogoIcon className="absolute right-10 bottom-10 size-40 rotate-6 text-[#0b1f3a] opacity-[0.05] dark:text-white dark:opacity-[0.05]" />
        </div>
    );
}

export default function AuthSplitLayout({ children, title, description }: AuthLayoutProps) {
    const { statistikPublik: stat } = usePage<SharedData>().props;

    return (
        <div className="relative isolate grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <Latar />
            <PesanKilat />
            {/* panel kaca yang mengikuti tema, sama seperti kotak formulir di kanan */}
            <aside className="kaca text-malam m-3 hidden max-h-[calc(100dvh-1.5rem)] flex-col gap-5 rounded-[28px] p-8 lg:sticky lg:top-3 lg:flex dark:text-white">
                <Link href={route('home')} className="flex items-center gap-2.5">
                    <Merek />
                </Link>

                <div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#1a9a72]/30 bg-[#1a9a72]/10 px-3 py-1 text-xs font-medium text-[#137a5a] dark:text-[#7fe0b4]">
                        <span className="size-1.5 animate-pulse rounded-full bg-[#1a9a72]" /> WebGIS pemantauan PSR · Kabupaten Kampar
                    </span>
                    <h2 className="font-display mt-4 max-w-md text-[2.3rem] leading-[1.05] font-semibold tracking-[-0.03em]">
                        Cek kemajuan peremajaan sawit <span className="text-[#1a9a72]">dari langit.</span>
                    </h2>
                    <p className="text-abu mt-3 max-w-md text-sm leading-relaxed dark:text-[#b8c6e0]">
                        Klaim tahap dari koperasi dibandingkan otomatis dengan deret waktu citra Sentinel-1 dan Sentinel-2, jadi petugas cukup turun
                        ke kebun yang meragukan.
                    </p>
                </div>

                <div className="relative mx-auto my-auto w-full max-w-[min(340px,36vh)]">
                    <div className="overflow-hidden rounded-3xl shadow-[0_24px_50px_-16px_rgba(11,31,58,0.45)] ring-1 ring-white/40 dark:ring-white/10">
                        <AdeganOrbit ringkas />
                    </div>
                    {stat && (
                        <>
                            <div className="kaca-padat absolute top-5 -left-6 rounded-2xl px-4 py-3 shadow-lg">
                                <div className="font-display text-2xl leading-none font-semibold">{stat.kebun}</div>
                                <div className="text-abu mt-1 text-[11px] dark:text-[#b8c6e0]">kebun dipantau · {angka(stat.luas_ha, 1)} ha</div>
                            </div>
                            {stat.contoh && (
                                <div className="kaca-padat absolute -right-6 bottom-6 rounded-2xl px-4 py-3 shadow-lg">
                                    <div className="flex items-center gap-2 text-xs font-semibold">
                                        <span className="size-2 rounded-full bg-[#3ccf7f]" /> {stat.contoh.kode} · Tumbuh kembali
                                    </div>
                                    <GarisNdvi />
                                    <div className="text-abu text-[11px] dark:text-[#b8c6e0]">
                                        Ditumbang {bulanTahun(stat.contoh.bulan_tumbang)}, {stat.contoh.kecamatan}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* di layar pendek (laptop kecil) baris keunggulan disembunyikan supaya panel tidak terpotong */}
                <ul className="grid grid-cols-3 gap-3 [@media(max-height:760px)]:hidden">
                    {KEUNGGULAN.map(({ Ikon, judul, ket }) => (
                        <li key={judul} className="rounded-2xl border border-[var(--kaca-tepi)] bg-white/40 p-3 dark:bg-white/[0.03]">
                            <Ikon className="size-4 text-[#2563eb] dark:text-[#8fb2ff]" />
                            <div className="mt-2 text-xs font-semibold">{judul}</div>
                            <div className="text-abu mt-0.5 text-[11px] leading-snug dark:text-[#b8c6e0]">{ket}</div>
                        </li>
                    ))}
                </ul>
            </aside>

            <main className="flex items-center justify-center px-4 py-10 sm:px-8">
                <div className="kaca w-full max-w-md rounded-3xl p-8 sm:p-10">
                    <Link href={route('home')} className="mb-8 flex items-center gap-2.5 lg:hidden">
                        <Merek />
                    </Link>
                    <h1 className="font-display text-4xl leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
                    <p className="text-muted-foreground mt-3 mb-8 text-sm">{description}</p>
                    {children}
                </div>
            </main>
        </div>
    );
}
