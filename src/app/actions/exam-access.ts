"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { notifyMany } from "@/lib/notify";
import type { Exam } from "@/types";

const SHARE_PLAN_HINT =
  "Berbagi & beri akses edit ujian tersedia mulai paket Pro. Upgrade paket untuk mengaktifkannya.";

/**
 * Beri tahu guru yang baru di-grant akses sebuah ujian. Idempoten via dedupe_key
 * (exam-access:{examId}:{teacherId}:{level}) → satu kali per pasangan, tak spam
 * saat daftar akses disimpan ulang. Fail-open.
 */
async function notifyGranted(
  svc: Svc,
  exam: { id: string; institution_id: string | null },
  mapel: string,
  teacherIds: string[],
  level: "rekap" | "edit"
): Promise<void> {
  if (teacherIds.length === 0) return;
  const levelLabel = level === "edit" ? "akses edit (ubah ujian & soal)" : "akses rekap (monitor & nilai)";
  await notifyMany(
    teacherIds.map((teacherId) => ({
      userId: teacherId,
      institutionId: exam.institution_id,
      type: "exam_access" as const,
      title: "Ujian dibagikan ke Anda",
      body: `Anda diberi ${levelLabel} untuk ujian "${mapel}".`,
      href: "/teacher/shared",
      dedupeKey: `exam-access:${exam.id}:${teacherId}:${level}`,
    }))
  );
}

export interface GrantedTeacher {
  teacher_id: string;
  full_name: string;
}

type Session = NonNullable<Awaited<ReturnType<typeof getActiveUser>>>;
type OwnedExam = { id: string; created_by: string | null; institution_id: string | null };

function missingTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42P01" || /exam_access/.test(error.message ?? ""));
}

function missingColumn(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === "42703" || error.code === "PGRST204" || /access_level/.test(error.message ?? ""));
}

type Svc = ReturnType<typeof createServiceClient>;

/** Ambil teacher_id grant sesuai level — defensif bila kolom access_level belum ada. */
async function fetchGrantRows(
  svc: Svc,
  examId: string,
  level: "rekap" | "edit"
): Promise<{ ids: string[]; error: { code?: string; message?: string } | null }> {
  let q = svc.from("exam_access").select("teacher_id").eq("exam_id", examId);
  q = level === "edit" ? q.eq("access_level", "edit") : q.neq("access_level", "edit");
  const res = await q;
  if (res.error && missingColumn(res.error)) {
    // Pra-migrasi: tak ada kolom level. 'edit' = belum ada; 'rekap' = semua baris.
    if (level === "edit") return { ids: [], error: null };
    const fb = await svc.from("exam_access").select("teacher_id").eq("exam_id", examId);
    return { ids: (fb.data || []).map((r) => r.teacher_id as string), error: fb.error };
  }
  return { ids: (res.data || []).map((r) => r.teacher_id as string), error: res.error };
}

