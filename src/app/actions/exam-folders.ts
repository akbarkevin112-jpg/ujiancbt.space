"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { normalizeFolderName, FOLDER_NAME_MAX } from "@/lib/exam-folders";
import { recordAuditEvent } from "@/lib/security/audit-log";
import type { ExamFolder } from "@/types";

/**
 * Folder ujian per sekolah (mis. "ASAS 2026"). Dibuat/diubah/dihapus ADMIN sekolah,
 * terlihat semua guru di sekolah yang sama. Semua query lewat service role dengan
 * filter institution_id dari sesi (tidak percaya input klien).
 * Defensif: bila migration_exam_folders.sql belum dijalankan, fitur folder disembunyikan.
 */

const MIGRATION_HINT = "Fitur folder belum aktif. Jalankan migration_exam_folders.sql di Supabase SQL Editor dulu.";

function isMissingFolderTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /exam_folders/.test(error.message ?? "");
}

/** Folder milik sekolah pengguna yang sedang masuk (admin & guru). Kosong bila belum ada/migrasi belum jalan. */
export async function getExamFolders(): Promise<ExamFolder[]> {
  const session = await getActiveUser();
  const institutionId = session?.profile.institution_id;
  if (!session || !institutionId) return [];
  const svc = createServiceClient();
  const { data, error } = await svc
    .from("exam_folders")
    .select("id, nama, created_at")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });
  if (error) {
    if (!isMissingFolderTable(error)) console.error("Gagal mengambil folder ujian:", error);
    return [];
  }
  return (data ?? []) as ExamFolder[];
}

/** Sesi admin sekolah (atau guru mandiri untuk tenant-nya sendiri), atau pesan error. */
async function requireSchoolAdmin(): Promise<{ userId: string; institutionId: string } | { error: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Sesi berakhir. Silakan masuk lagi." };
  const role = session.profile.role;
  if ((role !== "admin" && role !== "teacher_solo") || !session.profile.institution_id) {
    return { error: "Hanya admin sekolah yang dapat mengelola folder ujian." };
  }
  return { userId: session.user.id, institutionId: session.profile.institution_id };
}

function nameError(): string {
  return `Nama folder wajib diisi (maksimal ${FOLDER_NAME_MAX} karakter).`;
}

export async function createExamFolder(rawNama: string): Promise<{ folder?: ExamFolder; error?: string }> {
  const admin = await requireSchoolAdmin();
  if ("error" in admin) return { error: admin.error };
  const nama = normalizeFolderName(rawNama);
  if (!nama) return { error: nameError() };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("exam_folders")
    .insert({ institution_id: admin.institutionId, nama, created_by: admin.userId })
    .select("id, nama, created_at")
    .single();
  if (error) {
    if (isMissingFolderTable(error)) return { error: MIGRATION_HINT };
    if (error.code === "23505") return { error: `Folder "${nama}" sudah ada.` };
    console.error("Gagal membuat folder ujian:", error);
    return { error: "Gagal membuat folder." };
  }
  await recordAuditEvent({ eventType: "exam_folder_created", actorUserId: admin.userId, metadata: { folderId: data.id, nama } });
  revalidatePath("/admin/exams");
  revalidatePath("/teacher/exams");
  return { folder: data as ExamFolder };
}

export async function renameExamFolder(id: string, rawNama: string): Promise<{ success?: boolean; error?: string }> {
  const admin = await requireSchoolAdmin();
  if ("error" in admin) return { error: admin.error };
  const nama = normalizeFolderName(rawNama);
  if (!nama) return { error: nameError() };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("exam_folders")
    .update({ nama })
    .eq("id", id)
    .eq("institution_id", admin.institutionId)
    .select("id");
  if (error) {
    if (isMissingFolderTable(error)) return { error: MIGRATION_HINT };
    if (error.code === "23505") return { error: `Folder "${nama}" sudah ada.` };
    console.error("Gagal mengganti nama folder:", error);
    return { error: "Gagal mengganti nama folder." };
  }
  if (!data?.length) return { error: "Folder tidak ditemukan." };
  revalidatePath("/admin/exams");
  revalidatePath("/teacher/exams");
  return { success: true };
}

/** Hapus folder. Ujian di dalamnya TIDAK terhapus, hanya kembali menjadi "tanpa folder". */
export async function deleteExamFolder(id: string): Promise<{ success?: boolean; error?: string }> {
  const admin = await requireSchoolAdmin();
  if ("error" in admin) return { error: admin.error };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("exam_folders")
    .delete()
    .eq("id", id)
    .eq("institution_id", admin.institutionId)
    .select("id, nama");
  if (error) {
    if (isMissingFolderTable(error)) return { error: MIGRATION_HINT };
    console.error("Gagal menghapus folder ujian:", error);
    return { error: "Gagal menghapus folder." };
  }
  if (!data?.length) return { error: "Folder tidak ditemukan." };
  await recordAuditEvent({ eventType: "exam_folder_deleted", actorUserId: admin.userId, metadata: { folderId: id, nama: data[0].nama } });
  revalidatePath("/admin/exams");
  revalidatePath("/teacher/exams");
  return { success: true };
}
