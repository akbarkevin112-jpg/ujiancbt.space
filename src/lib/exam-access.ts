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

/** "results" = lihat rekap/monitor/nilai essay. "owner" = edit/hapus ujian & log. */
export type AccessMode = "results" | "owner";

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
 *  - guru lain: HANYA mode "results" DAN punya grant. (tak boleh "owner".)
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
    return mode === "results" && hasGrant === true;
  }
  return false;
}

/** Apakah seorang guru punya grant akses REKAP ke sebuah ujian. */
export async function teacherHasResultGrant(examId: string, userId: string): Promise<boolean> {
  if (!examId || !userId) return false;
  try {
    const svc = createServiceClient();
    const { data } = await svc
      .from("exam_access")
      .select("id")
      .eq("exam_id", examId)
      .eq("teacher_id", userId)
      .maybeSingle();
    return !!data;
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
  if (mode === "results" && session.profile.role === "teacher" && exam.created_by !== session.user.id) {
    hasGrant = await teacherHasResultGrant(examId, session.user.id);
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
