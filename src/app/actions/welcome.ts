"use server";

import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getEntitlementsFor } from "@/lib/entitlements";
import type { UserRole } from "@/types";

export interface WelcomeState {
  show: boolean;
  role?: UserRole;
  name?: string;
  schoolName?: string;
  planLabel?: string;
  maxStudents?: number;
  isTrial?: boolean;
  trialDaysLeft?: number;
}

/** Status sambutan untuk user yang login. show=true bila belum pernah ditutup. */
export async function getWelcomeState(): Promise<WelcomeState> {
  const session = await getActiveUser();
  if (!session) return { show: false };

  const supabase = await createClient();
  let welcomed: string | null = null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("welcomed_at")
      .eq("id", session.user.id)
      .maybeSingle();
    if (error) return { show: false }; // kolom belum ada / error → jangan ganggu
    welcomed = (data as { welcomed_at?: string | null })?.welcomed_at ?? null;
  } catch {
    return { show: false };
  }
  if (welcomed) return { show: false };

  const eff = session.profile.institution_id
    ? await getEntitlementsFor(session.profile.institution_id)
    : null;

  let schoolName = session.profile.institution ?? "";
  if (session.profile.institution_id) {
    const { data: inst } = await supabase
      .from("institutions")
      .select("nama")
      .eq("id", session.profile.institution_id)
      .maybeSingle();
    if (inst?.nama) schoolName = inst.nama as string;
  }

  return {
    show: true,
    role: session.profile.role,
    name: session.profile.full_name,
    schoolName,
    planLabel: eff?.label ?? "Gratis",
    maxStudents: eff?.limits.maxConcurrentStudents,
    isTrial: eff?.isTrial,
    trialDaysLeft: eff?.trialDaysLeft,
  };
}

/** Tandai sambutan sudah dilihat (set welcomed_at). */
export async function dismissWelcome(): Promise<{ ok?: boolean }> {
  const session = await getActiveUser();
  if (!session) return {};
  try {
    const svc = createServiceClient();
    await svc.from("profiles").update({ welcomed_at: new Date().toISOString() }).eq("id", session.user.id);
  } catch {
    /* fail-open: kolom belum ada → abaikan */
  }
  return { ok: true };
}
