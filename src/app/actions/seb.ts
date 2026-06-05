"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { getActiveUser } from "@/lib/auth";
import { decideExamAccess } from "@/lib/exam-access";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/security/audit-log";

type ExamCodeRow = {
  id: string;
  mapel: string;
  token: string;
  tipe_ujian: string;
  waktu_mulai: string;
  waktu_selesai: string;
  created_by: string | null;
};

type AuthorizedExamRow = ExamCodeRow & {
  authorizedUserId: string;
};

export interface SebExamQuitCode {
  id: string;
  code: string;
  exam_id: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  revoked_at: string | null;
}

export interface SebExamCodeItem {
  exam: {
    id: string;
    mapel: string;
    token: string;
    tipe_ujian: string;
    waktu_mulai: string;
    waktu_selesai: string;
  };
  quitCode: SebExamQuitCode | null;
}

export interface SebCodeOverview {
  exams: SebExamCodeItem[];
  generatedAt: string;
}

interface SebActionResult<T = undefined> {
  success?: boolean;
  data?: T;
  error?: string;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createQuitCode(length = 8) {
  const bytes = randomBytes(length);
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

function getDefaultExpiry(waktuSelesai: string) {
  const examEndMs = new Date(waktuSelesai).getTime();
  const safeBaseMs = Number.isFinite(examEndMs) ? Math.max(examEndMs, Date.now()) : Date.now();
  return new Date(safeBaseMs + 8 * 60 * 60 * 1000).toISOString();
}

function getSchemaErrorMessage(error: { message?: string } | null | undefined) {
  const message = error?.message?.toLowerCase() ?? "";
  if (
    message.includes("exam_id") ||
    message.includes("is_active") ||
    message.includes("expires_at") ||
    message.includes("seb_quit_code_usages")
  ) {
    return "Skema database Phase 6B belum aktif. Jalankan migration_seb_exam_scoped_quit_codes.sql di Supabase.";
  }
  return null;
}

function revalidateSebPaths(examId: string) {
  revalidatePath("/admin/seb-codes");
  revalidatePath("/teacher/seb-codes");
  revalidatePath(`/admin/exams/${examId}/monitor`);
  revalidatePath(`/teacher/exams/${examId}/monitor`);
}

async function getAuthorizedExam(examId: string): Promise<SebActionResult<AuthorizedExamRow>> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();
  const { data: exam, error } = await supabase
    .from("exams")
    .select("id, mapel, token, tipe_ujian, waktu_mulai, waktu_selesai, created_by, institution_id")
    .eq("id", examId)
    .single();

  if (error || !exam) {
    return { error: "Ujian tidak ditemukan atau Anda tidak memiliki akses" };
  }

  // Gerbang tunggal (fail-closed) — mode "owner": pembuat / admin se-institusi /
  // super_admin. Guru yang hanya di-grant akses rekap TIDAK boleh kelola SEB.
  const allowed = decideExamAccess(
    { role: session.profile.role, userId: session.user.id, institutionId: session.profile.institution_id ?? null },
    { created_by: exam.created_by, institution_id: exam.institution_id },
    false,
    "owner"
  );
  if (!allowed) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  return {
    success: true,
    data: {
      ...(exam as ExamCodeRow),
      authorizedUserId: session.user.id,
    },
  };
}

export async function getSebCodesOverview(): Promise<SebActionResult<SebCodeOverview>> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();
  const { data: examsData, error: examsError } = await supabase
    .from("exams")
    .select("id, mapel, token, tipe_ujian, waktu_mulai, waktu_selesai, created_by")
    .neq("tipe_ujian", "bank")
    .order("waktu_mulai", { ascending: false })
    .limit(100);

  if (examsError) {
    console.error("Gagal mengambil daftar ujian untuk kode SEB:", examsError);
    return { error: "Gagal mengambil daftar ujian" };
  }

  const exams = (examsData || []) as ExamCodeRow[];
  if (exams.length === 0) {
    return {
      success: true,
      data: {
        exams: [],
        generatedAt: new Date().toISOString(),
      },
    };
  }

