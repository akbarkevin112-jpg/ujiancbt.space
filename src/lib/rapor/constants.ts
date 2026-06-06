// Konstanta bersama untuk fitur Panel Rapor (akademik & keasramaan).
// Dipakai oleh form input, importer Excel, dan generator PDF agar urutan/label
// indikator & field identitas konsisten di seluruh aplikasi.

/** 11 indikator sikap & perilaku pada Rapor Keasramaan (urut sesuai contoh). */
export const KEASRAMAAN_INDIKATOR: string[] = [
  "Perilaku Hidup Bersih dan Sehat (PHBS)",
  "Bahasa Asing",
  "Kepedulian dan Empati",
  "Seni, Budaya, Olahraga, Agama dan Saintek",
  "Kedisiplinan",
  "Pengembangan Diri",
  "Kemandirian",
  "Ketaatan Ibadah",
  "Kepemimpinan",
  "Literasi dan Numerasi",
  "Keterampilan Sosial",
];

export const PREDIKAT_OPTIONS = ["A", "B", "C", "D"] as const;
export type Predikat = (typeof PREDIKAT_OPTIONS)[number];

export const JENIS_KELAMIN_OPTIONS = ["Laki-laki", "Perempuan"];

/** Pilihan semester (tahun ajaran). User memilih saat mengelola/ekspor rapor. */
export const SEMESTER_OPTIONS = [
  "Ganjil 2024/2025",
  "Genap 2024/2025",
  "Ganjil 2025/2026",
  "Genap 2025/2026",
  "Ganjil 2026/2027",
  "Genap 2026/2027",
];
export const DEFAULT_SEMESTER = "Genap 2025/2026";

export type IdentityFieldType = "text" | "date" | "select" | "textarea";

export interface IdentityField {
  /** Nama kolom DB di rapor_student_profile. */
  key: string;
  /** Label tampil di form & PDF. */
  label: string;
  type?: IdentityFieldType;
  options?: string[];
}

/**
 * Field identitas peserta didik (urut sesuai tampilan PDF "Identitas Peserta
 * Didik"). Catatan: ayah/ibu & wali dipecah jadi kolom terpisah; PDF
 * menggabungkannya kembali (a. Ayah / b. Ibu).
 */
export const STUDENT_IDENTITY_FIELDS: IdentityField[] = [
  { key: "nisn", label: "Nomor Induk Siswa Nasional" },
  { key: "tempat_lahir", label: "Tempat Lahir" },
  { key: "tanggal_lahir", label: "Tanggal Lahir", type: "date" },
  { key: "jenis_kelamin", label: "Jenis Kelamin", type: "select", options: JENIS_KELAMIN_OPTIONS },
  { key: "agama", label: "Agama" },
  { key: "status_keluarga", label: "Status dalam Keluarga" },
  { key: "anak_ke", label: "Anak ke" },
  { key: "alamat", label: "Alamat Peserta Didik", type: "textarea" },
  { key: "no_telp", label: "Nomor Telepon" },
  { key: "diterima_kelas", label: "Diterima di kelas" },
  { key: "diterima_tanggal", label: "Diterima pada tanggal", type: "date" },
  { key: "ayah_nama", label: "Nama Ayah" },
  { key: "ibu_nama", label: "Nama Ibu" },
  { key: "alamat_ortu", label: "Alamat Orang Tua", type: "textarea" },
  { key: "telp_ortu", label: "Nomor Telepon Rumah (Orang Tua)" },
  { key: "ayah_pekerjaan", label: "Pekerjaan Ayah" },
  { key: "ibu_pekerjaan", label: "Pekerjaan Ibu" },
  { key: "wali_nama", label: "Nama Wali Peserta Didik" },
  { key: "wali_alamat", label: "Alamat Wali Peserta Didik", type: "textarea" },
  { key: "wali_telp", label: "Nomor Telepon Rumah (Wali)" },
  { key: "wali_pekerjaan", label: "Pekerjaan Wali Peserta Didik" },
];

/** Field Identitas Satuan Pendidikan (rapor_school_profile). */
export const SCHOOL_PROFILE_FIELDS: IdentityField[] = [
  { key: "npsn", label: "NPSN" },
  { key: "alamat", label: "Alamat Sekolah", type: "textarea" },
  { key: "kode_pos", label: "Kode Pos" },
  { key: "desa_kelurahan", label: "Desa/Kelurahan" },
  { key: "kecamatan", label: "Kecamatan" },
  { key: "kabupaten_kota", label: "Kabupaten/Kota" },
  { key: "provinsi", label: "Provinsi" },
  { key: "website", label: "Website" },
  { key: "email", label: "Email" },
  { key: "kepala_sekolah_nama", label: "Nama Kepala Sekolah" },
  { key: "kepala_sekolah_nip", label: "NIP Kepala Sekolah" },
];

export interface ImportColumn {
  /** Header kolom di template Excel. */
  header: string;
  /** Nama kolom DB tujuan. */
  key: string;
  type?: "date";
}

/**
 * Kolom template impor Excel identitas siswa. `kelas` & `nama` jadi kunci
 * pencocokan ke roster; sisanya mengisi rapor_student_profile.
 */
export const RAPOR_IMPORT_COLUMNS: ImportColumn[] = [
  { header: "Kelas", key: "kelas" },
  { header: "Nama", key: "nama" },
  ...STUDENT_IDENTITY_FIELDS.map((f) => ({
    header: f.label,
    key: f.key,
    ...(f.type === "date" ? { type: "date" as const } : {}),
  })),
];
