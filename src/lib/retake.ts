/**
 * Aturan "pengulangan ujian" — murni komputasi, tanpa DB, agar mudah diuji.
 *
 * Model data: satu sesi per siswa per ujian (constraint lama tetap). Selama
 * siswa mengulang, status sesi TETAP final dan jawaban/nilai di
 * student_answers + student_sessions.score TETAP milik percobaan TERBAIK;
 * jawaban percobaan baru ditulis ke tabel terpisah (student_retake_answers).
 * Saat percobaan baru dikumpulkan, nilainya dibandingkan dan hanya diganti
 * bila LEBIH TINGGI. Akibatnya rekap/monitor/ekspor tidak pernah melihat
 * nilai turun, termasuk bila siswa meninggalkan percobaan di tengah jalan.
 */

export const RETAKE_DEFAULT_THRESHOLD = 75;
export const RETAKE_MAX_LIMIT = 5;

const FINAL_STATUSES = new Set(["submitted", "time_expired", "exit_verified"]);

/** Nilai ulang_status saat percobaan ulang sedang berlangsung. */
export type RetakeStatus = "siap" | "berjalan";

export interface RetakeExamSettings {
  ulang_aktif?: boolean | null;
  ulang_batas_nilai?: number | null;
  ulang_maks?: number | null;
  tipe_ujian?: string | null;
  waktu_selesai: string;
  /** Ujian memuat soal essay → nilai baru final setelah dikoreksi guru, jadi
   *  percobaan ulang tidak bisa dibandingkan otomatis. */
  has_essay?: boolean;
}

export interface RetakeSessionState {
  status: string;
  score: number | string | null | undefined;
  percobaan_ke?: number | null;
  ulang_status?: string | null;
}

export type RetakeIneligibleReason =
  | "disabled"
  | "external"
  | "has_essay"
  | "not_finished"
  | "retake_active"
  | "score_pending"
  | "passed"
  | "limit_reached"
  | "time_over";

export interface RetakeEligibility {
  eligible: boolean;
  reason?: RetakeIneligibleReason;
  threshold: number;
  maxRetakes: number;
  retakesUsed: number;
  retakesLeft: number;
}

export function normalizeRetakeSettings(exam: Pick<RetakeExamSettings, "ulang_aktif" | "ulang_batas_nilai" | "ulang_maks">) {
  const rawThreshold = Number(exam.ulang_batas_nilai);
  const threshold = Number.isFinite(rawThreshold) && exam.ulang_batas_nilai !== null
    ? Math.max(0, Math.min(100, Math.round(rawThreshold)))
    : RETAKE_DEFAULT_THRESHOLD;
  const rawMax = Number(exam.ulang_maks);
  const maxRetakes = Number.isFinite(rawMax) && exam.ulang_maks !== null
    ? Math.max(1, Math.min(RETAKE_MAX_LIMIT, Math.round(rawMax)))
    : 1;
  return { enabled: exam.ulang_aktif === true, threshold, maxRetakes };
}

export function isRetakeActive(session: Pick<RetakeSessionState, "ulang_status">): boolean {
  return session.ulang_status === "siap" || session.ulang_status === "berjalan";
}

function toScore(value: RetakeSessionState["score"]): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function getRetakeEligibility(
  exam: RetakeExamSettings,
  session: RetakeSessionState,
  nowMs: number
): RetakeEligibility {
  const { enabled, threshold, maxRetakes } = normalizeRetakeSettings(exam);
  const attempt = Math.max(1, Number(session.percobaan_ke) || 1);
  const retakesUsed = attempt - 1;
  const retakesLeft = Math.max(0, maxRetakes - retakesUsed);
  const base = { threshold, maxRetakes, retakesUsed, retakesLeft };
  const no = (reason: RetakeIneligibleReason): RetakeEligibility => ({ eligible: false, reason, ...base });

  if (!enabled) return no("disabled");
  if (exam.tipe_ujian === "external") return no("external");
  if (exam.has_essay) return no("has_essay");
  if (!FINAL_STATUSES.has(session.status)) return no("not_finished");
  if (isRetakeActive(session)) return no("retake_active");
  const score = toScore(session.score);
  if (score === null) return no("score_pending");
  if (score >= threshold) return no("passed");
  if (retakesLeft <= 0) return no("limit_reached");
  if (nowMs >= new Date(exam.waktu_selesai).getTime()) return no("time_over");
  return { eligible: true, ...base };
}

/** Pesan untuk siswa kenapa tidak bisa mengulang (null = tak perlu ditampilkan). */
export function retakeReasonMessage(reason: RetakeIneligibleReason | undefined, threshold: number): string | null {
  switch (reason) {
    case "has_essay":
      return "Ujian ini memuat soal essay yang dinilai guru, jadi tidak bisa diulang otomatis.";
    case "score_pending":
      return "Nilai Anda belum final (menunggu koreksi guru), jadi belum bisa mengulang.";
    case "passed":
      return `Nilai Anda sudah mencapai batas ${threshold}, tidak perlu mengulang.`;
    case "limit_reached":
      return "Kesempatan mengulang ujian sudah habis. Nilai tertinggi Anda yang disimpan.";
    case "time_over":
      return "Waktu ujian sudah berakhir, ujian tidak bisa diulang lagi.";
    case "retake_active":
      return "Percobaan ulang sedang berlangsung.";
    default:
      return null;
  }
}

/**
 * Tentukan nilai yang disimpan setelah sebuah percobaan ulang selesai: nilai
 * TERTINGGI yang menang. Nilai percobaan yang belum final (null, mis. masih
 * ada essay belum dinilai) tidak pernah menggantikan nilai yang sudah ada.
 * Seri → pertahankan yang lama (tak perlu menukar jawaban).
 */
export function pickBestScore(
  currentBest: number | string | null | undefined,
  attemptScore: number | string | null | undefined
): { useAttempt: boolean; score: number | null } {
  const best = toScore(currentBest);
  const attempt = toScore(attemptScore);
  if (attempt === null) return { useAttempt: false, score: best };
  if (best === null || attempt > best) return { useAttempt: true, score: attempt };
  return { useAttempt: false, score: best };
}
