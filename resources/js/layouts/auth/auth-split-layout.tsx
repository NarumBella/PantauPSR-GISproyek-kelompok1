import AdeganOrbit from '@/components/adegan-orbit';
import AppLogoIcon from '@/components/app-logo-icon';
import { PesanKilat } from '@/components/pesan-kilat';
import { Link } from '@inertiajs/react';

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

export default function AuthSplitLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <PesanKilat />
            {/* panel kaca yang mengikuti tema, sama seperti kotak formulir di kanan */}
            <aside className="kaca text-malam m-3 hidden flex-col justify-between gap-8 rounded-[28px] p-10 lg:flex dark:text-white">
                <Link href={route('home')} className="flex items-center gap-2.5">
                    <Merek />
                </Link>
                <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-3xl shadow-[0_24px_50px_-16px_rgba(11,31,58,0.45)] ring-1 ring-white/40 dark:ring-white/10">
                    <AdeganOrbit ringkas />
                </div>
                <p className="text-abu max-w-md text-sm leading-relaxed dark:text-[#b8c6e0]">
                    Kebun sawit rakyat di Kabupaten Kampar dipantau dari deret waktu citra Sentinel-1 dan Sentinel-2.
                </p>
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
