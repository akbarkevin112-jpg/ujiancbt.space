/**
 * Akses database untuk mode "durasi per siswa" — semuanya defensif: bila
 * migration_durasi_per_siswa.sql belum dijalankan, kolomnya belum ada dan
 * ujian berjalan dengan perilaku lama (semua siswa berhenti di waktu_selesai).
 */
import type { createServiceClient } from "@/lib/supabase/server";
import { normalizeDurasiPerSiswa } from "@/lib/exam-timing";

type Svc = ReturnType<typeof createServiceClient>;

/** Kolom belum dimigrasi (42703 / PGRST204 / cache skema). */
export function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column|column .* does not exist/i.test(error.message ?? "")
  );
}

/** Durasi per siswa (menit) satu ujian; null = mode default / kolom belum ada. */
export async function loadDurasiPerSiswa(supabase: Svc, examId: string): Promise<number | null> {
  try {
    const { data, error } = await supabase
      .from("exams")
      .select("durasi_per_siswa")
      .eq("id", examId)
      .maybeSingle();
    if (error) return null;
    return normalizeDurasiPerSiswa((data as { durasi_per_siswa?: unknown } | null)?.durasi_per_siswa);
  } catch {
    return null;
  }
}

/**
 * Tandai sesi mulai dikerjakan: `extra` (mis. status in_progress) + waktu mulai.
 * Bila kolom waktu_mulai_pengerjaan belum ada, tulis `extra` saja.
 */
export async function markSessionStarted(
  supabase: Svc,
  sessionId: string,
  extra: Record<string, unknown>,
  startedAtIso: string
): Promise<void> {
  const { error } = await supabase
    .from("student_sessions")
    .update({ ...extra, waktu_mulai_pengerjaan: startedAtIso })
    .eq("id", sessionId);
  if (!error) return;
  if (isMissingColumnError(error)) {
    const { error: e2 } = await supabase.from("student_sessions").update(extra).eq("id", sessionId);
    if (e2) console.error("Gagal menandai sesi mulai:", e2.message);
    return;
  }
  console.error("Gagal menandai sesi mulai:", error.message);
}
