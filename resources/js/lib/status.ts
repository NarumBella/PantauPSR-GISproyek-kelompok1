import type { HasilVerifikasi, StatusCitra, StatusLaporan } from '@/types';

/** Label dan warna yang dipakai bersama oleh peta, tabel, dan grafik. */
/** warna = hex untuk Leaflet/SVG; css = variabel tema yang berganti di mode gelap. */
export const HASIL: Record<HasilVerifikasi, { label: string; warna: string; css: string; kelas: string }> = {
    ok: { label: 'Sesuai', warna: '#1a9a72', css: 'var(--status-ok)', kelas: 'bg-[#dcf5e6] text-[#156b3b] dark:bg-[rgb(31_157_85/0.2)] dark:text-[#7fe0a8]' },
    cek: { label: 'Perlu dicek', warna: '#e0a100', css: 'var(--status-cek)', kelas: 'bg-[#fdf1cc] text-[#7a5600] dark:bg-[rgb(224_161_0/0.2)] dark:text-[#f5cd5b]' },
    bad: { label: 'Tidak sesuai', warna: '#e5484d', css: 'var(--status-tidak)', kelas: 'bg-[#fde2e3] text-[#a3242a] dark:bg-[rgb(229_72_77/0.2)] dark:text-[#ff9599]' },
};

export const STATUS_CITRA: Record<StatusCitra, string> = {
    tua: 'Belum ditumbang',
    tumbang: 'Sudah tumbang',
    tumbuh: 'Tumbuh kembali',
    kurang: 'Tidak cukup data',
};

export const STATUS_LAPORAN: Record<StatusLaporan, { label: string; kelas: string }> = {
    diajukan: { label: 'Menunggu verifikasi', kelas: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' },
    disetujui: { label: 'Disetujui', kelas: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
    ditolak: { label: 'Ditolak', kelas: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' },
    kunjungan: { label: 'Kunjungan lapangan', kelas: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300' },
};

export const PERAN_LABEL = { admin: 'Admin BPDP', petugas: 'Petugas verifikasi', koperasi: 'Koperasi' } as const;

export function bulanTahun(tanggal: string | null | undefined): string {
    if (!tanggal) return '-';
    return new Date(tanggal).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

export function tanggalPanjang(tanggal: string | null | undefined): string {
    if (!tanggal) return '-';
    return new Date(tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const angka = (n: number, digit = 2) => n.toLocaleString('id-ID', { maximumFractionDigits: digit });
