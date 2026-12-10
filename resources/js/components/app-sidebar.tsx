import { CariKebunSidebar } from '@/components/cari-kebun-sidebar';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { SakelarTema } from '@/components/sakelar-tema';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarRail,
    useSidebar,
} from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Camera, ChevronLeft, ClipboardList, FilePlus2, LayoutGrid, Map, ScrollText, Sparkles, Sprout, Target, Users } from 'lucide-react';
import AppLogo from './app-logo';

export function AppSidebar() {
    const { auth, menungguPersetujuan } = usePage<SharedData>().props;
    const peran = auth.user.peran;

    const items: NavItem[] = [
        { title: 'Dashboard', url: '/dashboard', icon: LayoutGrid },
        { title: 'Peta Kebun', url: '/peta', icon: Map },
        { title: 'Data Kebun', url: '/kebun', icon: Sprout },
        { title: 'Laporan Kemajuan', url: '/laporan', icon: ClipboardList },
    ];
    if (peran === 'koperasi') items.push({ title: 'Ajukan Laporan', url: '/laporan/buat', icon: FilePlus2 });
    if (peran !== 'koperasi') items.push({ title: 'Data Survei', url: '/survei', icon: Camera });
    if (peran !== 'koperasi') items.push({ title: 'Evaluasi Target', url: '/evaluasi', icon: Target });
    items.push({ title: 'Asisten AI', url: '/asisten', icon: Sparkles });
    if (peran === 'admin') {
        items.push({ title: 'Log Asisten', url: '/asisten/log', icon: ScrollText });
        items.push({ title: 'Pengguna', url: '/pengguna', icon: Users, badge: menungguPersetujuan });
    }

    // melayang seperti panel kaca; bisa diciutkan jadi deretan ikon (tombol di kepala halaman, klik tepi sidebar, atau Ctrl+B)
    return (
        <Sidebar collapsible="icon" variant="floating">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <TombolCiut />
            </SidebarHeader>

            <SidebarContent>
                <CariKebunSidebar />
                <NavMain items={items} />
            </SidebarContent>

            <SidebarFooter>
                <SakelarTema />
                <NavUser />
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    );
}

// tombol bulat yang menempel di tepi kanan panel untuk menciutkan atau membuka sidebar
function TombolCiut() {
    const { state, toggleSidebar } = useSidebar();
    return (
        <button
            type="button"
            onClick={toggleSidebar}
            aria-label={state === 'expanded' ? 'Ciutkan sidebar' : 'Buka sidebar'}
            title={state === 'expanded' ? 'Ciutkan sidebar' : 'Buka sidebar'}
            className="bg-sidebar text-sidebar-foreground hover:text-primary hover:border-primary/60 border-sidebar-border absolute top-7 -right-1 z-30 hidden size-6 items-center justify-center rounded-full border shadow-md backdrop-blur-xl transition-[color,border-color,box-shadow] hover:shadow-[0_0_12px_-2px_var(--primary)] md:flex"
        >
            <ChevronLeft className="size-3.5 transition-transform duration-300 group-data-[collapsible=icon]:rotate-180" />
        </button>
    );
}
