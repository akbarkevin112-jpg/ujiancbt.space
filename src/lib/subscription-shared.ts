// Helper langganan yang dipakai bersama server action (subscription.ts, ipaymu.ts).
// Modul biasa (BUKAN "use server") agar boleh mengekspor fungsi/konstanta non-async.

import { getActiveUser, isTenantManager } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import type { InstitutionPlan } from "@/types";

export const VALID_PAID_PLANS: InstitutionPlan[] = ["basic", "pro", "institusi"];
export const VALID_SOLO_PLANS: InstitutionPlan[] = ["guru"];

/** Paket yang boleh diajukan menurut jenis tenant. */
export function validPlansFor(type: "school" | "individual"): InstitutionPlan[] {
  return type === "individual" ? VALID_SOLO_PLANS : VALID_PAID_PLANS;
}

export type TenantGuard =
  | { ok: true; userId: string; institutionId: string; name: string; institutionType: "school" | "individual" }
  | { ok: false; error: string };

/**
 * Guard pengelola tenant (admin sekolah / guru mandiri) + tentukan jenis tenant.
 * institution_type dibaca defensif (kolom mungkin belum dimigrasi → anggap 'school').
 */
export async function requireTenantManager(): Promise<TenantGuard> {
  const session = await getActiveUser();
  if (!session) return { ok: false, error: "Akses ditolak." };
  if (!isTenantManager(session.profile.role))
    return { ok: false, error: "Hanya admin sekolah atau guru mandiri yang dapat mengelola langganan." };
  const institutionId = session.profile.institution_id;
  if (!institutionId) return { ok: false, error: "Akun belum terhubung ke institusi." };

  let institutionType: "school" | "individual" = "school";
  const svc = createServiceClient();
  const { data } = await svc.from("institutions").select("institution_type").eq("id", institutionId).maybeSingle();
  if (data && (data as { institution_type?: string }).institution_type === "individual") institutionType = "individual";

  return { ok: true, userId: session.user.id, institutionId, name: session.profile.full_name ?? "Pengguna", institutionType };
}
