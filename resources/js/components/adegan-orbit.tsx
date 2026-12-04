import { BATAS_KAMPAR, GRATIKUL, HUTAN, KEBUN, LEBAR, TINGGI } from '@/data/peta-kampar';
import { cn } from '@/lib/utils';

/**
 * Ilustrasi: satelit Sentinel-2 melintas di atas Kabupaten Kampar (lintasan turun, miring ke barat daya).
 * Garis pindai bergerak bersama satelit; tiap kebun berdenyut tepat saat garis pindai melewatinya.
 * Semua geometri berasal dari data sistem (lihat data/peta-kampar.ts). Animasi hanya transform/opacity.
 */
const DURASI = 9; // detik per lintasan
const SUDUT = 14; // kemiringan lintasan terhadap utara (derajat)
const CX = LEBAR / 2;
const CY = TINGGI / 2;
const DARI = -90;
const KE = TINGGI + 90;
// palet Langit versi gelap: titik status citra dicerahkan agar terbaca di atas biru malam
const WARNA = { tua: '#f2bd3a', tumbang: '#ff6b70', tumbuh: '#3ccf7f', kurang: '#9fb0cc' } as const;
const LABEL = { tua: 'Belum ditumbang', tumbang: 'Sudah tumbang', tumbuh: 'Tumbuh kembali', kurang: 'Kurang data' } as const;
const ARANG = '#0b1f3a';
const KREM = '#eef4ff';
const LIMAU = '#7db4ff';

/** Posisi kebun di sepanjang lintasan (0 sampai 1), dipakai sebagai jeda animasi denyutnya. */
function posisiPindai(x: number, y: number) {
    const r = (SUDUT * Math.PI) / 180;
    const yLokal = CY - (x - CX) * Math.sin(r) + (y - CY) * Math.cos(r);
    return (yLokal - DARI) / (KE - DARI);
}

const derajat = (v: number, pos: string, neg: string) => {
    const a = Math.abs(v);
    const d = Math.floor(a + 1e-9);
    const m = Math.round((a - d) * 60);
    return `${d}°${String(m).padStart(2, '0')}' ${v < 0 ? neg : pos}`;
};

const jumlah = KEBUN.reduce<Record<string, number>>((a, k) => ((a[k.status] = (a[k.status] ?? 0) + 1), a), {});
const LEGENDA = (Object.keys(LABEL) as (keyof typeof LABEL)[]).filter((s) => jumlah[s]);

