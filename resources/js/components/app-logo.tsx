import AppLogoIcon from './app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <div className="bg-kobalt flex aspect-square size-8 shrink-0 items-center justify-center rounded-xl">
                <AppLogoIcon className="size-6 text-white [--logo-urat:#2563eb] [--logo-titik:#ffd166]" />
            </div>
            <div className="ml-1 grid flex-1 text-left">
                <span className="font-display truncate text-[15px] leading-none font-semibold tracking-tight">Pantau PSR</span>
                <span className="text-muted-foreground truncate font-mono text-[10px] tracking-wider uppercase">Kab. Kampar · Riau</span>
            </div>
        </>
    );
}
