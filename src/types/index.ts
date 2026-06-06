// Tipe data inti untuk Ujian CBT
// Disesuaikan dengan enum PostgreSQL di Supabase schema

// === ENUMS ===

export type UserRole = "admin" | "teacher" | "super_admin";

export type InstitutionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended"
  | "canceled"
  | "founding_free";

export type ProfileStatus = "pending" | "active" | "rejected" | "suspended";

export type ExamType = "internal" | "external";

export type StudentStatus =
  | "login"
  | "in_progress"
  | "submitted"
  | "time_expired"
  | "exit_verified";

export const STUDENT_STATUS_VALUES: StudentStatus[] = [
  "login",
  "in_progress",
  "submitted",
  "time_expired",
  "exit_verified",
];

export type QuestionType = "pilihan_ganda" | "ganda_kompleks" | "essay" | "benar_salah" | "isian_singkat" | "menjodohkan" | "matriks";

// === ENTITAS DATABASE ===

/** Sekolah / tenant pada arsitektur multi-tenant SaaS. */
export type InstitutionPlan = "gratis" | "basic" | "pro" | "institusi";

export interface Institution {
  id: string;
  nama: string;
  slug: string | null;
  logo_url: string | null;
  status: InstitutionStatus;
  plan: InstitutionPlan;
  trial_ends_at: string | null;
  max_concurrent_students: number;
  founding: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  role: UserRole;
  status: ProfileStatus;
  full_name: string;
  phone: string | null;
  /** Free-text dari registrasi guru (nama sekolah ketikan). Berbeda dari institution_id. */
  institution: string | null;
  /** FK ke institutions — tenant pemilik profil ini (multi-tenant). */
  institution_id: string | null;
  subject: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Jenis notifikasi in-app (menentukan ikon & pengelompokan di panel). */
export type NotificationType = "account" | "exam_access" | "exam_reminder" | "system";

/** Notifikasi in-app untuk seorang user (saat ini: guru terdaftar). */
export interface AppNotification {
  id: string;
  user_id: string;
  institution_id: string | null;
  type: NotificationType;
  title: string;
  body: string | null;
  /** Tautan dalam-aplikasi yang dibuka saat notif diklik (mis. /teacher/exams). */
  href: string | null;
  read_at: string | null;
  created_at: string;
}

/** Kategori/jenis penilaian sebuah ujian. */
export type ExamCategory = "ulangan_harian" | "sts" | "sas";

export const EXAM_CATEGORY_LABELS: Record<ExamCategory, { short: string; full: string }> = {
  ulangan_harian: { short: "UH", full: "Ulangan Harian" },
  sts: { short: "STS", full: "Sumatif Tengah Semester" },
  sas: { short: "SAS", full: "Sumatif Akhir Semester" },
};

/** Ringkasan sesi untuk Panel Pengawas (dikembalikan setelah PIN diverifikasi). */
export interface ProctorSessionInfo {
  nama: string;
  kelas: string;
  status: string;
  mapel: string;
  answered: number;
  total: number;
  waktuSelesai: string;
  serverTime: string;
}

export interface Exam {
  id: string;
  created_by: string | null;
  institution_id?: string | null;
  mapel: string;
  token: string;
  tipe_ujian: ExamType;
  link_eksternal: string | null;
  waktu_mulai: string;
  waktu_selesai: string;
  durasi_minimal_tombol_selesai: number; // menit
  proctor_pin?: string;
  allowed_extensions?: string[]; // Array of extension IDs
  acak_soal: boolean;
  acak_opsi: boolean;
  peserta_mode?: "bebas" | "roster"; // E2: 'bebas' (default) atau wajib cocok roster
  kkm?: number; // Kriteria Ketuntasan Minimal (0-100, default 75)
  kategori?: ExamCategory; // jenis penilaian: Ulangan Harian / STS / SAS (default UH)
  archived_at?: string | null; // waktu diarsipkan; null/undefined = aktif
  allow_minigame?: boolean; // izinkan minigame di layar tunggu (default false)
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  exam_id: string;
  jenis_soal: QuestionType;
  teks_soal: string;
  gambar: string | null;
  bobot: number;
  order_num: number;
  allowed_extensions?: string[] | null; // null = inherit from exam, [] = none, [...] = specific
  terikat_sebelumnya: boolean;
  created_at: string;
}

export interface Option {
  id: string;
  question_id: string;
  teks_pilihan: string;
  gambar: string | null;
  is_correct: boolean;
  created_at: string;
}

export interface StudentSession {
  id: string;
  exam_id: string;
  nama: string;
  kelas: string;
  waktu_login: string;
  waktu_selesai_pengerjaan: string | null;
  status: StudentStatus;
  score: number | null;
}

export interface StudentAnswer {
  id: string;
  session_id: string;
  question_id: string;
  option_id: string | null;
  jawaban_teks: string | null;
  jawaban_json: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ | null;
  nilai_diperoleh: number | null;
  is_doubt: boolean;
  waktu_dijawab: string;
}

// === TIPE TURUNAN (Safe for client) ===

/** Option tanpa kunci jawaban — aman dikirim ke browser siswa */
export type SafeOption = Omit<Option, "is_correct">;

/** Exam tanpa data sensitif — aman dikirim ke browser siswa */
export type SafeExam = Omit<Exam, "token" | "proctor_pin">;

/** Soal lengkap dengan opsi (tanpa kunci) untuk tampilan CBT */
export interface ExamQuestion extends Question {
  options: SafeOption[];
}

/** Soal lengkap dengan opsi (beserta kunci) untuk tampilan Admin/Guru */
export interface FullExamQuestion extends Question {
  options: Option[];
}

// === TIPE PAYLOAD UJIAN (untuk halaman CBT siswa) ===

/** Payload ujian lengkap yang aman dikirim ke browser siswa */
export interface ExamPayload {
  session: {
    id: string;
    nama: string;
    kelas: string;
    status: StudentStatus;
    /** Kunci tersimpan di server (persisten lintas reload/restart). */
    locked?: boolean;
    lockReason?: string | null;
    /** true bila sesi dibuka-ulang saat sudah in_progress (indikasi restart). */
    resumed?: boolean;
  };
  exam: {
    id: string;
    mapel: string;
    waktu_mulai: string;
    waktu_selesai: string;
    durasi_minimal_tombol_selesai: number;
    tipe_ujian: ExamType;
    link_eksternal?: string | null;
    allowed_extensions?: string[];
    acak_soal: boolean;
    acak_opsi: boolean;
  };
  questions: ExamQuestion[];
  /** Jawaban yang sudah disimpan sebelumnya: question_id -> jawaban (bisa string, array, dll) */
  savedAnswers: Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */>;
  /** Set question_id yang ditandai ragu-ragu */
  doubtedQuestions: string[];
  /** Waktu server saat payload di-generate (ISO string) */
  serverTime: string;
}
