import AdeganOrbit from '@/components/adegan-orbit';
import AppLogoIcon from '@/components/app-logo-icon';
import type { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';

type Hasil = 'ok' | 'cek' | 'bad';
type Status = 'tua' | 'tumbang' | 'tumbuh' | 'kurang';

interface Props {
    statistik: {
        kebun: number;
        luas_ha: number;
        bulan_citra: number;
        per_hasil: Partial<Record<Hasil, number>>;
        per_status: Partial<Record<Status, number>>;
    };
    contoh: { kode: string; kecamatan: string; status: Status; ndvi: (number | null)[] }[];
    tumbang: { kode: string; bulan: string; ndvi: (number | null)[] } | null;
}

const WARNA: Record<Hasil, string> = { ok: '#1a9a72', cek: '#e0a100', bad: '#e5484d' };
const LABEL: Record<Hasil, string> = { ok: 'Sesuai', cek: 'Perlu dicek', bad: 'Tidak sesuai' };
// status dari citra: warna di atas latar terang dan versi cerah untuk latar biru malam
const WARNA_STATUS: Record<Status, string> = { tua: '#c98a00', tumbang: '#e5484d', tumbuh: '#1a9a72', kurang: '#8a94a6' };
const WARNA_STATUS_GELAP: Record<Status, string> = { tua: '#f2bd3a', tumbang: '#ff6b70', tumbuh: '#3ccf7f', kurang: '#9fb0cc' };
const LABEL_STATUS: Record<Status, string> = {
    tua: 'Belum ditumbang',
    tumbang: 'Sudah tumbang',
    tumbuh: 'Tumbuh kembali',
    kurang: 'Tidak cukup data',
};
const angka = (n: number) => n.toLocaleString('id-ID');

/** Posisi chip melayang di sekitar judul (persen dari lebar/tinggi area pembuka) dan jeda animasinya. */
const POSISI = [
    { left: '4%', top: '14%', d: '0s' },
    { left: '9%', top: '50%', d: '-2.2s' },
    { left: '2%', top: '80%', d: '-4.1s' },
    { right: '4%', top: '12%', d: '-1.3s' },
    { right: '8%', top: '47%', d: '-3.4s' },
    { right: '2%', top: '78%', d: '-5s' },
];

/** Garis NDVI mini. Bulan berawan (null) dilewati agar garis tetap utuh di ukuran sekecil ini. */
function Sparkline({ ndvi, warna, skala = 1 }: { ndvi: (number | null)[]; warna: string; skala?: number }) {
    const w = 96;
    const h = 30;
    const x = (i: number) => (i * w) / Math.max(1, ndvi.length - 1);
    const y = (v: number) => h - 3 - ((v - 0.15) / 0.75) * (h - 6);
    const titik = ndvi.flatMap((v, i) => (v === null ? [] : [[x(i), y(v), v] as const]));
    const d = titik.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
    const terendah = titik.reduce<(typeof titik)[number] | null>((m, t) => (!m || t[2] < m[2] ? t : m), null);
    return (
        <svg viewBox={`-3 -3 ${w + 6} ${h + 6}`} width={w * skala} height={h * skala} className="max-w-full" aria-hidden>
            <path d={d} fill="none" stroke="#0b1f3a" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
            {terendah && terendah[2] < 0.5 && <circle cx={terendah[0]} cy={terendah[1]} r="3" fill={warna} />}
        </svg>
    );
}

export default function Welcome({ statistik, contoh, tumbang }: Props) {
    const { auth } = usePage<SharedData>().props;
    const h = statistik.per_hasil;
    const st = statistik.per_status;
    const adaKlaim = Object.values(h).some(Boolean);

    return (
        <>
            <Head title="Pemantauan peremajaan sawit rakyat" />
            <style>{`
                @keyframes lp-apung { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
                .lp-apung { animation: lp-apung 6s ease-in-out infinite; }
                @media (prefers-reduced-motion: reduce) { .lp-apung { animation: none; } }
            `}</style>
            <div className="latar-terang tema-terang text-malam min-h-screen overflow-x-clip [color-scheme:light]">
                {/* kepala */}
                <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
                    <Link href={route('home')} className="flex items-center gap-2.5">
                        <span className="bg-kobalt flex size-9 items-center justify-center rounded-xl">
                            <AppLogoIcon className="size-6 text-white [--logo-titik:#ffd166] [--logo-urat:#2563eb]" />
                        </span>
                        <span className="text-lg font-semibold tracking-tight whitespace-nowrap">Pantau PSR</span>
                    </Link>
                    <nav className="flex items-center gap-1 text-sm sm:gap-6">
                        <a href="#cara-kerja" className="text-abu hover:text-malam hidden sm:block">
                            Cara kerja
                        </a>
                        <a href="#peran" className="text-abu hover:text-malam hidden sm:block">
                            Peran
                        </a>
                        <Link
                            href={auth.user ? route('dashboard') : route('login')}
                            className="bg-malam hover:bg-malam-2 rounded-full px-5 py-2.5 font-medium whitespace-nowrap text-white"
                        >
                            {auth.user ? 'Buka dashboard' : 'Masuk'}
                        </Link>
                    </nav>
                </header>

                {/* pembuka */}
                <section className="relative mx-auto max-w-6xl px-4 pt-10 pb-16 text-center sm:px-6 lg:pt-16">
                    <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
                        {contoh.map((k, i) => {
                            const { d, ...pos } = POSISI[i % POSISI.length];
                            return (
                                <div key={k.kode} className="absolute" style={pos}>
                                    <div
                                        className="lp-apung kaca flex items-center gap-2.5 rounded-2xl py-1.5 pr-3 pl-1.5"
                                        style={{ animationDelay: d }}
                                    >
                                        <span className="bg-kobalt flex size-9 items-center justify-center rounded-xl font-mono text-[10px] font-semibold text-white">
                                            {k.kode}
                                        </span>
                                        <Sparkline ndvi={k.ndvi} warna={WARNA_STATUS[k.status]} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="relative">
                        <span className="kaca inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">
                            <span className="bg-kobalt size-1.5 rounded-full" />
                            Citra Sentinel-1 dan Sentinel-2 · Kabupaten Kampar
                        </span>
                        <h1 className="mx-auto mt-6 max-w-3xl text-5xl leading-[1.02] font-semibold tracking-[-0.03em] sm:text-6xl lg:text-7xl">
                            Klaim tahap PSR,
                            <span className="block text-[#8a9bbd]">dicek dulu dari orbit.</span>
                        </h1>
                        <p className="text-abu mx-auto mt-6 max-w-xl text-lg leading-relaxed">
                            Pantau PSR membaca deret waktu citra satelit tiap kebun peserta peremajaan sawit rakyat, lalu membandingkannya dengan
                            tahap yang dilaporkan koperasi. Petugas cukup turun ke lapangan untuk kebun yang memang meragukan.
                        </p>
                        <div className="mt-8 flex flex-wrap justify-center gap-3">
                            <Link
                                href={auth.user ? route('peta') : route('login')}
                                className="bg-kobalt hover:bg-kobalt-tua inline-flex items-center gap-2 rounded-full px-6 py-3 font-medium text-white"
                            >
                                Buka peta kebun <ArrowRight className="size-4" />
                            </Link>
                            {!auth.user && (
                                <Link
                                    href={route('register')}
                                    className="kaca inline-flex items-center rounded-full px-6 py-3 font-medium hover:bg-white"
                                >
                                    Daftarkan koperasi
                                </Link>
                            )}
                        </div>
                    </div>
                </section>

                {/* panggung: satelit di atas Kampar */}
                <section className="mx-auto max-w-6xl px-4 sm:px-6">
                    <div className="bg-malam grid overflow-hidden rounded-[28px] text-white shadow-[0_30px_60px_rgba(11,31,58,0.25)] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
                        <AdeganOrbit />
                        <div className="flex flex-col justify-between gap-8 p-6 sm:p-10">
                            <div>
                                <p className="font-mono text-xs tracking-wider text-[#7db4ff] uppercase">Data di basis PostGIS</p>
                                <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                                    Tiap titik adalah kebun yang sedang dipantau.
                                </h2>
                                <p className="mt-4 leading-relaxed text-[#b8c6e0]">
                                    Kebun berdenyut saat garis pindai satelit melewatinya. Warnanya status kebun hasil deteksi deret waktu NDVI
                                    Sentinel-2 dan radar VH Sentinel-1 asli sejak 2021.
                                </p>
                            </div>
                            <dl className="grid grid-cols-3 gap-3">
                                {[
                                    [angka(statistik.kebun), 'kebun'],
                                    [angka(statistik.luas_ha), 'hektare'],
                                    [angka(statistik.bulan_citra), 'bulan citra'],
                                ].map(([n, l]) => (
                                    <div key={l} className="rounded-2xl bg-[#13294b] p-4">
                                        <dt className="text-3xl font-semibold tracking-tight text-[#7db4ff]">{n}</dt>
                                        <dd className="mt-1 text-sm text-[#b8c6e0]">{l}</dd>
                                    </div>
                                ))}
                            </dl>
                            <ul className="flex flex-wrap gap-2 text-sm">
                                {(['tua', 'tumbang', 'tumbuh', 'kurang'] as const)
                                    .filter((k) => st[k])
                                    .map((k) => (
                                        <li key={k} className="flex items-center gap-2 rounded-full bg-[#13294b] px-3 py-1.5">
                                            <span className="size-2 rounded-full" style={{ background: WARNA_STATUS_GELAP[k] }} />
                                            {LABEL_STATUS[k]} · {st[k]}
                                        </li>
                                    ))}
                            </ul>
                        </div>
                    </div>
                </section>

                {/* cara kerja */}
                <section id="cara-kerja" className="bg-malam mt-24 rounded-t-[40px] text-white">
                    <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
                        <div className="text-center">
                            <p className="font-mono text-xs tracking-wider text-[#7db4ff] uppercase">Cara kerja</p>
                            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Dari citra bulanan ke keputusan</h2>
                        </div>
                        <ol className="mt-12 grid gap-4 md:grid-cols-3">
                            <Kartu
                                no="01"
                                judul="Citra tiap bulan"
                                isi="Sentinel-2 mengukur kehijauan (NDVI). Saat awan menutup, radar Sentinel-1 (VH) tetap terbaca, jadi deret waktu tidak putus."
                            >
                                <div className="grid grid-cols-12 gap-1">
                                    {Array.from({ length: 24 }, (_, i) => {
                                        const awan = [2, 5, 6, 11, 15, 19, 20].includes(i);
                                        return (
                                            <span
                                                key={i}
                                                className="h-5 rounded-[3px]"
                                                style={
                                                    awan
                                                        ? { background: 'repeating-linear-gradient(45deg,#dce8ff 0 3px,#fff 3px 5px)' }
                                                        : { background: i > 14 ? '#bfe8cf' : '#1a9a72' }
                                                }
                                            />
                                        );
                                    })}
                                </div>
                                <p className="text-abu mt-2 font-mono text-[11px]">24 bulan · arsir = berawan</p>
                            </Kartu>
                            <Kartu
                                no="02"
                                judul="Cari titik patahan"
                                isi="NDVI yang jatuh lebih dari 0,3 di bawah rata-rata 12 bulan menandai penumbangan. Tren naik sesudahnya menandai tanaman baru."
                            >
                                <div className="flex items-center justify-center">
                                    <Sparkline ndvi={tumbang?.ndvi ?? []} warna="#e5484d" skala={2.4} />
                                </div>
                                <p className="text-abu mt-2 font-mono text-[11px]">
                                    {tumbang ? `${tumbang.kode} · tumbang ${tumbang.bulan}` : 'belum ada kebun tumbang'}
                                </p>
                            </Kartu>
                            <Kartu
                                no="03"
                                judul="Cocokkan dengan klaim"
                                isi="Tahap yang dilaporkan koperasi dicocokkan dengan pola citra, serta overlay kawasan hutan dan sempadan sungai."
                            >
                                <ul className="space-y-2 text-sm">
                                    {(['ok', 'cek', 'bad'] as const).map((k) => (
                                        <li key={k} className="flex items-center gap-2">
                                            <span className="size-2.5 rounded-full" style={{ background: WARNA[k] }} />
                                            <span className="flex-1">{LABEL[k]}</span>
                                            {adaKlaim && <span className="font-mono tabular-nums">{h[k] ?? 0} kebun</span>}
                                        </li>
                                    ))}
                                </ul>
                                {!adaKlaim && <p className="text-abu mt-2 font-mono text-[11px]">menunggu laporan koperasi</p>}
                            </Kartu>
                        </ol>
                    </div>
                </section>

                {/* peran */}
                <section id="peran" className="bg-kobalt text-white">
                    <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
                        <div className="text-center">
                            <p className="font-mono text-xs tracking-wider text-[#cfe0ff] uppercase">Siapa memakai</p>
                            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Satu sistem, tiga peran</h2>
                        </div>
                        <div className="mt-12 grid gap-4 md:grid-cols-3">
                            <KartuPeran
                                peran="Koperasi"
                                isi="Mendaftar, melaporkan tahap yang selesai beserta foto lapangan, dan langsung melihat hasil cek citra kebun anggotanya."
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-semibold">Laporan S21 · Tumbang</p>
                                        <p className="text-abu text-xs">Jul 2023 · Tapung</p>
                                    </div>
                                    <Status warna={WARNA.ok} teks="Sesuai" />
                                </div>
                                <p className="text-abu mt-3 border-t border-[#e3ebf8] pt-3 text-xs leading-relaxed">
                                    Penumbangan terdeteksi Juli 2023 dari NDVI Sentinel-2, dikonfirmasi VH Sentinel-1.
                                </p>
                            </KartuPeran>
                            <KartuPeran
                                peran="Petugas verifikasi"
                                isi="Membuka antrean laporan yang sudah diberi hasil cek citra, lalu menyetujui, menolak, atau menjadwalkan kunjungan."
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-semibold">S08 · Tanam</p>
                                        <p className="text-abu text-xs">Kampar Kiri Tengah · NDVI tetap stabil</p>
                                    </div>
                                    <Status warna={WARNA.bad} teks="Tidak sesuai" />
                                </div>
                                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#e3ebf8] pt-3 text-xs font-medium">
                                    <span className="rounded-full bg-[#1a9a72] px-2.5 py-1 text-white">Setujui</span>
                                    <span className="rounded-full border border-[#cbd7ea] px-2.5 py-1">Kunjungan</span>
                                    <span className="rounded-full bg-[#e5484d] px-2.5 py-1 text-white">Tolak</span>
                                </div>
                            </KartuPeran>
                            <KartuPeran
                                peran="Admin BPDP dan dinas"
                                isi="Menyetujui akun koperasi, mengatur peran, dan memantau seluruh kebun dari peta serta dashboard."
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="bg-langit text-kobalt flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                                        SU
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-semibold">Sutrisno</p>
                                        <p className="text-abu truncate text-xs">Koperasi Contoh Kampar Timur</p>
                                    </div>
                                    <span className="bg-kobalt shrink-0 rounded-full px-2.5 py-1 text-xs font-medium text-white">Setujui</span>
                                </div>
                                <p className="text-abu mt-3 border-t border-[#e3ebf8] pt-3 text-xs">1 pendaftar menunggu persetujuan</p>
                            </KartuPeran>
                        </div>
                    </div>
                </section>

                {/* kaki: pita orbit kobalt di belakang kartu */}
                <footer className="bg-malam text-malam relative overflow-hidden">
                    <svg
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        viewBox="0 0 1200 520"
                        preserveAspectRatio="xMidYMid slice"
                        aria-hidden
                    >
                        <ellipse cx="620" cy="300" rx="560" ry="190" transform="rotate(-14 620 300)" fill="none" stroke="#2563eb" strokeWidth="56" />
                    </svg>
                    <div className="relative mx-auto grid max-w-6xl gap-4 px-4 py-20 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr]">
                        <div className="rounded-3xl bg-white p-7">
                            <h3 className="text-3xl leading-tight font-semibold tracking-tight">Mulai pantau kebun koperasi Anda</h3>
                            <p className="text-abu mt-3">Akun koperasi aktif setelah disetujui admin BPDP.</p>
                            <Link
                                href={auth.user ? route('dashboard') : route('register')}
                                className="bg-kobalt mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-white"
                            >
                                {auth.user ? 'Buka dashboard' : 'Daftar sekarang'} <ArrowRight className="size-4" />
                            </Link>
                        </div>
                        <div className="rounded-3xl bg-white p-7">
                            <h3 className="text-xl font-semibold tracking-tight">Proyek</h3>
                            <p className="text-abu mt-3 text-sm leading-relaxed">
                                UAS Sistem Informasi Geografis
                                <br />
                                Kelompok 1 · Politeknik Caltex Riau
                            </p>
                        </div>
                        <div className="rounded-3xl bg-white p-7">
                            <h3 className="text-xl font-semibold tracking-tight">Sumber data</h3>
                            <p className="text-abu mt-3 text-sm leading-relaxed">
                                Batas wilayah: geoBoundaries (BPS), CC BY 3.0 IGO.
                                <br />
                                Kebun: survei citra Kelompok 1, peta sawit Descals dkk. (2024), CC-BY-4.0.
                                <br />
                                Deret citra: Sentinel-1 dan Sentinel-2 (Copernicus) via Microsoft Planetary Computer.
                                <br />
                                Sungai: OpenStreetMap (ODbL). Kawasan hutan: data contoh.
                            </p>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}

/** Kartu langkah: nomor besar sebagai penanda, lalu ilustrasi data di dasar kartu agar sejajar antarkartu. */
function Kartu({ no, judul, isi, children }: { no: string; judul: string; isi: string; children: React.ReactNode }) {
    return (
        <li className="text-malam flex flex-col rounded-3xl bg-white p-7">
            <span className="text-kobalt font-mono text-sm font-semibold tracking-wider">{no}</span>
            <h3 className="mt-2 text-xl font-semibold tracking-tight">{judul}</h3>
            <p className="text-abu mt-2 mb-6 leading-relaxed">{isi}</p>
            <div className="bg-langit-muda mt-auto rounded-2xl p-4">{children}</div>
        </li>
    );
}

/** Kartu peran: cuplikan tampilan yang benar-benar dilihat peran itu di sistem, bukan ikon. */
function KartuPeran({ peran, isi, children }: { peran: string; isi: string; children: React.ReactNode }) {
    return (
        <div className="text-malam flex flex-col rounded-3xl bg-white p-7">
            <div className="flex min-h-[136px] flex-col justify-between rounded-2xl border border-[#e3ebf8] bg-[#f7f9fe] p-4 text-sm shadow-[0_6px_16px_rgba(37,99,235,0.06)]">
                {children}
            </div>
            <h3 className="mt-6 text-xl font-semibold tracking-tight">{peran}</h3>
            <p className="text-abu mt-2 leading-relaxed">{isi}</p>
        </div>
    );
}

function Status({ warna, teks }: { warna: string; teks: string }) {
    return (
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#e3ebf8] bg-white px-2 py-0.5 text-xs font-medium">
            <span className="size-1.5 rounded-full" style={{ background: warna }} />
            {teks}
        </span>
    );
}