  const examIds = exams.map((exam) => exam.id);
  const serviceClient = createServiceClient();
  const { data: codeData, error: codeError } = await serviceClient
    .from("seb_quit_codes")
    .select("id, code, exam_id, is_active, expires_at, created_at, revoked_at")
    .in("exam_id", examIds)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (codeError) {
    console.error("Gagal mengambil kode SEB per ujian:", codeError);
    return {
      error: getSchemaErrorMessage(codeError) ?? "Gagal mengambil Kode Keluar SEB",
    };
  }

  const latestCodeByExam = new Map<string, SebExamQuitCode>();
  for (const code of (codeData || []) as SebExamQuitCode[]) {
    if (!latestCodeByExam.has(code.exam_id)) {
      latestCodeByExam.set(code.exam_id, code);
    }
  }

  return {
    success: true,
    data: {
      exams: exams.map((exam) => ({
        exam: {
          id: exam.id,
          mapel: exam.mapel,
          token: exam.token,
          tipe_ujian: exam.tipe_ujian,
          waktu_mulai: exam.waktu_mulai,
          waktu_selesai: exam.waktu_selesai,
        },
        quitCode: latestCodeByExam.get(exam.id) ?? null,
      })),
      generatedAt: new Date().toISOString(),
    },
  };
}

export async function generateSebCodeForExam(
  examId: string
): Promise<SebActionResult<SebExamQuitCode>> {
  const examResult = await getAuthorizedExam(examId);
  if (examResult.error || !examResult.data) {
    return { error: examResult.error ?? "Ujian tidak ditemukan" };
  }

  const exam = examResult.data;
  const serviceClient = createServiceClient();
  const now = new Date().toISOString();

  const { error: revokeError } = await serviceClient
    .from("seb_quit_codes")
    .update({
      is_active: false,
      revoked_at: now,
    })
    .eq("exam_id", exam.id)
    .eq("is_active", true);

  if (revokeError) {
    console.error("Gagal mencabut kode SEB lama:", revokeError);
    return {
      error: getSchemaErrorMessage(revokeError) ?? "Gagal memperbarui kode lama",
    };
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = createQuitCode();
    const { data: newCode, error: insertError } = await serviceClient
      .from("seb_quit_codes")
      .insert({
        code,
        exam_id: exam.id,
        created_by: exam.authorizedUserId,
        is_active: true,
        is_used: false,
        used_at: null,
        expires_at: getDefaultExpiry(exam.waktu_selesai),
      })
      .select("id, code, exam_id, is_active, expires_at, created_at, revoked_at")
      .single();

    if (!insertError && newCode) {
      await recordAuditEvent({
        eventType: "seb_quit_code_generated",
        actorUserId: exam.authorizedUserId,
        examId: exam.id,
        metadata: {
          codeId: newCode.id,
        },
      });
      revalidateSebPaths(exam.id);
      return { success: true, data: newCode as SebExamQuitCode };
    }

    if (insertError?.code !== "23505") {
      console.error("Gagal membuat kode SEB per ujian:", insertError);
      return {
        error: getSchemaErrorMessage(insertError) ?? "Gagal membuat Kode Keluar SEB",
      };
    }
  }

  return { error: "Gagal membuat kode unik. Coba lagi." };
}

export async function revokeSebCodeForExam(examId: string): Promise<SebActionResult> {
  const examResult = await getAuthorizedExam(examId);
  if (examResult.error || !examResult.data) {
    return { error: examResult.error ?? "Ujian tidak ditemukan" };
  }

  const serviceClient = createServiceClient();
  const { error } = await serviceClient
    .from("seb_quit_codes")
    .update({
      is_active: false,
      revoked_at: new Date().toISOString(),
    })
    .eq("exam_id", examResult.data.id)
    .eq("is_active", true);

  if (error) {
    console.error("Gagal mencabut kode SEB:", error);
    return {
      error: getSchemaErrorMessage(error) ?? "Gagal mencabut Kode Keluar SEB",
    };
  }

  revalidateSebPaths(examResult.data.id);
  await recordAuditEvent({
    eventType: "seb_quit_code_revoked",
    actorUserId: examResult.data.authorizedUserId,
    examId: examResult.data.id,
  });
  return { success: true };
}
