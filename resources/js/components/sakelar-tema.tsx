import { useSidebar } from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

const sistemGelap = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

// Sakelar mode terang/gelap di bawah sidebar. Pil penanda bergeser seperti penanda menu aktif;
// saat sidebar diciutkan cukup satu tombol ikon matahari/bulan.
export function SakelarTema() {
    const { appearance, updateAppearance } = useAppearance();
    const { state, isMobile } = useSidebar();
    const [gelap, setGelap] = useState(() => document.documentElement.classList.contains('dark'));
    const ciut = state === 'collapsed' && !isMobile;

    useEffect(() => setGelap(appearance === 'dark' || (appearance === 'system' && sistemGelap())), [appearance]);

    const pilih = (modeGelap: boolean) => {
        if (modeGelap === gelap) return;
        const ganti = () => updateAppearance(modeGelap ? 'dark' : 'light');
        // peralihan warna halus bila peramban mendukung View Transitions
        const dok = document as Document & { startViewTransition?: (cb: () => void) => unknown };
        if (dok.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) dok.startViewTransition(ganti);
        else ganti();
    };

    if (ciut) {
        return (
            <button
                type="button"
                onClick={() => pilih(!gelap)}
                title={gelap ? 'Pindah ke mode terang' : 'Pindah ke mode gelap'}
                aria-label={gelap ? 'Pindah ke mode terang' : 'Pindah ke mode gelap'}
                className="text-sidebar-foreground hover:text-primary hover:bg-sidebar-accent mx-auto flex size-8 items-center justify-center rounded-lg transition-colors"
            >
                {gelap ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
        );
    }

    return (
        <div
            role="radiogroup"
            aria-label="Tema tampilan"
            className="border-sidebar-border relative grid h-9 grid-cols-2 rounded-lg border bg-black/[0.04] p-1 dark:bg-white/[0.05]"
        >
            <span
                aria-hidden
                className={`bg-sidebar-accent ring-primary/30 absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md shadow-sm ring-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:shadow-[0_0_14px_-4px_var(--primary)] ${gelap ? 'translate-x-full' : ''}`}
            />
            {[
                { modeGelap: false, label: 'Terang', Ikon: Sun },
                { modeGelap: true, label: 'Gelap', Ikon: Moon },
            ].map(({ modeGelap, label, Ikon }) => {
                const aktif = modeGelap === gelap;
                return (
                    <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={aktif}
                        onClick={() => pilih(modeGelap)}
                        className={`relative z-10 flex items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors ${aktif ? 'text-sidebar-accent-foreground' : 'text-sidebar-foreground/60 hover:text-sidebar-foreground'}`}
                    >
                        <Ikon className={`size-3.5 transition-transform duration-300 ${aktif ? 'text-primary rotate-0' : '-rotate-45'}`} />
                        {label}
                    </button>
                );
            })}
        </div>
    );
}
