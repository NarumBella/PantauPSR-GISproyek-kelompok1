import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarRail,
} from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Camera, ClipboardList, FilePlus2, LayoutGrid, Map, Sparkles, Sprout, Users } from 'lucide-react';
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
    items.push({ title: 'Asisten AI', url: '/asisten', icon: Sparkles });
    if (peran === 'admin') items.push({ title: 'Pengguna', url: '/pengguna', icon: Users, badge: menungguPersetujuan });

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
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={items} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    );
}
