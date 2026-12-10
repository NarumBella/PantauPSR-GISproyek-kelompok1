import { SVGAttributes } from 'react';

const POLA = ['X.X.X', '.XXX.', 'X.X.X', '..X..', '..X..'];

/**
 * Tanda Pantau PSR: pohon sawit dari piksel citra satelit. Daun hijau bergradasi seperti nilai NDVI,
 * batang memakai currentColor (putih di atas kotak navy, hitam/putih di latar biasa).
 * Versi piksel rapat (tanpa celah) supaya tetap tajam di ukuran ikon 16–36 px.
 */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg" shapeRendering="crispEdges" {...props}>
            {POLA.flatMap((baris, r) =>
                [...baris].map((ch, c) => {
                    if (ch !== 'X') return null;
                    const batang = r >= 3 || (r === 2 && c === 2);
                    const isi = batang ? 'currentColor' : (r + c) % 2 === 0 ? 'var(--logo-daun-1, #3bbf86)' : 'var(--logo-daun-2, #1a9a72)';
                    return <rect key={`${r}-${c}`} x={c * 2} y={r * 2} width="2" height="2" fill={isi} />;
                }),
            )}
        </svg>
    );
}
