// Helper server-side untuk membaca entitlement/batas paket sebuah institusi.
// Memisahkan I/O (baca tabel institutions) dari logika murni di plan.ts agar
// gating bisa dipanggil dari mana saja (server action, route handler) konsisten.

import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getEffectivePlan, PLAN_LIMITS, type EffectivePlan, type PlanLimits } from "@/lib/plan";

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
