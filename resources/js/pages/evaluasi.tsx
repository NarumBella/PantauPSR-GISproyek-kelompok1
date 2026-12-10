import AppLayout from '@/layouts/app-layout';
import { angka, STATUS_CITRA } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem, StatusCitra } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, CircleDashed, CircleDot, Target } from 'lucide-react';
import type { ReactNode } from 'react';

interface PerKelas {
    kelas: StatusCitra;
    aktual: number;
    prediksi: number;
    presisi: number | null;
    recall: number | null;
    f1: number | null;
}

interface Hasil {
    akurasi: {
        n: number;
        benar: number;
        akurasi: number | null;
        wilson: [number, number] | null;
        matriks: Record<StatusCitra, Record<StatusCitra, number>>;
        per_kelas: PerKelas[];
        salah: { kode: string; kondisi: string; label: StatusCitra; deteksi: StatusCitra }[];
        kelas_kosong: StatusCitra[];
        kebun_tumbang: { kode: string; label: StatusCitra; deteksi: StatusCitra; bulan_tumbang: string | null }[];
    };
    skenario: {
        jumlah: number;
        tidak_sesuai: number;
        tertangkap: number;
        ditandai_cek: number;
        lolos: number;
        sesuai: number;
        sesuai_diterima: number;
        sesuai_dicek: number;
        alarm_palsu: number;
        per_tahap: { tahap: string; tidak_sesuai: number; tertangkap: number; cek: number; sesuai: number; sesuai_ok: number }[];
        lolos_contoh: { kode: string; tahap: string }[];
    };
    waktu: {
        deteksi_rata_ms: number | null;
        deteksi_maks_ms: number | null;
        jumlah_diukur: number;
        citra_jumlah_proses: number;
        citra_rata_detik: number | null;
        citra_maks_detik: number | null;
        citra_riwayat: { waktu: string; jumlah_kebun: number; kode: string; durasi_detik: number }[];
    };
    asisten: {
        pertanyaan: number;
        berangka: number;
        berangka_dengan_tool: number;
        kelompok_ulangan: number;
        jumlah_ulangan: number;
        tool_sama: number;
    };
}

type Capaian = 'tercapai' | 'belum' | 'sebagian' | 'belum_diukur';

