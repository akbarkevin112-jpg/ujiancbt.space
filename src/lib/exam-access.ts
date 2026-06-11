import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

/**
 * ============================================================================
 * SATU SUMBER KEBENARAN izin akses ujian (isolasi tenant + kepemilikan).
 * FAIL-CLOSED: default DITOLAK. Semua server action yang menyentuh satu ujian
 * WAJIB lewat `getGuardedExam()` / `decideExamAccess()`. Diuji exhaustive di
 * src/lib/__tests__/exam-guard.test.ts agar tak bisa regresi diam-diam.
 * ============================================================================
 */

/**
 * "results" = lihat rekap/monitor/nilai essay (grant rekap).
 * "edit"    = ubah ujian + kelola soal (grant edit). BUKAN hapus/SEB/hapus log.
 * "owner"   = hapus ujian, SEB, hapus log, atur akses (creator/admin/super saja).
 */
export type AccessMode = "results" | "edit" | "owner";

export interface AccessActor {
  role: string;
  userId: string;
  institutionId: string | null;
}
export interface AccessExam {
  created_by: string | null;
  institution_id: string | null;
}

/**
 * Keputusan izin MURNI (tanpa I/O) — inti pengaman. Urutan & default:
 *  - super_admin: selalu boleh.
 *  - pembuat ujian (created_by == user): selalu boleh (kedua mode).
 *  - admin: HANYA bila ujian se-institusi (institution_id sama).
 *  - guru lain: mode "results"/"edit" DAN punya grant sesuai. TAK PERNAH "owner".
 *    (`hasGrant` wajib grant yang sesuai mode — dihitung pemanggil.)
 *  - selain itu: DITOLAK.
 */
export function decideExamAccess(
  actor: AccessActor | null | undefined,
  exam: AccessExam | null | undefined,
  hasGrant: boolean,
  mode: AccessMode
): boolean {
  if (!actor || !exam) return false;
  if (actor.role === "super_admin") return true;
  if (!!exam.created_by && exam.created_by === actor.userId) return true;
  if (actor.role === "admin") {
    return !!actor.institutionId && actor.institutionId === exam.institution_id;
  }
  if (actor.role === "teacher") {
    // Guru di-grant: boleh "results" atau "edit" (sesuai grant), TAK PERNAH "owner".
    if (mode === "owner") return false;
    return hasGrant === true;
  }
  return false;
}

/** Apakah seorang guru punya grant akses REKAP (level apa pun) ke sebuah ujian. */
export async function teacherHasResultGrant(examId: string, userId: string): Promise<boolean> {
  if (!examId || !userId) return false;
  try {
    const svc = createServiceClient();
    // Guru bisa punya >1 baris grant (rekap DAN edit dikelola terpisah) → JANGAN
    // pakai maybeSingle (error bila >1 baris → akses sah ikut tertolak). Cukup
    // cek ada-tidaknya minimal satu baris.
    const { data, error } = await svc
      .from("exam_access")
      .select("id")
      .eq("exam_id", examId)
      .eq("teacher_id", userId)
      .limit(1);
    if (error) return false;
    return !!(data && data.length > 0);
  } catch {
    return false;
  }
}

/** Apakah seorang guru punya grant akses EDIT (access_level='edit') ke ujian. */
export async function teacherHasEditGrant(examId: string, userId: string): Promise<boolean> {
  if (!examId || !userId) return false;
  try {
    const svc = createServiceClient();
    // limit(1), bukan maybeSingle, agar tahan bila ada >1 baris edit (defensif).
    const { data, error } = await svc
      .from("exam_access")
      .select("id")
      .eq("exam_id", examId)
      .eq("teacher_id", userId)
      .eq("access_level", "edit")
      .limit(1);
    if (error) return false; // kolom access_level belum dimigrasi → fail-closed
    return !!(data && data.length > 0);
  } catch {
    return false;
  }
}

export interface GuardedExam {
  id: string;
  created_by: string | null;
  institution_id: string | null;
}

/**
 * Ambil ujian HANYA jika user yang login berhak (mode tertentu). Selain itu
 * kembalikan null. Gerbang tunggal untuk semua akses per-ujian.
 */
export async function getGuardedExam(examId: string, mode: AccessMode): Promise<GuardedExam | null> {
  if (!examId) return null;
  const session = await getActiveUser();
  if (!session) return null;

  const svc = createServiceClient();
  const { data: exam } = await svc
    .from("exams")
    .select("id, created_by, institution_id")
    .eq("id", examId)
    .maybeSingle<GuardedExam>();
  if (!exam) return null;

  const actor: AccessActor = {
    role: session.profile.role,
    userId: session.user.id,
    institutionId: session.profile.institution_id ?? null,
  };
  let hasGrant = false;
  if (session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    if (mode === "results") hasGrant = await teacherHasResultGrant(examId, session.user.id);
    else if (mode === "edit") hasGrant = await teacherHasEditGrant(examId, session.user.id);
  }
  return decideExamAccess(actor, exam, hasGrant, mode) ? exam : null;
}

/**
 * Apakah user boleh MENGELOLA rekap ujian (lihat hasil, monitor, nilai essay).
 * Institution-scoped untuk admin. Dipakai di grade route.
 */
export async function canManageExamResults(
  examId: string,
  session: { user: { id: string }; profile: { role: string; institution_id?: string | null } }
): Promise<boolean> {
  const svc = createServiceClient();
  const { data: exam } = await svc
    .from("exams")
    .select("created_by, institution_id")
    .eq("id", examId)
    .maybeSingle<AccessExam>();
  if (!exam) return false;

  const actor: AccessActor = {
    role: session.profile.role,
    userId: session.user.id,
    institutionId: session.profile.institution_id ?? null,
  };
  let hasGrant = false;
  if (session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    hasGrant = await teacherHasResultGrant(examId, session.user.id);
  }
  return decideExamAccess(actor, exam, hasGrant, "results");
}
