export type ImportSource = "csv" | "docx" | "pdf";

/** Jenis soal yang dikenali importer (selaras enum DB `jenis_soal`). */
export type ParsedJenis =
  | "pilihan_ganda"
  | "ganda_kompleks"
  | "essay"
  | "benar_salah"
  | "isian_singkat"
  | "menjodohkan";

export interface ParsedOption {
  key: string; // "A", "B", "C", ... (boleh > E untuk GK / menjodohkan)
  teks: string;
  /** URL gambar opsi (sudah diupload saat parse), bila ada. */
  gambar?: string | null;
  /** Diisi parser sesuai kunci; finalisasi tetap menghitung ulang. */
  is_correct?: boolean;
  /** Sisi kanan pasangan untuk jenis menjodohkan. */
  pasangan?: string | null;
  /**
   * Referensi transien ke gambar hasil ekstraksi dokumen (indeks dalam array
   * gambar) — diganti jadi `gambar` (URL) setelah upload. Tidak disimpan ke DB.
   */
  gambarRef?: number;
}

export interface ParsedQuestion {
  nomor: number | null;
  /** Jenis soal terdeteksi. Default `pilihan_ganda` bila tak ditentukan. */
  jenis?: ParsedJenis;
  teks_soal: string;
  /** URL gambar soal (sudah diupload saat parse), bila ada. */
  gambar?: string | null;
  options: ParsedOption[];
  /** Kunci tunggal (PG / benar-salah). */
  kunci: string | null;
  /** Kunci jamak (ganda kompleks) — daftar huruf opsi yang benar. */
  kunci_list?: string[];
  /** Alternatif jawaban untuk isian singkat. */
  jawaban?: string[];
  bobot: number | null;
  source?: ImportSource;
  /** Referensi transien ke gambar soal (lihat ParsedOption.gambarRef). */
  gambarRef?: number;
}

export interface ImportValidationError {
  nomor: number | null;
  errors: string[];
}

export interface PreviewRow extends ParsedQuestion {
  _index: number;
  _errors: string[];
  _warnings: string[];
}