const CAPAIAN: Record<Capaian, { label: string; kelas: string; Ikon: typeof CheckCircle2 }> = {
    tercapai: { label: 'Tercapai', kelas: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300', Ikon: CheckCircle2 },
    sebagian: { label: 'Sebagian terukur', kelas: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300', Ikon: CircleDot },
    belum: { label: 'Belum tercapai', kelas: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300', Ikon: AlertTriangle },
    belum_diukur: { label: 'Belum diukur', kelas: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300', Ikon: CircleDashed },
};

const KELAS: StatusCitra[] = ['tua', 'tumbang', 'tumbuh', 'kurang'];
const BATAS_DETIK = 300;

const persen = (x: number | null | undefined, digit = 0) => (x === null || x === undefined ? '-' : `${angka(x * 100, digit)}%`);
const rasio = (a: number, b: number) => (b ? a / b : null);

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Evaluasi Target', href: '/evaluasi' }];

export default function Evaluasi({
    hasil,
    ambang,
    label_dari_kondisi,
}: {
    hasil: Hasil;
    ambang: { ndvi: number; vh: number; konfirmasi_vh: number; bulan_konfirmasi: number; ndvi_pulih: number };
    label_dari_kondisi: Record<string, StatusCitra>;
}) {
    const { akurasi: a, skenario: s, waktu: w, asisten: ai } = hasil;
    const deteksiKlaim = rasio(s.tertangkap, s.tidak_sesuai);
    const totalDetik = w.citra_rata_detik === null ? null : w.citra_rata_detik + (w.deteksi_maks_ms ?? 0) / 1000;
    const dariTool = rasio(ai.berangka_dengan_tool, ai.berangka);
    const konsisten = rasio(ai.tool_sama, ai.jumlah_ulangan);

    const target: { no: number; judul: string; target: string; capaian: ReactNode; status: Capaian; ket: string }[] = [
        {
            no: 1,
            judul: 'Akurasi status kebun',
            target: '≥ 80%, dan bulan tumbang meleset paling banyak 2 bulan pada ≥ 80% kebun yang diremajakan',
            capaian: a.akurasi === null ? '-' : persen(a.akurasi),
            status: a.akurasi === null ? 'belum_diukur' : a.akurasi >= 0.8 ? 'sebagian' : 'belum',
            ket:
                a.akurasi === null
                    ? 'Belum ada kebun berlabel survei.'
                    : `${a.benar} dari ${a.n} kebun benar (IK 95% Wilson ${persen(a.wilson?.[0], 1)}–${persen(a.wilson?.[1], 1)}). Ketepatan bulan tumbang belum diukur karena label bulan tumbang visual belum dicatat.`,
        },
        {
            no: 2,
            judul: 'Deteksi klaim tidak sesuai',
            target: '≥ 80% skenario klaim tidak sesuai tertandai',
            capaian: persen(deteksiKlaim),
            status: deteksiKlaim === null ? 'belum_diukur' : deteksiKlaim >= 0.8 ? 'tercapai' : 'belum',
            ket: `${s.tertangkap} dari ${s.tidak_sesuai} skenario ditandai "Tidak sesuai"; ${s.alarm_palsu} alarm palsu pada ${s.sesuai} skenario yang benar.`,
        },
        {
            no: 3,
            judul: 'Waktu analisis per kebun',
            target: '≤ 5 menit',
            capaian: totalDetik === null ? `${angka(w.deteksi_rata_ms ?? 0, 1)} ms` : `${angka(totalDetik / 60, 1)} menit`,
            status: totalDetik === null ? 'sebagian' : totalDetik <= BATAS_DETIK ? 'tercapai' : 'belum',
            ket:
                totalDetik === null
                    ? 'Deteksi dan pembandingan sudah diukur. Waktu mengambil citra belum tercatat; jalankan php artisan citra:perbarui untuk mengukurnya.'
                    : `Ambil citra rata-rata ${angka(w.citra_rata_detik ?? 0, 0)} detik per kebun dari ${w.citra_jumlah_proses} proses, ditambah deteksi kurang dari 1 detik.`,
        },
        {
            no: 4,
            judul: 'Asisten AI',
            target: 'Semua angka dari tool; kesimpulan sama pada ≥ 90% ulangan',
            capaian: ai.pertanyaan ? persen(konsisten) : '-',
            status: !ai.pertanyaan || !ai.jumlah_ulangan ? 'belum_diukur' : (dariTool ?? 1) === 1 && (konsisten ?? 0) >= 0.9 ? 'tercapai' : 'belum',
            ket: ai.pertanyaan
                ? `${ai.berangka_dengan_tool} dari ${ai.berangka} jawaban berangka memanggil tool; ${ai.jumlah_ulangan} ulangan dalam ${ai.kelompok_ulangan} pertanyaan.`
                : 'Belum ada pertanyaan tercatat. Isi API key, lalu ajukan 10 pertanyaan masing-masing 5 kali.',
        },
        {
            no: 5,
            judul: 'Kegunaan (SUS)',
            target: 'Skor ≥ 70 dari minimal 5 calon pengguna',
            capaian: '-',
            status: 'belum_diukur',
            ket: 'Kuesioner System Usability Scale belum dibagikan ke petugas Disbun, pendamping, atau koperasi.',
        },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluasi Target" />
            <div className="flex flex-col gap-4 p-4">
                <div>
                    <h1 className="font-display flex items-center gap-2 text-2xl font-semibold tracking-tight">
                        <Target className="text-kobalt size-6" /> Evaluasi target penelitian
                    </h1>
                    <p className="text-muted-foreground max-w-3xl text-sm">
                        Kinerja sistem dihitung langsung dari basis data terhadap lima target di subbab 1.6 proposal. Acuannya adalah kondisi kebun
                        hasil survei citra kelompok, yang ditentukan dari citra resolusi tinggi tanpa melihat nilai NDVI.
                    </p>
                </div>

                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                    {target.map((t) => {
                        const c = CAPAIAN[t.status];
                        return (
                            <div key={t.no} className="kaca flex flex-col gap-2 rounded-2xl p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-muted-foreground text-xs font-medium">Target {t.no}</span>
                                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', c.kelas)}>
                                        <c.Ikon className="size-3" /> {c.label}
                                    </span>
                                </div>
                                <div className="font-semibold">{t.judul}</div>
                                <div className="font-display text-3xl font-semibold tabular-nums">{t.capaian}</div>
                                <div className="text-muted-foreground text-xs">Target: {t.target}</div>
                                <p className="mt-auto text-xs leading-relaxed">{t.ket}</p>
                            </div>
                        );
                    })}
                </div>

                <Bagian
                    judul="1. Akurasi status kebun"
                    ket={`Gabungan ${a.n} kebun berlabel. Baris = kondisi menurut survei, kolom = status hasil deteksi.`}
                >
                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr>
                                        <th className="text-muted-foreground p-2 text-left text-xs font-medium">Survei \ Deteksi</th>
                                        {KELAS.map((k) => (
                                            <th key={k} className="p-2 text-center text-xs font-medium">
                                                {STATUS_CITRA[k]}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {KELAS.map((r) => (
                                        <tr key={r} className="border-t border-[var(--kaca-tepi)]">
                                            <th className="p-2 text-left text-xs font-medium">{STATUS_CITRA[r]}</th>
                                            {KELAS.map((c) => {
                                                const n = a.matriks[r]?.[c] ?? 0;
                                                return (
                                                    <td
                                                        key={c}
                                                        className={cn(
                                                            'p-2 text-center tabular-nums',
                                                            n && r === c && 'bg-emerald-500/15 font-semibold',
                                                            n && r !== c && 'bg-red-500/15 font-semibold text-red-700 dark:text-red-300',
                                                            !n && 'text-muted-foreground/50',
                                                        )}
                                                    >
                                                        {n}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <p className="text-muted-foreground mt-2 text-xs">
                                Kondisi survei diterjemahkan ke status citra:{' '}
                                {Object.entries(label_dari_kondisi)
                                    .map(([k, v]) => `${k} → ${STATUS_CITRA[v]}`)
                                    .join('; ')}
                                .
                            </p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-muted-foreground text-left text-xs">
                                    <tr>
                                        <th className="p-2 font-medium">Status</th>
                                        <th className="p-2 font-medium">Jumlah</th>
                                        <th className="p-2 font-medium">Presisi</th>
                                        <th className="p-2 font-medium">Recall</th>
                                        <th className="p-2 font-medium">F1</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {a.per_kelas.map((k) => (
                                        <tr key={k.kelas} className="border-t border-[var(--kaca-tepi)]">
                                            <td className="p-2">{STATUS_CITRA[k.kelas]}</td>
                                            <td className="p-2 tabular-nums">{k.aktual}</td>
                                            <td className="p-2 tabular-nums">{persen(k.presisi)}</td>
                                            <td className="p-2 tabular-nums">{persen(k.recall)}</td>
                                            <td className="p-2 tabular-nums">{k.f1 === null ? '-' : angka(k.f1, 2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {a.salah.length > 0 ? (
                                <p className="mt-2 text-xs">
                                    Salah deteksi:{' '}
                                    {a.salah.map((x) => `${x.kode} (survei ${STATUS_CITRA[x.label]}, deteksi ${STATUS_CITRA[x.deteksi]})`).join(', ')}
                                    .
                                </p>
                            ) : (
                                <p className="text-muted-foreground mt-2 text-xs">Tidak ada kebun yang salah deteksi.</p>
                            )}
                            {a.kebun_tumbang.length > 0 && (
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Kebun yang diremajakan menurut survei:{' '}
                                    {a.kebun_tumbang.map((k) => `${k.kode} (tumbang terdeteksi ${k.bulan_tumbang ?? '-'})`).join(', ')}.
                                </p>
                            )}
                        </div>
                    </div>
                </Bagian>

                <Bagian
                    judul="2. Skenario klaim tidak sesuai"
                    ket={`Setiap kebun berlabel diberi klaim keempat tahap PSR (${s.jumlah} skenario). Benar atau tidaknya klaim ditentukan dari label survei, lalu sistem membandingkan klaim dengan hasil deteksi memakai aturan yang sama dengan alur laporan koperasi. Skenario tidak disimpan ke basis data.`}
                >
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="text-muted-foreground text-left text-xs">
                                <tr>
                                    <th className="p-2 font-medium">Tahap yang diklaim</th>
                                    <th className="p-2 font-medium">Klaim tidak sesuai</th>
                                    <th className="p-2 font-medium">Ditandai tidak sesuai</th>
                                    <th className="p-2 font-medium">Ditandai perlu dicek</th>
                                    <th className="p-2 font-medium">Klaim benar</th>
                                    <th className="p-2 font-medium">Diterima sesuai</th>
                                </tr>
                            </thead>
                            <tbody>
                                {s.per_tahap.map((t) => (
                                    <tr key={t.tahap} className="border-t border-[var(--kaca-tepi)]">
                                        <td className="p-2">{t.tahap}</td>
                                        <td className="p-2 tabular-nums">{t.tidak_sesuai}</td>
                                        <td className="p-2 tabular-nums">
                                            {t.tertangkap}{' '}
                                            <span className="text-muted-foreground text-xs">({persen(rasio(t.tertangkap, t.tidak_sesuai))})</span>
                                        </td>
                                        <td className="p-2 tabular-nums">{t.cek}</td>
                                        <td className="p-2 tabular-nums">{t.sesuai}</td>
                                        <td className="p-2 tabular-nums">{t.sesuai_ok}</td>
                                    </tr>
                                ))}
                                <tr className="border-t border-[var(--kaca-tepi)] font-semibold">
                                    <td className="p-2">Jumlah</td>
                                    <td className="p-2 tabular-nums">{s.tidak_sesuai}</td>
                                    <td className="p-2 tabular-nums">
                                        {s.tertangkap} ({persen(deteksiKlaim)})
                                    </td>
                                    <td className="p-2 tabular-nums">{s.ditandai_cek}</td>
                                    <td className="p-2 tabular-nums">{s.sesuai}</td>
                                    <td className="p-2 tabular-nums">{s.sesuai_diterima}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    {s.lolos > 0 && (
                        <p className="mt-2 text-xs text-red-700 dark:text-red-300">
                            {s.lolos} skenario tidak sesuai lolos sebagai "Sesuai", misalnya{' '}
                            {s.lolos_contoh.map((x) => `${x.kode} (${x.tahap})`).join(', ')}.
                        </p>
                    )}
                </Bagian>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Bagian judul="3. Waktu analisis" ket="Diukur dari permintaan hingga hasil tersimpan: ambil citra lalu deteksi dan pembandingan.">
                        <dl className="grid grid-cols-2 gap-3 text-sm">
                            <Angka
                                label="Deteksi + pembandingan, rata-rata"
                                isi={`${angka(w.deteksi_rata_ms ?? 0, 1)} ms`}
                                ket={`${w.jumlah_diukur} kebun, diukur saat halaman dibuka`}
                            />
                            <Angka label="Deteksi + pembandingan, terlama" isi={`${angka(w.deteksi_maks_ms ?? 0, 1)} ms`} />
                            <Angka
                                label="Ambil citra per kebun, rata-rata"
                                isi={w.citra_rata_detik === null ? 'Belum tercatat' : `${angka(w.citra_rata_detik, 0)} detik`}
                                ket={
                                    w.citra_jumlah_proses
                                        ? `dari ${w.citra_jumlah_proses} proses citra:perbarui`
                                        : 'tercatat otomatis tiap kali citra:perbarui dijalankan'
                                }
                            />
                            <Angka label="Batas target" isi="5 menit" ket="per kebun" />
                        </dl>
                        {w.citra_riwayat.length > 0 && (
                            <ul className="text-muted-foreground mt-3 space-y-1 text-xs">
                                {w.citra_riwayat.map((r, i) => (
                                    <li key={i}>
                                        {new Date(r.waktu).toLocaleString('id-ID')}: {r.jumlah_kebun} kebun ({r.kode}) dalam {r.durasi_detik} detik
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Bagian>

                    <Bagian
                        judul="4. Asisten AI"
                        ket="Dihitung dari log asisten. Kesamaan kesimpulan tetap dinilai dengan membaca jawaban di halaman log."
                    >
                        <dl className="grid grid-cols-2 gap-3 text-sm">
                            <Angka label="Pertanyaan selesai" isi={angka(ai.pertanyaan, 0)} />
                            <Angka
                                label="Jawaban berangka dari tool"
                                isi={ai.berangka ? persen(dariTool) : '-'}
                                ket={`${ai.berangka_dengan_tool} dari ${ai.berangka}`}
                            />
                            <Angka label="Pertanyaan yang diulang" isi={angka(ai.kelompok_ulangan, 0)} ket={`${ai.jumlah_ulangan} ulangan`} />
                            <Angka
                                label="Ulangan dengan tool sama"
                                isi={ai.jumlah_ulangan ? persen(konsisten) : '-'}
                                ket="target kesimpulan sama ≥ 90%"
                            />
                        </dl>
                        <Link href="/asisten/log" className="text-kobalt mt-3 inline-block text-xs hover:underline dark:text-[#8fb2ff]">
                            Buka log asisten
                        </Link>
                    </Bagian>
                </div>

                <section className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
                    <h2 className="mb-2 flex items-center gap-2 font-semibold">
                        <AlertTriangle className="size-4" /> Keterbatasan hasil ini
                    </h2>
                    <ul className="list-disc space-y-1.5 pl-5">
                        <li>
                            Aturan deteksi (ambang NDVI turun {angka(ambang.ndvi, 2)}, VH turun {angka(ambang.vh, 1)} dB, konfirmasi VH{' '}
                            {angka(ambang.konfirmasi_vh, 1)} dB dalam {ambang.bulan_konfirmasi} bulan, NDVI pulih {angka(ambang.ndvi_pulih, 2)}, dan
                            penanda kabut asap) disesuaikan selama pengembangan sambil melihat 30 kebun yang sama. Angka di atas adalah kinerja pada
                            data pengembangan, belum validasi silang 5-fold seperti rencana proposal, sehingga kinerja pada kebun baru bisa lebih
                            rendah.
                        </li>
                        {a.kelas_kosong.length > 0 && (
                            <li>
                                Sampel belum memuat kebun berstatus {a.kelas_kosong.map((k) => STATUS_CITRA[k].toLowerCase()).join(' dan ')}, dan
                                hanya {a.matriks.tumbuh ? Object.values(a.matriks.tumbuh).reduce((x, y) => x + y, 0) : 0} kebun yang tumbuh kembali,
                                sehingga presisi dan recall kelas itu belum bisa digeneralisasi. Rencana proposal: 15 diremajakan, 10 sawit tua, 5
                                sawit muda.
                            </li>
                        )}
                        <li>Label acuan berasal dari interpretasi visual citra oleh kelompok dan belum dicek di lapangan.</li>
                        <li>Skenario klaim disusun otomatis dari keempat tahap PSR, bukan klaim nyata koperasi.</li>
                        <li>Bulan tumbang hasil interpretasi visual belum dicatat, sehingga ketepatan tanggal tumbang (± 2 bulan) belum diukur.</li>
                    </ul>
                </section>
            </div>
        </AppLayout>
    );
}

function Bagian({ judul, ket, children }: { judul: string; ket: string; children: ReactNode }) {
    return (
        <section className="kaca-padat rounded-2xl p-4">
            <h2 className="font-semibold">{judul}</h2>
            <p className="text-muted-foreground mb-3 text-xs">{ket}</p>
            {children}
        </section>
    );
}

function Angka({ label, isi, ket }: { label: string; isi: string; ket?: string }) {
    return (
        <div>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-display text-xl font-semibold tabular-nums">{isi}</dd>
            {ket && <dd className="text-muted-foreground text-xs">{ket}</dd>}
        </div>
    );
}
