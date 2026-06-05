"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getEffectivePlan } from "@/lib/plan";
import type { Institution, InstitutionStatus } from "@/types";

export interface PlatformInstitution {
  id: string;
  nama: string;
  slug: string | null;
  status: InstitutionStatus;
  founding: boolean;
  plan: string;
  effectivePlanLabel: string;
  trialDaysLeft: number;
  maxConcurrentStudents: number;
  teacherCount: number;
  examCount: number;
  studentSessionCount: number;
  createdAt: string;
}

export interface PlatformStats {
  totalInstitutions: number;
  trialing: number;
  active: number;
  suspended: number;
  totalTeachers: number;
}

async function requireSuperAdmin(): Promise<{ ok: boolean; error?: string }> {
  const session = await getActiveUser();
  // Wajib role super_admin DAN email di allowlist (fail-closed).
  if (!isSuperAdmin(session)) {
    return { ok: false, error: "Akses ditolak (khusus super admin)." };
  }
  return { ok: true };
}

export async function getPlatformOverview(): Promise<{
  institutions: PlatformInstitution[];
  stats: PlatformStats;
  error?: string;
}> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { institutions: [], stats: emptyStats(), error: guard.error };

  const svc = createServiceClient();
  const { data: insts, error } = await svc
    .from("institutions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !insts) return { institutions: [], stats: emptyStats(), error: "Gagal memuat data sekolah." };

  const result: PlatformInstitution[] = [];
  for (const inst of insts as Institution[]) {
    const [{ count: teacherCount }, { count: examCount }, { count: sessionCount }] = await Promise.all([
      svc.from("profiles").select("id", { count: "exact", head: true }).eq("institution_id", inst.id).eq("role", "teacher"),
      svc.from("exams").select("id", { count: "exact", head: true }).eq("institution_id", inst.id),
      svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", inst.id),
    ]);
    const eff = getEffectivePlan(inst);
    result.push({
      id: inst.id,
      nama: inst.nama,
      slug: inst.slug,
      status: inst.status,
      founding: inst.founding,
      plan: inst.plan,
      effectivePlanLabel: eff.label,
      trialDaysLeft: eff.trialDaysLeft,
      maxConcurrentStudents: eff.limits.maxConcurrentStudents,
      teacherCount: teacherCount ?? 0,
      examCount: examCount ?? 0,
      studentSessionCount: sessionCount ?? 0,
      createdAt: inst.created_at,
    });
  }

  const stats: PlatformStats = {
    totalInstitutions: result.length,
    trialing: result.filter((i) => i.status === "trial").length,
    active: result.filter((i) => i.status === "active" || i.status === "founding_free").length,
    suspended: result.filter((i) => i.status === "suspended").length,
    totalTeachers: result.reduce((s, i) => s + i.teacherCount, 0),
  };

  return { institutions: result, stats };
}

export async function setInstitutionStatus(
  institutionId: string,
  status: InstitutionStatus
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  // Lindungi institusi founding dari suspend tak sengaja
  const { data: inst } = await svc.from("institutions").select("founding").eq("id", institutionId).single();
  if (inst?.founding && status === "suspended") {
    return { error: "Institusi founding tidak boleh di-suspend." };
  }
  const { error } = await svc.from("institutions").update({ status }).eq("id", institutionId);
  if (error) return { error: "Gagal mengubah status sekolah." };
  revalidatePath("/super-admin");
  return { success: true };
}

export async function extendTrial(
  institutionId: string,
  days: number
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  const newEnd = new Date(Date.now() + days * 86400000).toISOString();
  const { error } = await svc
    .from("institutions")
    .update({ status: "trial", plan: "pro", trial_ends_at: newEnd })
    .eq("id", institutionId);
  if (error) return { error: "Gagal memperpanjang trial." };
  revalidatePath("/super-admin");
  return { success: true };
}

function emptyStats(): PlatformStats {
  return { totalInstitutions: 0, trialing: 0, active: 0, suspended: 0, totalTeachers: 0 };
}
