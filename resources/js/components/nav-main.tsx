import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { useLayoutEffect, useRef, useState } from 'react';

type Posisi = { top: number; height: number };

// Tiap pindah halaman, layout dipasang ulang. Posisi penanda terakhir disimpan di luar komponen
// supaya penanda bisa bergeser dari menu lama ke menu baru, bukan langsung muncul di tempat.
let posisiTerakhir: Posisi | null = null;

function menuAktif(items: NavItem[], path: string) {
    // pilih url terpanjang yang cocok, supaya /laporan/buat menandai "Ajukan Laporan", bukan "Laporan Kemajuan"
    return items.filter((i) => path === i.url || path.startsWith(i.url + '/')).sort((a, b) => b.url.length - a.url.length)[0]?.url;
}

export function NavMain({ items = [] }: { items: NavItem[] }) {
    const path = usePage().url.split('?')[0];
    const [dipilih, setDipilih] = useState<string | undefined>(() => menuAktif(items, path));
    const [posisi, setPosisi] = useState<Posisi | null>(posisiTerakhir);
    const daftarRef = useRef<HTMLUListElement>(null);
    const itemRef = useRef(new Map<string, HTMLLIElement>());

    useLayoutEffect(() => setDipilih(menuAktif(items, path)), [items, path]);

    useLayoutEffect(() => {
        const ukur = () => {
            const li = dipilih ? itemRef.current.get(dipilih) : undefined;
            const baru = li ? { top: li.offsetTop, height: li.offsetHeight } : null;
            posisiTerakhir = baru;
            // satu frame jeda agar transisi CSS berjalan dari posisi lama
            requestAnimationFrame(() => setPosisi(baru));
        };
        ukur();
        // ukuran menu berubah saat sidebar diciutkan atau dibuka
        const pengamat = new ResizeObserver(ukur);
        if (daftarRef.current) pengamat.observe(daftarRef.current);
        return () => pengamat.disconnect();
    }, [dipilih]);

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>Menu</SidebarGroupLabel>
            <SidebarMenu ref={daftarRef} className="relative">
                {posisi && (
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 transition-[top,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ top: posisi.top, height: posisi.height }}
                    >
                        {/* sorot menu aktif yang menyala */}
                        <div className="from-primary/25 via-primary/10 group-data-[collapsible=icon]:to-primary/10 absolute inset-0 rounded-lg bg-gradient-to-r to-transparent shadow-[0_0_18px_-4px_var(--primary)]" />
                        {/* garis penanda di tepi kiri panel */}
                        <div className="bg-primary absolute top-1/2 -left-2 h-3/5 w-[3px] -translate-y-1/2 rounded-r-full shadow-[0_0_10px_1px_var(--primary)]" />
                    </div>
                )}
                {items.map((item) => (
                    <SidebarMenuItem
                        key={item.title}
                        ref={(el) => {
                            if (el) itemRef.current.set(item.url, el);
                            else itemRef.current.delete(item.url);
                        }}
                    >
                        <SidebarMenuButton
                            asChild
                            isActive={item.url === dipilih}
                            tooltip={{ children: item.title }}
                            className="group/menu relative data-[active=true]:bg-transparent data-[active=true]:hover:bg-transparent"
                        >
                            <Link href={item.url} prefetch onClick={() => setDipilih(item.url)}>
                                {item.icon && (
                                    <item.icon className="group-data-[active=true]/menu:text-primary transition-transform duration-200 group-hover/menu:scale-110" />
                                )}
                                <span className="transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                        {!!item.badge && (
                            <>
                                <SidebarMenuBadge className="bg-tidak rounded-full text-white shadow-[0_0_10px_-2px_var(--color-tidak)]">
                                    {item.badge}
                                </SidebarMenuBadge>
                                {/* saat diciutkan angka disembunyikan, diganti titik kecil di pojok ikon */}
                                <span className="bg-tidak pointer-events-none absolute top-1 right-1 hidden size-2 rounded-full shadow-[0_0_8px_var(--color-tidak)] group-data-[collapsible=icon]:block" />
                            </>
                        )}
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
