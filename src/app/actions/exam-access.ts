"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import type { Exam } from "@/types";

export interface GrantedTeacher {
  teacher_id: string;
  full_name: string;
}

type Session = NonNullable<Awaited<ReturnType<typeof getActiveUser>>>;
type OwnedExam = { id: string; created_by: string | null; institution_id: string | null };

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || /exam_access/.test(error.message ?? ""));
}

/** Hanya admin se-institusi atau pembuat ujian yang boleh mengatur akses. */
async function loadManageableExam(
  examId: string,
  session: Session
): Promise<{ error?: string; exam?: OwnedExam }> {
  const svc = createServiceClient();
  const { data: exam } = await svc
    .from("exams")
    .select("id, created_by, institution_id")
    .eq("id", examId)
    .maybeSingle<OwnedExam>();
  if (!exam) return { error: "Ujian tidak ditemukan" };
  const isOwner = exam.created_by === session.user.id;
  const isAdminSameInst =
    session.profile.role === "admin" &&
    (!exam.institution_id || exam.institution_id === session.profile.institution_id);
  if (!(isOwner || isAdminSameInst)) {
    return { error: "Anda tidak berhak mengatur akses ujian ini" };
  }
  return { exam };
}

/** Daftar guru yang sudah diberi akses rekap untuk sebuah ujian. */
export async function getExamAccess(
  examId: string
): Promise<{ data?: GrantedTeacher[]; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const owned = await loadManageableExam(examId, session);
  if (owned.error || !owned.exam) return { error: owned.error ?? "Ujian tidak ditemukan" };

  const svc = createServiceClient();
  const { data: rows, error } = await svc.from("exam_access").select("teacher_id").eq("exam_id", examId);
  if (error) {
    if (missingTable(error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal mengambil daftar akses" };
  }
  const ids = (rows || []).map((r) => r.teacher_id as string);
  if (ids.length === 0) return { data: [] };

  const { data: profs } = await svc.from("profiles").select("id, full_name").in("id", ids);
  const nameById = new Map((profs || []).map((p) => [p.id as string, (p.full_name as string) ?? ""]));
  return { data: ids.map((id) => ({ teacher_id: id, full_name: nameById.get(id) || "(tanpa nama)" })) };
}

/** Set/replace daftar guru yang punya akses rekap ujian (replace seluruhnya). */
export async function setExamAccess(
  examId: string,
  teacherIds: string[]
): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const owned = await loadManageableExam(examId, session);
  if (owned.error || !owned.exam) return { error: owned.error ?? "Ujian tidak ditemukan" };
  const exam = owned.exam;

  const svc = createServiceClient();
  const wanted = Array.from(new Set((teacherIds || []).filter(Boolean)));
  let valid: string[] = [];
  if (wanted.length > 0) {
    const { data: teachers } = await svc
      .from("profiles")
      .select("id")
      .in("id", wanted)
      .eq("role", "teacher")
      .eq("institution_id", exam.institution_id ?? session.profile.institution_id ?? "");
    valid = (teachers || []).map((t) => t.id as string).filter((id) => id !== exam.created_by);
  }

  const { error: delErr } = await svc.from("exam_access").delete().eq("exam_id", examId);
  if (delErr) {
    if (missingTable(delErr)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal memperbarui akses" };
  }
  if (valid.length > 0) {
    const { error: insErr } = await svc
      .from("exam_access")
      .insert(valid.map((teacher_id) => ({ exam_id: examId, teacher_id, granted_by: session.user.id })));
    if (insErr) return { error: "Gagal menyimpan akses guru" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/** Guru se-institusi yang bisa diberi akses (untuk pilihan di modal). */
export async function getAssignableTeachers(
  examId: string
): Promise<{ data?: GrantedTeacher[]; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const owned = await loadManageableExam(examId, session);
  if (owned.error || !owned.exam) return { error: owned.error ?? "Ujian tidak ditemukan" };

  const svc = createServiceClient();
  const { data: teachers } = await svc
    .from("profiles")
    .select("id, full_name")
    .eq("role", "teacher")
    .eq("status", "active")
    .eq("institution_id", owned.exam.institution_id ?? session.profile.institution_id ?? "")
    .order("full_name", { ascending: true });
  const data: GrantedTeacher[] = (teachers || [])
    .filter((t) => t.id !== owned.exam!.created_by)
    .map((t) => ({ teacher_id: t.id as string, full_name: (t.full_name as string) || "(tanpa nama)" }));
  return { data };
}

/** Ujian yang DIBAGIKAN ke guru yang sedang login (bukan miliknya sendiri). */
export async function getSharedExams(): Promise<Exam[]> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "teacher") return [];
  const svc = createServiceClient();
  const { data: grants, error } = await svc
    .from("exam_access")
    .select("exam_id")
    .eq("teacher_id", session.user.id);
  if (error || !grants?.length) return [];
  const ids = grants.map((g) => g.exam_id as string);
  const { data: exams } = await svc
    .from("exams")
    .select("*")
    .in("id", ids)
    .neq("created_by", session.user.id)
    .order("created_at", { ascending: false });
  return (exams as Exam[]) || [];
}
