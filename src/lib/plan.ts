// Entitlement / batas paket per institusi. Dihitung on-the-fly (tanpa cron):
// trial yang lewat otomatis dianggap turun ke "gratis".

import type { Institution, InstitutionPlan } from "@/types";

export interface PlanLimits {
  maxConcurrentStudents: number;
  canImport: boolean;
  canRandomize: boolean;
  canAnalytics: boolean;
  canAllExtensions: boolean;
  /** Total soal tersimpan sekolah (semua ujian & bank soal, termasuk arsip). null = tak terbatas. */
  questionLimit: number | null;
  teacherLimit: number | null;
  /** Maks ujian "aktif" (belum selesai & tidak diarsipkan). null = tak terbatas. */
  maxActiveExams: number | null;
  /** Durasi maksimal jendela waktu ujian (waktu_selesai - waktu_mulai), dalam jam. null = tak terbatas. */
  maxExamDurationHours: number | null;
  /** Maks ujian baru yang boleh dibuat dalam 7 hari terakhir. null = tak terbatas. */
  maxNewExamsPerWeek: number | null;
  /** Ekspor hasil ke PDF & Word (CSV/Excel selalu tersedia untuk semua paket). */
  canExportDocs: boolean;
  /** Roster peserta, KKM, & remedial (mode peserta 'roster' + KKM custom). */
  canRoster: boolean;
  /** Berbagi ujian & beri akses edit antar guru. */
  canShareExam: boolean;
  /** Minigame di layar ruang tunggu. */
  canMinigame: boolean;
  /** Logo sekolah di menu aplikasi dan layar ujian (white-label). */
  canSchoolLogo: boolean;
}

export const PLAN_LIMITS: Record<InstitutionPlan, PlanLimits> = {
  gratis: { maxConcurrentStudents: 20, canImport: false, canRandomize: false, canAnalytics: false, canAllExtensions: false, questionLimit: 50, teacherLimit: 1, maxActiveExams: 1, maxExamDurationHours: 24, maxNewExamsPerWeek: 1, canExportDocs: false, canRoster: false, canShareExam: false, canMinigame: false, canSchoolLogo: false },
  basic: { maxConcurrentStudents: 150, canImport: true, canRandomize: true, canAnalytics: false, canAllExtensions: false, questionLimit: 1000, teacherLimit: 5, maxActiveExams: null, maxExamDurationHours: null, maxNewExamsPerWeek: null, canExportDocs: true, canRoster: true, canShareExam: false, canMinigame: false, canSchoolLogo: false },
  pro: { maxConcurrentStudents: 500, canImport: true, canRandomize: true, canAnalytics: true, canAllExtensions: true, questionLimit: null, teacherLimit: null, maxActiveExams: null, maxExamDurationHours: null, maxNewExamsPerWeek: null, canExportDocs: true, canRoster: true, canShareExam: true, canMinigame: true, canSchoolLogo: true },
  institusi: { maxConcurrentStudents: 1000, canImport: true, canRandomize: true, canAnalytics: true, canAllExtensions: true, questionLimit: null, teacherLimit: null, maxActiveExams: null, maxExamDurationHours: null, maxNewExamsPerWeek: null, canExportDocs: true, canRoster: true, canShareExam: true, canMinigame: true, canSchoolLogo: true },
  // Paket khusus guru mandiri (1 guru): fitur lengkap, kuota se-kelas, tanpa berbagi antar-guru.
  guru: { maxConcurrentStudents: 50, canImport: true, canRandomize: true, canAnalytics: true, canAllExtensions: true, questionLimit: null, teacherLimit: 1, maxActiveExams: null, maxExamDurationHours: null, maxNewExamsPerWeek: null, canExportDocs: true, canRoster: true, canShareExam: false, canMinigame: true, canSchoolLogo: false },
};

export interface EffectivePlan {
  plan: InstitutionPlan;
  /** true bila sedang dalam masa trial Pro */
  isTrial: boolean;
  /** sisa hari trial (0 jika bukan/sudah habis) */
  trialDaysLeft: number;
  /** Kapan paket berbayar berakhir (null = tanpa kedaluwarsa). */
  planExpiresAt: string | null;
  /** Sisa hari masa aktif paket berbayar (0 bila tanpa kedaluwarsa/lewat). */
  planDaysLeft: number;
  limits: PlanLimits;
  /** label ramah untuk UI */
  label: string;
}

type InstitutionLike = Pick<
  Institution,
  "plan" | "status" | "trial_ends_at" | "founding" | "max_concurrent_students"
> & { max_students_override?: number | null; plan_expires_at?: string | null; institution_type?: Institution["institution_type"] };

/** Kuota konkuren maksimum yang realistis secara fisik (lab/laptop), dipakai sebagai
 *  batas atas untuk founding & override super admin — bukan angka "unlimited" literal. */
const MAX_REALISTIC_CONCURRENT_STUDENTS = 10_000;

