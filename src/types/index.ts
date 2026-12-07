// Tipe data inti untuk Ujian CBT
// Disesuaikan dengan enum PostgreSQL di Supabase schema

// === ENUMS ===

export type UserRole = "admin" | "teacher" | "super_admin" | "teacher_solo";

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
export type InstitutionPlan = "gratis" | "basic" | "pro" | "institusi" | "guru";

/** Jenis tenant: sekolah (admin + banyak guru) atau guru mandiri (individual). */
export type InstitutionType = "school" | "individual";

export interface Institution {
  id: string;
  nama: string;
  slug: string | null;
  logo_url: string | null;
  status: InstitutionStatus;
  plan: InstitutionPlan;
  /** Sekolah (default) atau guru mandiri (individual). Kolom additive. */
  institution_type?: InstitutionType;
  trial_ends_at: string | null;
  /** Masa aktif paket berbayar. null = tanpa kedaluwarsa (mis. founding). */
  plan_expires_at?: string | null;
  max_concurrent_students: number;
  /** Override kuota peserta (super admin). null = ikut preset paket. */
  max_students_override?: number | null;
  founding: boolean;
  created_at: string;
  updated_at: string;
}

/** Status permintaan langganan dari sekolah (alur pembayaran manual). */
export type SubscriptionRequestStatus = "pending" | "approved" | "rejected" | "canceled" | "expired";

/**
 * Permintaan langganan yang diajukan admin sekolah lewat /admin/langganan.
 * Super admin meninjau & mengaktifkan paket dari konsol (pembayaran manual + WA).
 */
export interface SubscriptionRequest {
  id: string;
  institution_id: string;
  plan: InstitutionPlan;
  duration_months: number;
  /** Snapshot nominal (Rupiah) saat permintaan dibuat. */
  amount: number;
  method: string | null;
  proof_url: string | null;
  note: string | null;
  status: SubscriptionRequestStatus;
  requested_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  /** Pembayaran otomatis (mis. Mayar). Kolom additive — undefined bila belum dimigrasi/manual. */
  payment_provider?: string | null;
  payment_method?: string | null;
  payment_channel?: string | null;
  payment_no?: string | null;
  payment_qr?: string | null;
  payment_expired_at?: string | null;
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
  /** URL publik foto profil (kolom additive; undefined bila belum dimigrasi). */
  avatar_url?: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Jenis notifikasi in-app (menentukan ikon & pengelompokan di panel). */
export type NotificationType = "account" | "exam_access" | "exam_reminder" | "system" | "message";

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

/** Pengumuman platform (banner dari super admin). */
export interface PlatformAnnouncement {
  id: string;
  judul: string;
  isi: string;
  level: "info" | "warning";
  target: "all" | "admin" | "teacher";
  aktif: boolean;
  expires_at: string | null;
  created_at: string;
}

/** Kategori/jenis penilaian sebuah ujian. */
export type ExamCategory = "ulangan_harian" | "sts" | "sas" | "remedial";

export const EXAM_CATEGORY_LABELS: Record<ExamCategory, { short: string; full: string }> = {
  ulangan_harian: { short: "UH", full: "Ulangan Harian" },
  sts: { short: "STS", full: "Sumatif Tengah Semester" },
  sas: { short: "SAS", full: "Sumatif Akhir Semester" },
  remedial: { short: "REM", full: "Remedial" },
};

/** Daftar kategori sah (urut tampil) — dipakai filter, form, & aksi massal/duplikat. */
export const EXAM_CATEGORIES: ExamCategory[] = ["ulangan_harian", "sts", "sas", "remedial"];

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
  /**
   * Mode "durasi per siswa" (menit). Terisi → jam mulai–selesai menjadi jendela
   * untuk MULAI dan tiap siswa dapat durasi penuh sejak ia mulai. null/undefined
   * = semua siswa berhenti di waktu_selesai (perilaku lama).
   */
  durasi_per_siswa?: number | null;
  proctor_pin?: string;
  allowed_extensions?: string[]; // Array of extension IDs
  acak_soal: boolean;
  acak_opsi: boolean;
  peserta_mode?: "bebas" | "roster"; // E2: 'bebas' (default) atau wajib cocok roster
  kkm?: number; // Kriteria Ketuntasan Minimal (0-100, default 75)
  kategori?: ExamCategory; // jenis penilaian: UH / STS / SAS / Remedial (default UH)
  archived_at?: string | null; // waktu diarsipkan; null/undefined = aktif
  aktif?: boolean; // false = dinonaktifkan pengajar (siswa diblokir); default/undefined = aktif
  allow_minigame?: boolean; // izinkan minigame di layar tunggu (default false)
  tampilkan_skor?: boolean; // tampilkan skor ke siswa di halaman selesai (default true; undefined = tampil)
  soal_per_halaman?: number; // berapa soal ditampilkan sekaligus per halaman saat ujian (default 1)
  ulang_aktif?: boolean; // izinkan siswa mengulang ujian bila nilai < ulang_batas_nilai (default false)
  ulang_batas_nilai?: number; // batas nilai untuk boleh mengulang (0–100, default 75)
  ulang_maks?: number; // maksimal berapa kali boleh mengulang (1–5, default 1)
  folder_id?: string | null; // folder ujian sekolah (mis. "ASAS 2026"); null = tanpa folder
  created_at: string;
  updated_at: string;
}

