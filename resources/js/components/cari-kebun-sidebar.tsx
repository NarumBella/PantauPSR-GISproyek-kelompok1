import { SidebarGroup, useSidebar } from '@/components/ui/sidebar';
import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useRef, useState } from 'react';

// Kotak cari kebun di sidebar. Saat sidebar diciutkan berubah jadi tombol ikon;
// mengekliknya membuka sidebar lalu langsung menaruh kursor di kotak cari.
export function CariKebunSidebar() {
    const { state, setOpen, isMobile } = useSidebar();
    const [cari, setCari] = useState('');
    const kotak = useRef<HTMLInputElement>(null);
    const ciut = state === 'collapsed' && !isMobile;

    return (
        <SidebarGroup className="px-2 py-1">
            {ciut ? (
                <button
                    type="button"
                    title="Cari kebun"
                    onClick={() => {
                        setOpen(true);
                        setTimeout(() => kotak.current?.focus(), 320);
                    }}
                    className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground border-sidebar-border mx-auto flex size-8 items-center justify-center rounded-lg border transition-colors"
                >
                    <Search className="size-4" />
                </button>
            ) : (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get('/kebun', cari.trim() ? { cari: cari.trim() } : {});
                    }}
                    className="focus-within:border-primary/60 border-sidebar-border flex h-9 items-center gap-2 rounded-lg border bg-black/[0.04] px-2.5 transition-[border-color,box-shadow] focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_18%,transparent)] dark:bg-white/[0.05]"
                >
                    <Search className="text-sidebar-foreground/60 size-4 shrink-0" />
                    <input
                        ref={kotak}
                        value={cari}
                        onChange={(e) => setCari(e.target.value)}
                        placeholder="Cari kebun, mis. S07"
                        aria-label="Cari kebun"
                        className="placeholder:text-sidebar-foreground/50 w-full min-w-0 bg-transparent text-sm outline-none"
                    />
                </form>
            )}
        </SidebarGroup>
    );
}
