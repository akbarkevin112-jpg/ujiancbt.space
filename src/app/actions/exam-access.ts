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

/** CABUT akses rekap guru terpilih dari BANYAK ujian sekaligus. */
export async function bulkRevokeExamAccess(
  examIds: string[],
  teacherIds: string[]
): Promise<{ success?: boolean; applied?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(examIds) || examIds.length === 0) return { error: "Tidak ada ujian dipilih" };
  const wanted = Array.from(new Set((teacherIds || []).filter(Boolean)));
  if (wanted.length === 0) return { error: "Pilih minimal satu guru." };

  const svc = createServiceClient();
  const { data: exams } = await svc
    .from("exams")
    .select("id, created_by, institution_id")
    .in("id", examIds);
  const manageableIds = (exams || [])
    .filter((e) =>
      session.profile.role === "admin"
        ? !e.institution_id || e.institution_id === session.profile.institution_id
        : e.created_by === session.user.id
    )
    .map((e) => e.id as string);
  if (manageableIds.length === 0) return { error: "Tidak ada ujian yang bisa Anda atur aksesnya" };

  const { error } = await svc
    .from("exam_access")
    .delete()
    .in("exam_id", manageableIds)
    .in("teacher_id", wanted);
  if (error) {
    if (missingTable(error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal mencabut akses" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true, applied: manageableIds.length };
}

/** Semua guru aktif se-institusi (kecuali diri sendiri) — untuk modal massal. */
export async function getInstitutionTeachers(): Promise<GrantedTeacher[]> {
  const session = await getActiveUser();
  if (!session) return [];
  const svc = createServiceClient();
  const { data } = await svc
    .from("profiles")
    .select("id, full_name")
    .eq("role", "teacher")
    .eq("status", "active")
    .eq("institution_id", session.profile.institution_id ?? "")
    .order("full_name", { ascending: true });
  return (data || [])
    .filter((t) => t.id !== session.user.id)
    .map((t) => ({ teacher_id: t.id as string, full_name: (t.full_name as string) || "(tanpa nama)" }));
}

/**
 * Beri akses rekap guru terpilih ke BANYAK ujian sekaligus (semantik TAMBAH:
 * grant baru ditambahkan, grant lama tidak dihapus). Hanya ujian yang boleh
 * diatur user (admin se-institusi / pembuat) yang diproses.
 */
export async function bulkSetExamAccess(
  examIds: string[],
  teacherIds: string[]
): Promise<{ success?: boolean; applied?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(examIds) || examIds.length === 0) return { error: "Tidak ada ujian dipilih" };

  const svc = createServiceClient();
  const { data: exams } = await svc
    .from("exams")
    .select("id, created_by, institution_id")
    .in("id", examIds);
  const manageable = (exams || []).filter((e) =>
    session.profile.role === "admin"
      ? !e.institution_id || e.institution_id === session.profile.institution_id
      : e.created_by === session.user.id
  );
  if (manageable.length === 0) return { error: "Tidak ada ujian yang bisa Anda atur aksesnya" };

  const wanted = Array.from(new Set((teacherIds || []).filter(Boolean)));
  let validTeachers: string[] = [];
  if (wanted.length > 0) {
    const { data: t } = await svc
      .from("profiles")
      .select("id")
      .in("id", wanted)
      .eq("role", "teacher")
      .eq("institution_id", session.profile.institution_id ?? "");
    validTeachers = (t || []).map((x) => x.id as string);
  }
  if (validTeachers.length === 0) return { error: "Pilih minimal satu guru yang valid." };

  const rows: { exam_id: string; teacher_id: string; granted_by: string }[] = [];
  for (const e of manageable) {
    for (const tid of validTeachers) {
      if (tid !== e.created_by) rows.push({ exam_id: e.id as string, teacher_id: tid, granted_by: session.user.id });
    }
  }
  if (rows.length > 0) {
    const { error } = await svc
      .from("exam_access")
      .upsert(rows, { onConflict: "exam_id,teacher_id", ignoreDuplicates: true });
    if (error) {
      if (missingTable(error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
      return { error: "Gagal menyimpan akses" };
    }
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true, applied: manageable.length };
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
