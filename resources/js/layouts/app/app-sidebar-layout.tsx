import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function AppSidebarLayout({ children, breadcrumbs = [] }: { children: React.ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    const { flash } = usePage<SharedData>().props;
    const [pesan, setPesan] = useState(flash?.pesan);

    useEffect(() => {
        setPesan(flash?.pesan);
        if (!flash?.pesan) return;
        const t = setTimeout(() => setPesan(null), 6000);
        return () => clearTimeout(t);
    }, [flash?.pesan]);

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {pesan && (
                    <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span className="flex-1">{pesan}</span>
                        <button onClick={() => setPesan(null)} aria-label="Tutup">
                            <X className="size-4" />
                        </button>
                    </div>
                )}
                {children}
            </AppContent>
        </AppShell>
    );
}