async function resolveTeacherNames(svc: Svc, ids: string[]): Promise<GrantedTeacher[]> {
  if (ids.length === 0) return [];
  const { data: profs } = await svc.from("profiles").select("id, full_name").in("id", ids);
  const nameById = new Map((profs || []).map((p) => [p.id as string, (p.full_name as string) ?? ""]));
  return ids.map((id) => ({ teacher_id: id, full_name: nameById.get(id) || "(tanpa nama)" }));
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
  // Hanya grant REKAP (kecualikan grant edit yang dikelola terpisah).
  const { ids, error } = await fetchGrantRows(svc, examId, "rekap");
  if (error) {
    if (missingTable(error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal mengambil daftar akses" };
  }
  return { data: await resolveTeacherNames(svc, ids) };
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

  // Gating paket: berbagi ujian hanya untuk paket Pro+ (super_admin dikecualikan).
  if (session.profile.role !== "super_admin") {
    const limits = await getLimitsFor(exam.institution_id);
    if (!limits.canShareExam) return { error: SHARE_PLAN_HINT };
  }

  // Hapus grant REKAP lama saja — JANGAN sentuh grant edit (kelola terpisah).
  const delRes = await svc.from("exam_access").delete().eq("exam_id", examId).neq("access_level", "edit");
  let delErr = delRes.error;
  if (delErr && missingColumn(delErr)) {
    delErr = (await svc.from("exam_access").delete().eq("exam_id", examId)).error;
  }
  if (delErr) {
    if (missingTable(delErr)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal memperbarui akses" };
  }
  if (valid.length > 0) {
    // access_level default 'rekap' (kolom diisi otomatis bila sudah dimigrasi).
    const { error: insErr } = await svc
      .from("exam_access")
      .insert(valid.map((teacher_id) => ({ exam_id: examId, teacher_id, granted_by: session.user.id })));
    if (insErr) return { error: "Gagal menyimpan akses guru" };
    const { data: examRow } = await svc.from("exams").select("mapel").eq("id", examId).maybeSingle();
    await notifyGranted(svc, exam, (examRow?.mapel as string) ?? "Ujian", valid, "rekap");
  }

  revalidatePath(`/${session.profile.role}/exams`);
  revalidatePath("/teacher/shared");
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
    .select("id, created_by, institution_id, mapel")
    .in("id", examIds);
  const manageable = (exams || []).filter((e) =>
    session.profile.role === "admin"
      ? !e.institution_id || e.institution_id === session.profile.institution_id
      : e.created_by === session.user.id
  );
  if (manageable.length === 0) return { error: "Tidak ada ujian yang bisa Anda atur aksesnya" };

  // Gating paket: berbagi ujian hanya untuk paket Pro+ (super_admin dikecualikan).
  if (session.profile.role !== "super_admin") {
    const limits = await getLimitsFor(session.profile.institution_id);
    if (!limits.canShareExam) return { error: SHARE_PLAN_HINT };
  }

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
    // Notif ke tiap guru per ujian (dedupe per pasangan → tak spam saat diulang).
    await notifyMany(
      manageable.flatMap((e) =>
        validTeachers
          .filter((tid) => tid !== e.created_by)
          .map((teacherId) => ({
            userId: teacherId,
            institutionId: e.institution_id,
            type: "exam_access" as const,
            title: "Ujian dibagikan ke Anda",
            body: `Anda diberi akses rekap (monitor & nilai) untuk ujian "${e.mapel}".`,
            href: "/teacher/shared",
            dedupeKey: `exam-access:${e.id}:${teacherId}:rekap`,
          }))
      )
    );
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true, applied: manageable.length };
}

export interface SharedExamsResult {
  /** Ujian yang diberi akses EDIT (boleh ubah ujian + soal). */
  editable: Exam[];
  /** Ujian yang diberi akses REKAP saja (monitor + rekap). */
  rekap: Exam[];
  /** Nama pemilik (pembuat) ujian, per id profil. */
  owners: Record<string, string>;
}

/** Ujian yang DIBAGIKAN ke guru yang login (bukan miliknya), terbelah per level. */
export async function getSharedExams(): Promise<SharedExamsResult> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "teacher") return { editable: [], rekap: [], owners: {} };
  const svc = createServiceClient();

  // Ambil grant + level (defensif bila kolom access_level belum dimigrasi).
  let grants: { exam_id: string; access_level?: string | null }[] = [];
  const primary = await svc.from("exam_access").select("exam_id, access_level").eq("teacher_id", session.user.id);
  if (primary.error) {
    if (!missingColumn(primary.error)) return { editable: [], rekap: [], owners: {} };
    const fb = await svc.from("exam_access").select("exam_id").eq("teacher_id", session.user.id);
    grants = (fb.data || []) as { exam_id: string }[];
  } else {
    grants = (primary.data || []) as { exam_id: string; access_level?: string | null }[];
  }
  if (grants.length === 0) return { editable: [], rekap: [], owners: {} };

  const levelByExam = new Map(grants.map((g) => [g.exam_id, g.access_level ?? "rekap"]));
  const ids = grants.map((g) => g.exam_id);
  const { data: exams } = await svc
    .from("exams")
    .select("*")
    .in("id", ids)
    .neq("created_by", session.user.id)
    .order("created_at", { ascending: false });
  const all = (exams as Exam[]) || [];

  // Nama pemilik: satu query kecil (id + nama) untuk pembuat yang unik.
  const ownerIds = [...new Set(all.map((e) => e.created_by).filter((id): id is string => Boolean(id)))];
  const owners: Record<string, string> = {};
  if (ownerIds.length > 0) {
    const { data: people } = await svc.from("profiles").select("id, full_name").in("id", ownerIds);
    for (const p of (people as { id: string; full_name: string | null }[] | null) ?? []) {
      if (p.full_name) owners[p.id] = p.full_name;
    }
  }

  return {
    editable: all.filter((e) => levelByExam.get(e.id) === "edit"),
    rekap: all.filter((e) => levelByExam.get(e.id) !== "edit"),
    owners,
  };
}

