// Helper server-side untuk membaca entitlement/batas paket sebuah institusi.
// Memisahkan I/O (baca tabel institutions) dari logika murni di plan.ts agar
// gating bisa dipanggil dari mana saja (server action, route handler) konsisten.

import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import {
  exceedsLimit,
  getEffectivePlan,
  PLAN_LIMITS,
  questionQuotaMessage,
  teacherQuotaMessage,
  type EffectivePlan,
  type PlanLimits,
} from "@/lib/plan";

type Svc = ReturnType<typeof createServiceClient>;

/** Entitlement efektif sebuah institusi (by id). null bila institusi tak ada. */
export async function getEntitlementsFor(
  institutionId: string | null | undefined
): Promise<EffectivePlan | null> {
  if (!institutionId) return null;
  const svc = createServiceClient();
  const { data: inst } = await svc
    // select * agar defensif: kolom plan_expires_at boleh belum dimigrasi
    // (getEffectivePlan menganggap undefined = tanpa kedaluwarsa).
    .from("institutions")
    .select("*")
    .eq("id", institutionId)
    .maybeSingle();
  if (!inst) return null;
  return getEffectivePlan(inst as Parameters<typeof getEffectivePlan>[0]);
}

/** Limit paket efektif untuk institusi (by id). Default ke paket gratis bila tak ada. */
export async function getLimitsFor(
  institutionId: string | null | undefined
): Promise<PlanLimits> {
  const eff = await getEntitlementsFor(institutionId);
  if (eff) return eff.limits;
  // Fail-closed: tanpa institusi → batas paling ketat (gratis).
  return PLAN_LIMITS.gratis;
}

export interface MyEntitlements {
  session: NonNullable<Awaited<ReturnType<typeof getActiveUser>>>;
  plan: EffectivePlan;
}

/**
 * Entitlement institusi milik user yang sedang login. null bila belum login /
 * belum terhubung ke institusi (caller memperlakukan ini sebagai akses ditolak).
 */
export async function getMyEntitlements(): Promise<MyEntitlements | null> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return null;
  const plan = await getEntitlementsFor(session.profile.institution_id);
  if (!plan) return null;
  return { session, plan };
}

/** Jumlah akun guru AKTIF di sebuah institusi (hitung saja). null bila gagal dihitung. */
export async function countActiveTeachers(institutionId: string, svc: Svc = createServiceClient()): Promise<number | null> {
  const { count, error } = await svc
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("institution_id", institutionId)
    .eq("role", "teacher")
    .eq("status", "active");
  if (error) {
    console.error("Gagal menghitung guru aktif:", error);
    return null;
  }
  return count ?? 0;
}

/**
 * Cek kuota akun guru sebelum SATU guru lagi diaktifkan. Mengembalikan pesan
 * penolakan bila paket sudah penuh, null bila boleh. Fail-open bila hitungan
 * gagal: gangguan sesaat tidak boleh menghalangi admin.
 */
export async function teacherQuotaError(institutionId: string | null | undefined): Promise<string | null> {
  if (!institutionId) return null;
  const plan = await getEntitlementsFor(institutionId);
  const limits = plan?.limits ?? PLAN_LIMITS.gratis;
  if (limits.teacherLimit == null) return null;
  const used = await countActiveTeachers(institutionId);
  if (used == null || !exceedsLimit(used, 1, limits.teacherLimit)) return null;
  return teacherQuotaMessage(plan?.label ?? "Gratis", used, limits.teacherLimit);
}

/**
 * Total soal tersimpan milik sebuah institusi (semua ujian, termasuk bank soal
 * & arsip), dihitung di database lewat join ke exams. null bila gagal dihitung.
 */
export async function countSchoolQuestions(institutionId: string, svc: Svc = createServiceClient()): Promise<number | null> {
  const { count, error } = await svc
    .from("questions")
    .select("id, exams!inner(institution_id)", { count: "exact", head: true })
    .eq("exams.institution_id", institutionId);
  if (error) {
    console.error("Gagal menghitung soal sekolah:", error);
    return null;
  }
  return count ?? 0;
}

/**
 * Cek kuota soal paket sebelum menambah `adding` soal ke institusi. Mengembalikan
 * pesan penolakan bila melewati batas, null bila boleh. Fail-open bila hitungan
 * gagal (gangguan sesaat tidak boleh menghalangi guru menyusun soal).
 */
export async function questionQuotaError(
  institutionId: string | null | undefined,
  adding: number
): Promise<string | null> {
  if (!institutionId || adding <= 0) return null;
  const plan = await getEntitlementsFor(institutionId);
  const limits = plan?.limits ?? PLAN_LIMITS.gratis;
  if (limits.questionLimit == null) return null;
  const used = await countSchoolQuestions(institutionId);
  if (used == null || !exceedsLimit(used, adding, limits.questionLimit)) return null;
  return questionQuotaMessage(plan?.label ?? "Gratis", used, limits.questionLimit, adding);
}
