import { angka, bulanTahun } from '@/lib/status';
import type { DeretWaktu } from '@/types';
import { useState } from 'react';

/**
 * Deret waktu kebun sebagai dua panel kecil bertumpuk yang berbagi sumbu waktu:
 * NDVI Sentinel-2 di atas dan VH Sentinel-1 di bawah (satu sumbu nilai per panel, bukan dua sumbu Y).
 * Bulan berawan tampak sebagai putusnya garis NDVI dan tanda abu-abu di dasar panel.
 * Garis vertikal putus-putus menandai bulan penumbangan; menyorot grafik menampilkan nilai kedua panel.
 */
const L = 380; // lebar viewBox; SVG diregangkan selebar panel
const KIRI = 34;
const KANAN = 8;
const ATAS = 18;
const T_NDVI = 96;
const JARAK = 30;
const T_VH = 70;
const BAWAH = 22;
const TINGGI = ATAS + T_NDVI + JARAK + T_VH + BAWAH;
const Y_VH = ATAS + T_NDVI + JARAK;
const VH_MIN = -20;
const VH_MAKS = -8;

export default function GrafikDeret({ deret, bulanTumbang }: { deret: DeretWaktu[]; bulanTumbang: string | null }) {
    const [sorot, setSorot] = useState<number | null>(null);
    const n = deret.length;
    const x = (i: number) => KIRI + (i * (L - KIRI - KANAN)) / Math.max(1, n - 1);
    const yNdvi = (v: number) => ATAS + T_NDVI * (1 - v);
    const yVh = (v: number) => Y_VH + T_VH * (1 - (v - VH_MIN) / (VH_MAKS - VH_MIN));
    const iTumbang = bulanTumbang ? deret.findIndex((d) => d.bulan.slice(0, 7) === bulanTumbang.slice(0, 7)) : -1;

    // garis NDVI diputus pada bulan berawan
    const ruasNdvi: string[] = [];
    let kini = '';
    deret.forEach((d, i) => {
        if (d.ndvi === null) {
            if (kini) ruasNdvi.push(kini);
            kini = '';
        } else kini += `${kini ? 'L' : 'M'}${x(i).toFixed(1)} ${yNdvi(d.ndvi).toFixed(1)}`;
    });
    if (kini) ruasNdvi.push(kini);
    const garisVh = deret
        .map((d, i) => [d.vh_db, i] as const)
        .filter(([v]) => v !== null)
        .map(([v, i], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${yVh(v as number).toFixed(1)}`)
        .join('');
    const tahun = deret.map((d, i) => [d.bulan, i] as const).filter(([b]) => b.slice(5, 7) === '01');
    const berawan = deret.filter((d) => d.ndvi === null).length;

    const gerak = (e: React.MouseEvent<SVGRectElement>) => {
        const kotak = e.currentTarget.getBoundingClientRect();
        const rasio = (e.clientX - kotak.left) / kotak.width;
        setSorot(Math.max(0, Math.min(n - 1, Math.round(rasio * (n - 1)))));
    };
    const d = sorot !== null ? deret[sorot] : null;

    return (
        <div className="relative">
            <div className="text-muted-foreground mb-1 flex min-h-5 items-center justify-between gap-2 text-xs">
                {d ? (
                    <span className="text-foreground">
                        <b>{bulanTahun(d.bulan)}</b> · NDVI {d.ndvi === null ? 'berawan' : angka(d.ndvi, 3)} · VH {d.vh_db === null ? '-' : `${angka(d.vh_db, 1)} dB`}
                    </span>
                ) : (
                    <span>Sorot grafik untuk melihat nilai bulanan</span>
                )}
                <span className="shrink-0">{berawan} bulan berawan</span>
            </div>
            <svg viewBox={`0 0 ${L} ${TINGGI}`} className="block h-auto w-full overflow-visible" role="img" aria-label="Deret waktu NDVI dan VH bulanan">
                {/* judul panel */}
                <text x={KIRI} y={ATAS - 6} className="fill-foreground text-[10px] font-semibold">
                    NDVI · Sentinel-2
                </text>
                <text x={KIRI} y={Y_VH - 6} className="fill-foreground text-[10px] font-semibold">
                    VH (dB) · Sentinel-1
                </text>

                {/* kisi dan label nilai: dibuat samar agar data tetap menonjol */}
                {[0, 0.5, 1].map((v) => (
                    <g key={v}>
                        <line x1={KIRI} x2={L - KANAN} y1={yNdvi(v)} y2={yNdvi(v)} className="stroke-border" strokeDasharray={v === 0 ? undefined : '2 3'} />
                        <text x={KIRI - 6} y={yNdvi(v) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">
                            {angka(v, 1)}
                        </text>
                    </g>
                ))}
                {[-20, -14, -8].map((v) => (
                    <g key={v}>
                        <line x1={KIRI} x2={L - KANAN} y1={yVh(v)} y2={yVh(v)} className="stroke-border" strokeDasharray={v === VH_MIN ? undefined : '2 3'} />
                        <text x={KIRI - 6} y={yVh(v) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">
                            {v}
                        </text>
                    </g>
                ))}

                {/* bulan berawan: tanda kecil di dasar panel NDVI */}
                {deret.map((b, i) =>
                    b.ndvi === null ? <rect key={i} x={x(i) - 1.5} y={yNdvi(0) - 5} width={3} height={5} rx={1} className="fill-muted-foreground" opacity={0.45} /> : null,
                )}

                {/* penumbangan */}
                {iTumbang >= 0 && (
                    <g>
                        <line x1={x(iTumbang)} x2={x(iTumbang)} y1={ATAS} y2={Y_VH + T_VH} className="stroke-foreground" strokeOpacity={0.55} strokeDasharray="3 3" />
                        <text
                            x={x(iTumbang) + (iTumbang > n * 0.7 ? -4 : 4)}
                            y={ATAS + 9}
                            textAnchor={iTumbang > n * 0.7 ? 'end' : 'start'}
                            className="fill-foreground text-[9px] font-medium"
                        >
                            Tumbang {bulanTahun(deret[iTumbang].bulan)}
                        </text>
                    </g>
                )}

                {/* data */}
                {ruasNdvi.map((r, i) => (
                    <path key={i} d={r} fill="none" stroke="var(--data-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                ))}
                <path d={garisVh} fill="none" stroke="var(--data-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

                {/* sumbu waktu: label setiap Januari */}
                {tahun.map(([b, i]) => (
                    <g key={b}>
                        <line x1={x(i)} x2={x(i)} y1={Y_VH + T_VH} y2={Y_VH + T_VH + 4} className="stroke-border" />
                        <text x={x(i)} y={TINGGI - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
                            {b.slice(0, 4)}
                        </text>
                    </g>
                ))}

                {/* garis bantu dan titik saat disorot */}
                {d && sorot !== null && (
                    <g pointerEvents="none">
                        <line x1={x(sorot)} x2={x(sorot)} y1={ATAS} y2={Y_VH + T_VH} className="stroke-foreground" strokeOpacity={0.25} />
                        {d.ndvi !== null && <circle cx={x(sorot)} cy={yNdvi(d.ndvi)} r={4} fill="var(--data-1)" stroke="white" strokeWidth={2} />}
                        {d.vh_db !== null && <circle cx={x(sorot)} cy={yVh(d.vh_db)} r={4} fill="var(--data-1)" stroke="white" strokeWidth={2} />}
                    </g>
                )}
                <rect x={KIRI} y={ATAS} width={L - KIRI - KANAN} height={Y_VH + T_VH - ATAS} fill="transparent" onMouseMove={gerak} onMouseLeave={() => setSorot(null)} />
            </svg>
        </div>
    );
}