export default function AdeganOrbit({ className, ringkas = false }: { className?: string; ringkas?: boolean }) {
    return (
        <svg
            viewBox={`0 0 ${LEBAR} ${TINGGI}`}
            className={cn('adegan-orbit block h-auto w-full', className)}
            role="img"
            aria-label="Ilustrasi satelit Sentinel-2 memindai 30 kebun sawit rakyat hasil survei di Kabupaten Kampar"
        >
            <style>{`
                .adegan-orbit .pindai { animation: ao-pindai ${DURASI}s linear infinite; }
                .adegan-orbit .denyut { transform-box: fill-box; transform-origin: center; animation: ao-denyut ${DURASI}s ease-out infinite; opacity: 0; }
                .adegan-orbit .goyang { transform-box: fill-box; transform-origin: center; animation: ao-goyang 3.2s ease-in-out infinite; }
                @keyframes ao-pindai { from { transform: translateY(${DARI}px); } to { transform: translateY(${KE}px); } }
                @keyframes ao-denyut { 0% { transform: scale(1); opacity: .9; } 13% { transform: scale(3.6); opacity: 0; } 100% { opacity: 0; } }
                @keyframes ao-goyang { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
                @media (prefers-reduced-motion: reduce) {
                    .adegan-orbit .pindai { animation: none; transform: translateY(${Math.round(TINGGI * 0.42)}px); }
                    .adegan-orbit .denyut, .adegan-orbit .goyang { animation: none; }
                }
            `}</style>
            <defs>
                <clipPath id="ao-bingkai">
                    <rect width={LEBAR} height={TINGGI} />
                </clipPath>
                <pattern id="ao-arsir" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line y2="6" stroke="#7fbf8e" strokeWidth="1.2" opacity="0.5" />
                </pattern>
                <linearGradient id="ao-jejak" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0" stopColor={LIMAU} stopOpacity="0.16" />
                    <stop offset="1" stopColor={LIMAU} stopOpacity="0" />
                </linearGradient>
            </defs>

            <g clipPath="url(#ao-bingkai)">
                <rect width={LEBAR} height={TINGGI} fill={ARANG} />

                {/* gratikul tiap 15 menit busur */}
                <g stroke={KREM} strokeOpacity="0.07" strokeWidth="1">
                    {GRATIKUL.lng.map((g) => (
                        <line key={g.v} x1={g.x} x2={g.x} y2={TINGGI} />
                    ))}
                    {GRATIKUL.lat.map((g) => (
                        <line key={g.v} y1={g.y} y2={g.y} x2={LEBAR} />
                    ))}
                </g>

                <path d={BATAS_KAMPAR} fill="#13294b" stroke={KREM} strokeOpacity="0.6" strokeWidth="1.4" strokeLinejoin="round" />
                <path d={HUTAN} fill="url(#ao-arsir)" stroke="#7fbf8e" strokeWidth="1" strokeDasharray="3 2" />

                {KEBUN.map((k) => {
                    const jeda = posisiPindai(k.x, k.y) * DURASI - DURASI;
                    return (
                        <g key={k.kode}>
                            <circle className="denyut" cx={k.x} cy={k.y} r="5" fill="none" stroke={WARNA[k.status]} strokeWidth="1.6" style={{ animationDelay: `${jeda}s` }} />
                            <circle cx={k.x} cy={k.y} r="4.2" fill={WARNA[k.status]} stroke={ARANG} strokeWidth="1.4" />
                        </g>
                    );
                })}

                {/* lintasan dan garis pindai, diputar mengikuti arah orbit */}
                <g transform={`rotate(${SUDUT} ${CX} ${CY})`}>
                    <line x1={CX} x2={CX} y1={-200} y2={TINGGI + 200} stroke={LIMAU} strokeOpacity="0.35" strokeDasharray="2 6" />
                    <g className="pindai">
                        <rect x={-200} y={-70} width={LEBAR + 400} height={70} fill="url(#ao-jejak)" />
                        <line x1={-200} x2={LEBAR + 200} stroke={LIMAU} strokeWidth="1.5" strokeOpacity="0.9" />
                        <path d={`M${CX} -40 L${CX - 170} 0 M${CX} -40 L${CX + 170} 0`} stroke={LIMAU} strokeOpacity="0.3" strokeDasharray="3 3" />
                        <g transform={`translate(${CX} -40) scale(1.35)`}>
                            <g className="goyang">
                                <Satelit />
                            </g>
                        </g>
                    </g>
                </g>

                {!ringkas && (
                    <g fontFamily="var(--font-mono)" fontSize="10" fill={KREM}>
                        {GRATIKUL.lng.slice(1).map((g) => (
                            <text key={g.v} x={g.x + 4} y={TINGGI - 8} fillOpacity="0.45">
                                {derajat(g.v, 'BT', 'BB')}
                            </text>
                        ))}
                        {GRATIKUL.lat.slice(1, -1).map((g) => (
                            <text key={g.v} x={8} y={g.y - 5} fillOpacity="0.45">
                                {derajat(g.v, 'LU', 'LS')}
                            </text>
                        ))}
                    </g>
                )}
            </g>

            {!ringkas && (
                <g fontFamily="var(--font-mono)" fontSize="10.5" letterSpacing="0.04em">
                    <rect x="14" y="14" width="196" height="46" rx="10" fill="#13294b" stroke={KREM} strokeOpacity="0.12" />
                    <text x="26" y="33" fill={LIMAU} fontWeight="600">
                        SENTINEL-2 · LINTASAN TURUN
                    </text>
                    <text x="26" y="50" fill={KREM} fillOpacity="0.65">
                        MSI 10 m · ulang 5 hari
                    </text>
                    <rect x={LEBAR - 160} y="14" width="146" height={20 + LEGENDA.length * 17} rx="10" fill="#13294b" stroke={KREM} strokeOpacity="0.12" />
                    {LEGENDA.map((s, i) => (
                        <g key={s} transform={`translate(${LEBAR - 148} ${32 + i * 17})`}>
                            <circle r="4" fill={WARNA[s]} />
                            <text x="10" y="3.5" fill={KREM}>
                                {LABEL[s]} ({jumlah[s]})
                            </text>
                        </g>
                    ))}
                </g>
            )}
        </svg>
    );
}

/** Satelit bergaya garis: badan, dua sayap panel surya, dan sensor. Titik pusat di (0,0). */
function Satelit() {
    return (
        <g>
            {[-1, 1].map((s) => (
                <g key={s} transform={`translate(${s * 21} 0)`}>
                    <line x1={-s * 7} x2={-s * 3} stroke={KREM} strokeWidth="1.5" />
                    <rect x={s > 0 ? 0 : -24} y="-7" width="24" height="14" fill={LIMAU} stroke={ARANG} strokeWidth="1.5" />
                    <line x1={s > 0 ? 8 : -8} x2={s > 0 ? 8 : -8} y1="-7" y2="7" stroke={ARANG} strokeWidth="1" />
                    <line x1={s > 0 ? 16 : -16} x2={s > 0 ? 16 : -16} y1="-7" y2="7" stroke={ARANG} strokeWidth="1" />
                    <line x1={s > 0 ? 0 : -24} x2={s > 0 ? 24 : 0} stroke={ARANG} strokeWidth="1" />
                </g>
            ))}
            <rect x="-9" y="-10" width="18" height="20" rx="2" fill={KREM} />
            <rect x="-5" y="-6" width="10" height="5" fill={ARANG} opacity="0.35" />
            <circle cy="12.5" r="3" fill="#e0532f" />
        </g>
    );
}
