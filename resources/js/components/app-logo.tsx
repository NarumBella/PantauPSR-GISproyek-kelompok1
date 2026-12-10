import AppLogoIcon from './app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-xl bg-[#0b1f3a] ring-1 ring-white/15">
                <AppLogoIcon className="size-5 text-white" />
            </div>
            <div className="ml-1 grid flex-1 text-left">
                <span className="font-display truncate text-[15px] leading-none font-semibold tracking-tight">Pantau PSR</span>
                <span className="text-muted-foreground truncate font-mono text-[10px] tracking-wider uppercase">Kab. Kampar · Riau</span>
            </div>
        </>
    );
}
