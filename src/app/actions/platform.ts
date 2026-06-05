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

/**
 * HAPUS SEKOLAH beserta SELURUH datanya (permanen). Super admin saja.
 * Urutan: ujian (cascade soal/opsi/sesi/jawaban/seb/akses) -> roster ->
 * undangan -> akun (auth users) + profil -> institusi. Founding diblokir.
 */
export async function deleteInstitution(
  institutionId: string
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!institutionId) return { error: "Institusi tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc
    .from("institutions")
    .select("id, nama, founding")
    .eq("id", institutionId)
    .single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };
  if (inst.founding) return { error: "Sekolah founding tidak boleh dihapus." };

  // 1) Ujian (cascade: soal, opsi, sesi siswa, jawaban, kode SEB, akses rekap).
  const { error: examErr } = await svc.from("exams").delete().eq("institution_id", institutionId);
  if (examErr) {
    console.error("Gagal hapus ujian sekolah:", examErr);
    return { error: "Gagal menghapus ujian sekolah." };
  }
  // Defensif: bersihkan sesi yatim (kalau ada) agar tak memblok hapus institusi.
  await svc.from("student_sessions").delete().eq("institution_id", institutionId);

  // 2) Roster & undangan guru.
  await svc.from("student_roster").delete().eq("institution_id", institutionId);
  await svc.from("teacher_invites").delete().eq("institution_id", institutionId);

  // 3) Akun login (auth users) + profil admin/guru sekolah.
  //    PENGAMAN: JANGAN pernah hapus super_admin (lintas-tenant) walau
  //    institution_id-nya kebetulan terisi sekolah ini.
  const { data: members } = await svc
    .from("profiles")
    .select("id")
    .eq("institution_id", institutionId)
    .neq("role", "super_admin");
  for (const m of members || []) {
    try {
      await svc.auth.admin.deleteUser(m.id as string);
    } catch (e) {
      console.error("Gagal hapus akun:", m.id, e);
    }
  }
  await svc.from("profiles").delete().eq("institution_id", institutionId).neq("role", "super_admin");

  // Lepaskan super_admin dari sekolah ini (jangan dihapus) agar tak memblok
  // penghapusan institusi & akun super admin tetap selamat.
  await svc
    .from("profiles")
    .update({ institution_id: null })
    .eq("institution_id", institutionId)
    .eq("role", "super_admin");

  // 4) Institusi.
  const { error: instErr } = await svc.from("institutions").delete().eq("id", institutionId);
  if (instErr) {
    console.error("Gagal hapus institusi:", instErr);
    return { error: "Gagal menghapus sekolah (masih ada data terkait)." };
  }

  console.warn(`[SUPERADMIN] Sekolah dihapus: ${inst.nama} (${institutionId})`);
  revalidatePath("/super-admin");
  return { success: true };
}

function emptyStats(): PlatformStats {
  return { totalInstitutions: 0, trialing: 0, active: 0, suspended: 0, totalTeachers: 0 };
}
