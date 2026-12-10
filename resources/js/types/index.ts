import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
    badge?: number;
}

export interface SharedData {
    name: string;
    auth: Auth;
    flash: { pesan: string | null };
    menungguPersetujuan: number;
    statistikPublik?: { kebun: number; luas_ha: number; contoh: { kode: string; kecamatan: string; bulan_tumbang: string } | null } | null;
    [key: string]: unknown;
}

export type Peran = 'admin' | 'petugas' | 'koperasi';
export type StatusAkun = 'menunggu' | 'aktif' | 'ditolak';
export type HasilVerifikasi = 'ok' | 'cek' | 'bad';
export type StatusCitra = 'tua' | 'tumbang' | 'tumbuh' | 'kurang';
export type StatusLaporan = 'diajukan' | 'disetujui' | 'ditolak' | 'kunjungan';

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    peran: Peran;
    status: StatusAkun;
    telepon?: string | null;
    koperasi_id: number | null;
    koperasi?: { id: number; nama: string } | null;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}

export interface Kebun {
    id: number;
    kode: string;
    koperasi_id: number;
    koperasi?: { id: number; nama: string };
    pemilik: string;
    kecamatan: string;
    desa: string | null;
    luas_ha: number;
    tahun_tanam: number | null;
    kondisi_survei: string | null;
    sumber_data: string | null;
    tahap_klaim: string | null;
    tanggal_klaim: string | null;
    ada_foto: boolean;
    status_citra: StatusCitra | null;
    bulan_tumbang: string | null;
    sumber_deteksi: string | null;
    hasil_verifikasi: HasilVerifikasi | null;
    alasan_verifikasi: string | null;
    di_kawasan_hutan: boolean;
    di_buffer_sungai: boolean;
    jarak_sungai_m: number | null;
}

export interface DeretWaktu {
    bulan: string;
    ndvi: number | null;
    vh_db: number | null;
}

export interface Laporan {
    id: number;
    kebun_id: number;
    kebun?: Pick<Kebun, 'id' | 'kode' | 'pemilik' | 'kecamatan'>;
    pengaju?: { id: number; name: string };
    verifikator?: { id: number; name: string } | null;
    tahap: string;
    bulan_selesai: string;
    catatan: string | null;
    foto_path: string | null;
    foto_lat: number | null;
    foto_lng: number | null;
    foto_diambil_at: string | null;
    foto_jarak_m: number | null;
    foto_geotag: 'di_kebun' | 'di_luar' | 'tanpa_gps' | null;
    hasil_cek_citra: HasilVerifikasi | null;
    alasan_cek_citra: string | null;
    status: StatusLaporan;
    catatan_petugas: string | null;
    diverifikasi_at: string | null;
    created_at: string;
}

export interface Paginasi<T> {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
    total: number;
    from: number | null;
    to: number | null;
}