/**
 * Menentukan entitlement efektif sebuah institusi.
 * - founding → Institusi (kuota besar), cap dari kolom institusi, dibatasi angka realistis.
 * - status 'active' (berbayar) → pakai plan tersimpan.
 * - status 'trial' & belum lewat → Pro (trial).
 * - trial lewat / status lain → Gratis.
 */
export function getEffectivePlan(inst: InstitutionLike): EffectivePlan {
  const now = Date.now();

  if (inst.founding) {
    const cap = Math.min(inst.max_concurrent_students || PLAN_LIMITS.institusi.maxConcurrentStudents, MAX_REALISTIC_CONCURRENT_STUDENTS);
    return {
      plan: "institusi",
      isTrial: false,
      trialDaysLeft: 0,
      planExpiresAt: null,
      planDaysLeft: 0,
      limits: { ...PLAN_LIMITS.institusi, maxConcurrentStudents: cap },
      label: "Founding",
    };
  }

  const trialEnd = inst.trial_ends_at ? new Date(inst.trial_ends_at).getTime() : 0;
  const trialActive = inst.status === "trial" && trialEnd > now;

  // Override kuota peserta (super admin) menimpa preset paket bila terisi.
  const override = inst.max_students_override && inst.max_students_override > 0 ? inst.max_students_override : null;
  const withOverride = (lim: PlanLimits): PlanLimits =>
    override ? { ...lim, maxConcurrentStudents: override } : lim;

  if (inst.status === "active") {
    // Berbayar (langganan manual): hormati plan tersimpan selama masa aktif.
    const planExp = inst.plan_expires_at ? new Date(inst.plan_expires_at).getTime() : null;
    if (planExp !== null && planExp <= now) {
      // Masa aktif habis → turun ke Gratis (on-the-fly), undang perpanjang.
      return { plan: "gratis", isTrial: false, trialDaysLeft: 0, planExpiresAt: inst.plan_expires_at ?? null, planDaysLeft: 0, limits: withOverride(PLAN_LIMITS.gratis), label: "Paket berakhir — perpanjang" };
    }
    const planDaysLeft = planExp !== null ? Math.max(0, Math.ceil((planExp - now) / 86400000)) : 0;
    return { plan: inst.plan, isTrial: false, trialDaysLeft: 0, planExpiresAt: inst.plan_expires_at ?? null, planDaysLeft, limits: withOverride(PLAN_LIMITS[inst.plan] ?? PLAN_LIMITS.gratis), label: planLabel(inst.plan) };
  }

  if (trialActive) {
    const daysLeft = Math.max(0, Math.ceil((trialEnd - now) / 86400000));
    // Guru mandiri di-trial paket "Guru"; sekolah di-trial "Pro".
    const isIndividual = inst.institution_type === "individual";
    const trialPlan: InstitutionPlan = isIndividual ? "guru" : "pro";
    return { plan: trialPlan, isTrial: true, trialDaysLeft: daysLeft, planExpiresAt: null, planDaysLeft: 0, limits: withOverride(PLAN_LIMITS[trialPlan]), label: `Trial ${planLabel(trialPlan)} (${daysLeft} hari lagi)` };
  }

  // Trial habis atau status non-aktif → Gratis.
  return { plan: "gratis", isTrial: false, trialDaysLeft: 0, planExpiresAt: null, planDaysLeft: 0, limits: withOverride(PLAN_LIMITS.gratis), label: "Gratis" };
}

export function planLabel(p: InstitutionPlan): string {
  return { gratis: "Gratis", basic: "Basic", pro: "Pro", institusi: "Institusi", guru: "Guru" }[p] ?? "Gratis";
}

/** true bila menambah `adding` ke `used` melewati batas (`limit` null = tak terbatas). */
export function exceedsLimit(used: number, adding: number, limit: number | null): boolean {
  return limit != null && used + adding > limit;
}

/** Pesan penolakan saat kuota akun guru paket sudah penuh. */
export function teacherQuotaMessage(planLabel: string, used: number, limit: number): string {
  return `Kuota akun guru paket ${planLabel} sudah penuh (${used} dari ${limit}). Upgrade paket di menu Langganan, atau suspend guru yang sudah tidak aktif.`;
}

/** Pesan penolakan saat kuota soal paket tidak cukup untuk `adding` soal baru. */
export function questionQuotaMessage(planLabel: string, used: number, limit: number, adding: number): string {
  const sisa = Math.max(0, limit - used);
  const fmt = (n: number) => n.toLocaleString("id-ID");
  const head =
    adding > 1
      ? `Butuh ${fmt(adding)} soal, tapi sisa kuota soal paket ${planLabel} tinggal ${fmt(sisa)} (terpakai ${fmt(used)} dari ${fmt(limit)}).`
      : `Kuota soal paket ${planLabel} sudah penuh (${fmt(used)} dari ${fmt(limit)}).`;
  return `${head} Hapus ujian/soal lama yang tidak dipakai, atau upgrade paket di menu Langganan.`;
}
