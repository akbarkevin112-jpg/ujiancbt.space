import { createServiceClient } from "@/lib/supabase/server";

/**
 * Apakah seorang guru punya grant akses REKAP ke sebuah ujian (dibagikan oleh
 * admin/pembuat ujian). Defensif: bila tabel `exam_access` belum ada (migrasi
 * belum dijalankan), kembalikan false → perilaku sama seperti sebelum fitur.
 */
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

/**
 * Apakah user boleh MENGELOLA rekap ujian (lihat hasil, monitor, nilai essay):
 * admin, ATAU pembuat ujian, ATAU guru yang di-grant. Tidak mencakup
 * edit/hapus ujian. Dipakai di results/monitor/grade.
 */
export async function canManageExamResults(
  examId: string,
  session: { user: { id: string }; profile: { role: string } }
): Promise<boolean> {
  if (session.profile.role === "admin") return true;
  if (session.profile.role !== "teacher") return false;
  try {
    const svc = createServiceClient();
    const { data: exam } = await svc
      .from("exams")
      .select("created_by")
      .eq("id", examId)
      .maybeSingle();
    if (exam?.created_by === session.user.id) return true;
  } catch {
    /* lanjut cek grant */
  }
  return teacherHasResultGrant(examId, session.user.id);
}
