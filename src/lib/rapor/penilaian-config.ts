// Konfigurasi deklaratif kategori penilaian rapor. Dipakai importer Excel,
// generator template, dan UI sub-tab agar penanganan generik (DRY).

export type PenilaianKategori =
  | "akademik"
  | "nonakademik"
  | "kokuri"
  | "ekskul"
  | "prestasi"
  | "absensi"
  | "keputusan";

export type PenilaianShape = "wide" | "rows" | "absensi" | "keputusan";

/** Sentinel nilai kelas = semua kelas (dipakai selector & action). */
export const ALL_KELAS = "*";

export type RefKind =
  | "mapel"
  | "nonakademik"
  | "kokuri"
  | "ekskul"
  | "prestasi_jenis";

export interface PenilaianCategory {
  key: PenilaianKategori;
  label: string;
  shape: PenilaianShape;
  /** Referensi item utama (wide: jadi kolom; rows: id aktivitas utama). */
  refKind?: RefKind;
  /** rows: header kolom id utama di Excel (mis. "id_kokuri"). */
  idCol?: string;
  /** rows: nama-nama kolom alternatif utk id utama (toleran variasi template). */
  idAliases?: string[];
  /** rows: ada kolom id_predikat. */
  predikat?: boolean;
  /** rows: ada kolom id_tingkat (prestasi). */
  tingkat?: boolean;
  /** rows: ada kolom keterangan. */
  keterangan?: boolean;
}

export const PENILAIAN_CATEGORIES: PenilaianCategory[] = [
  { key: "akademik", label: "Akademik", shape: "wide", refKind: "mapel" },
  { key: "nonakademik", label: "Non-Akademik", shape: "wide", refKind: "nonakademik" },
  { key: "kokuri", label: "Kokurikuler", shape: "rows", refKind: "kokuri", idCol: "id_kokuri", idAliases: ["jenis_kokuri", "kokurikuler", "kegiatan", "nama_kegiatan", "kokuri", "nama_kokuri"], predikat: true },
  { key: "ekskul", label: "Ekstrakurikuler", shape: "rows", refKind: "ekskul", idCol: "id_ekskul", idAliases: ["jenis_ekskul", "ekstrakurikuler", "ekstrakulikuler", "ekskul", "nama_ekskul"], predikat: true, keterangan: true },
  { key: "prestasi", label: "Prestasi", shape: "rows", refKind: "prestasi_jenis", idCol: "id_prestasi", idAliases: ["jenis_prestasi", "prestasi", "bidang_prestasi", "bidang", "nama_prestasi"], tingkat: true, keterangan: true },
  { key: "absensi", label: "Absensi", shape: "absensi" },
  { key: "keputusan", label: "Keputusan", shape: "keputusan" },
];

export const PENILAIAN_BY_KEY: Record<PenilaianKategori, PenilaianCategory> =
  Object.fromEntries(PENILAIAN_CATEGORIES.map((c) => [c.key, c])) as Record<
    PenilaianKategori,
    PenilaianCategory
  >;

export const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

/** Kolom tetap untuk template Absensi (sesuai file asli). */
export const ABSENSI_COLUMNS = [
  "nisn", "nik", "nama_siswa", "id_bulan",
  "hadir", "hadir_keterangan", "ijin", "ijin_keterangan",
  "sakit", "sakit_keterangan", "alpa", "alpa_keterangan",
];

/** Kolom tetap untuk template Keputusan (sesuai file asli). */
export const KEPUTUSAN_COLUMNS = [
  "nisn", "nik", "nama_siswa", "tgl_terbit", "catatan_wali_kelas",
  "catatan_tambahan", "nilai_rata_mapel", "nilai_indikator", "nilai_ekskul",
  "nilai_absensi", "total", "status_kenaikan",
];