/** Folder ujian per sekolah, dibuat admin dan terlihat semua guru sekolah itu. */
export interface ExamFolder {
  id: string;
  nama: string;
  created_at: string;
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
  /** Gabung ke halaman soal sebelumnya saat ujian (tata letak saja, tanpa banner "saling berkaitan"). */
  gabung_halaman_sebelumnya?: boolean;
  /** Bobot diatur sendiri oleh guru; "Set Total 100" tidak mengubahnya. */
  bobot_manual?: boolean;
  /** Tetap di nomor aslinya saat soal diacak. */
  kunci_nomor?: boolean;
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
  /** Saat siswa pertama membuka soal / memulai percobaan ulang (kolom additive). */
  waktu_mulai_pengerjaan?: string | null;
  waktu_selesai_pengerjaan: string | null;
  status: StudentStatus;
  score: number | null;
  /** Percobaan yang sedang/terakhir dikerjakan (1 = pertama). */
  percobaan_ke?: number;
  /** null = tidak sedang mengulang; 'siap'/'berjalan' = percobaan ulang aktif. */
  ulang_status?: "siap" | "berjalan" | null;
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

// === CHAT (pesan antar-stakeholder) ===

export type ConversationKind = "dm" | "broadcast";

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  body: string;
  created_at: string;
  /** true bila pesan sudah dihapus (body dikosongkan; UI tampilkan placeholder). */
  deleted?: boolean;
}

/** Ringkasan percakapan untuk daftar (sisi kiri panel pesan). */
export interface ConversationSummary {
  id: string;
  jenis: ConversationKind;
  /** Nama lawan bicara (DM) atau judul (broadcast/grup). */
  title: string;
  /** Sub-label peran/sekolah lawan bicara, mis. "Guru · SRMA 14". */
  subtitle: string | null;
  lastMessage: string | null;
  lastAt: string | null;
  unread: number;
}

/** Kandidat lawan chat untuk memulai percakapan baru. */
export interface ChatContact {
  profile_id: string;
  full_name: string;
  role: UserRole;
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
  /** Logo sekolah di layar ujian; null bila paket tidak mencakup logo. */
  schoolLogoUrl?: string | null;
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
    /** Terisi saat siswa sedang mengerjakan percobaan ULANG (bukan percobaan pertama). */
    retake?: { attempt: number; maxAttempts: number };
  };
  exam: {
    id: string;
    mapel: string;
    waktu_mulai: string;
    /** Batas waktu SISWA INI: waktu_selesai ujian, atau (mode durasi per siswa) waktu mulai siswa + durasi. */
    waktu_selesai: string;
    /** Patokan "tombol selesai muncul setelah N menit" (jam mulai ujian / waktu mulai siswa). */
    mulai_pengerjaan?: string;
    /** Menit per siswa bila mode durasi per siswa aktif; null = mode default. */
    durasi_per_siswa?: number | null;
    durasi_minimal_tombol_selesai: number;
    tipe_ujian: ExamType;
    link_eksternal?: string | null;
    allowed_extensions?: string[];
    acak_soal: boolean;
    acak_opsi: boolean;
    soal_per_halaman: number;
  };
  questions: ExamQuestion[];
  /** Jawaban yang sudah disimpan sebelumnya: question_id -> jawaban (bisa string, array, dll) */
  savedAnswers: Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */>;
  /** Set question_id yang ditandai ragu-ragu */
  doubtedQuestions: string[];
  /** Waktu server saat payload di-generate (ISO string) */
  serverTime: string;
}