/** Daftar guru yang diberi akses EDIT untuk sebuah ujian. */
export async function getExamEditAccess(
  examId: string
): Promise<{ data?: GrantedTeacher[]; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const owned = await loadManageableExam(examId, session);
  if (owned.error || !owned.exam) return { error: owned.error ?? "Ujian tidak ditemukan" };

  const svc = createServiceClient();
  const { ids, error } = await fetchGrantRows(svc, examId, "edit");
  if (error) {
    if (missingTable(error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal mengambil daftar akses edit" };
  }
  return { data: await resolveTeacherNames(svc, ids) };
}

/**
 * Set/replace daftar guru yang punya akses EDIT (ubah ujian + soal) untuk satu
 * ujian. Hanya menyentuh baris level 'edit' — grant rekap tetap utuh.
 */
export async function setExamEditAccess(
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

  // Gating paket: berbagi ujian hanya untuk paket Pro+ (super_admin dikecualikan).
  if (session.profile.role !== "super_admin") {
    const limits = await getLimitsFor(exam.institution_id);
    if (!limits.canShareExam) return { error: SHARE_PLAN_HINT };
  }

  // Hapus grant EDIT lama (jaga grant rekap).
  const delRes = await svc.from("exam_access").delete().eq("exam_id", examId).eq("access_level", "edit");
  if (delRes.error) {
    if (missingColumn(delRes.error)) return { error: "Kolom akses edit belum ada. Jalankan migration_exam_edit_access.sql di Supabase." };
    if (missingTable(delRes.error)) return { error: "Tabel akses belum ada. Jalankan migration_exam_access.sql di Supabase." };
    return { error: "Gagal memperbarui akses edit" };
  }
  if (valid.length > 0) {
    // Upsert level 'edit' — bila guru sudah punya baris rekap, di-upgrade ke edit.
    const { error: insErr } = await svc.from("exam_access").upsert(
      valid.map((teacher_id) => ({ exam_id: examId, teacher_id, granted_by: session.user.id, access_level: "edit" })),
      { onConflict: "exam_id,teacher_id" }
    );
    if (insErr) {
      if (missingColumn(insErr)) return { error: "Kolom akses edit belum ada. Jalankan migration_exam_edit_access.sql di Supabase." };
      return { error: "Gagal menyimpan akses edit guru" };
    }
    const { data: examRow } = await svc.from("exams").select("mapel").eq("id", examId).maybeSingle();
    await notifyGranted(svc, exam, (examRow?.mapel as string) ?? "Ujian", valid, "edit");
  }

  revalidatePath(`/${session.profile.role}/exams`);
  revalidatePath("/teacher/shared");
  return { success: true };
}
