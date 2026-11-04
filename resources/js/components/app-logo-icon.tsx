import { SVGAttributes } from 'react';

/** Tanda Pantau PSR: daun sawit dengan busur orbit dan titik satelit. */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
            <path d="M6 26C6 14.5 13.5 7 25 7C25 18.5 17.5 26 6 26Z" fill="currentColor" />
            <path d="M6 26L19.5 12.5" stroke="var(--logo-urat, #ffffff)" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M2.5 21.5C5 13 14 5.5 26.5 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="0.1 3" />
            <circle cx="27.5" cy="4.5" r="2.6" fill="var(--logo-titik, #e5484d)" />
        </svg>
    );
}
