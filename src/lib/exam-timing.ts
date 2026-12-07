/**
 * Batas waktu pengerjaan per siswa — murni komputasi (tanpa DB), dipakai di
 * server (cek waktu habis, simpan jawaban, login ulang) dan di klien (timer,
 * Live Monitor) agar aturannya sama persis di semua tempat.
 *
 * Dua mode:
 * - Default (durasi_per_siswa kosong): semua siswa berhenti di `waktu_selesai`.
 *   Siswa yang telat masuk kehilangan waktu.
 * - Durasi per siswa (durasi_per_siswa = N menit): jam `waktu_mulai`–
 *   `waktu_selesai` menjadi JENDELA MULAI. Tiap siswa dapat N menit penuh sejak
 *   ia mulai (mulai 10.20, durasi 60 → selesai 11.20). Setelah `waktu_selesai`
 *   tidak ada siswa baru yang bisa mulai, jadi ujian paling lambat berakhir di
 *   `waktu_selesai + N`.
 */

/** Batas atas durasi per siswa (menit) — 24 jam, sekadar pagar data. */
export const MAX_DURASI_PER_SISWA = 24 * 60;

export interface ExamTimingFields {
  waktu_mulai: string;
  waktu_selesai: string;
  /** Menit per siswa; null/undefined/0 = mode default (semua berhenti di waktu_selesai). */
  durasi_per_siswa?: number | string | null;
}

export interface SessionTimingFields {
  status: string;
  ulang_status?: string | null;
  waktu_login?: string | null;
  /** Saat siswa pertama membuka soal (atau mulai percobaan ulang). */
  waktu_mulai_pengerjaan?: string | null;
}

/** Durasi per siswa yang sah (bilangan bulat 1..MAX) atau null bila mode default. */
export function normalizeDurasiPerSiswa(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(n, MAX_DURASI_PER_SISWA);
}

export function isPerStudentTiming(exam: Pick<ExamTimingFields, "durasi_per_siswa">): boolean {
  return normalizeDurasiPerSiswa(exam.durasi_per_siswa) !== null;
}

/**
 * Sudahkah siswa mulai mengerjakan? Percobaan ulang: 'berjalan' = sudah dibuka,
 * 'siap' = baru akan dimulai. Percobaan pertama: status selain 'login'.
 */
export function hasSessionStarted(session: SessionTimingFields): boolean {
  if (session.ulang_status === "siap") return false;
  if (session.ulang_status === "berjalan") return true;
  return session.status !== "login";
}

function parseMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Waktu mulai efektif siswa (ms), dijepit ke jendela [waktu_mulai, waktu_selesai]:
 * siswa yang masuk lebih awal tetap dihitung dari waktu_mulai, dan jeda jaringan
 * yang membuat waktu mulai tercatat lewat sedikit dari waktu_selesai tidak
 * memperpanjang ujian melewati waktu_selesai + durasi.
 *
 * Belum mulai: dihitung "mulai sekarang" selama jendela masih buka. Lewat
 * jendela → null (tidak bisa mulai), kecuali sesi 'login' yang sudah lolos
 * gerbang login sebelum jendela tutup (halaman soal baru terbuka sesudahnya):
 * dihitung dari waktu login.
 */
export function getSessionStartMs(
  exam: ExamTimingFields,
  session: SessionTimingFields | null | undefined,
  nowMs: number
): number | null {
  const windowStart = parseMs(exam.waktu_mulai) ?? nowMs;
  const windowEnd = parseMs(exam.waktu_selesai) ?? nowMs;
  const clamp = (ms: number) => Math.min(Math.max(ms, windowStart), windowEnd);

  if (session && hasSessionStarted(session)) {
    const recorded = parseMs(session.waktu_mulai_pengerjaan) ?? parseMs(session.waktu_login);
    return clamp(recorded ?? nowMs);
  }
  if (nowMs <= windowEnd) return clamp(nowMs);
  if (session && session.status === "login" && !session.ulang_status) {
    const login = parseMs(session.waktu_login);
    if (login !== null && login <= windowEnd) return clamp(login);
  }
  return null;
}

/**
 * Batas waktu pengerjaan siswa ini (ms). Mode default → waktu_selesai.
 * Mode durasi per siswa → mulai efektif + durasi; siswa yang belum mulai
 * setelah jendela tutup mendapat waktu_selesai (= sudah habis).
 */
export function getSessionDeadlineMs(
  exam: ExamTimingFields,
  session: SessionTimingFields | null | undefined,
  nowMs: number = Date.now()
): number {
  const end = parseMs(exam.waktu_selesai) ?? nowMs;
  const durasi = normalizeDurasiPerSiswa(exam.durasi_per_siswa);
  if (durasi === null) return end;
  const start = getSessionStartMs(exam, session, nowMs);
  if (start === null) return end;
  return start + durasi * 60_000;
}

export function getSessionDeadlineIso(
  exam: ExamTimingFields,
  session: SessionTimingFields | null | undefined,
  nowMs: number = Date.now()
): string {
  return new Date(getSessionDeadlineMs(exam, session, nowMs)).toISOString();
}

/**
 * Kapan ujian benar-benar selesai untuk semua siswa: waktu_selesai (default)
 * atau waktu_selesai + durasi per siswa (siswa terakhir yang mulai tepat di
 * batas masih mengerjakan).
 */
export function getExamEffectiveEndMs(exam: ExamTimingFields): number {
  const end = parseMs(exam.waktu_selesai) ?? Date.now();
  const durasi = normalizeDurasiPerSiswa(exam.durasi_per_siswa);
  return durasi === null ? end : end + durasi * 60_000;
}

/**
 * Patokan "tombol selesai muncul setelah N menit": waktu_mulai ujian (default)
 * atau waktu mulai siswa itu sendiri (mode durasi per siswa).
 */
export function getMinimumDurationAnchorMs(
  exam: ExamTimingFields,
  session: SessionTimingFields | null | undefined,
  nowMs: number = Date.now()
): number {
  const examStart = parseMs(exam.waktu_mulai) ?? nowMs;
  if (!isPerStudentTiming(exam)) return examStart;
  return getSessionStartMs(exam, session, nowMs) ?? examStart;
}
