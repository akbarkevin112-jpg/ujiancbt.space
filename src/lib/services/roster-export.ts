import { createServiceClient } from "@/lib/supabase/server";
import { selectAllRows } from "@/lib/supabase/select-all";
import type { RosterEntry } from "@/lib/student-order";

/**
 * Roster sekolah untuk mengurutkan ekspor nilai (nomor absen) dan mencantumkan
 * siswa yang tidak ikut ujian. Dipanggil hanya setelah gerbang akses hasil ujian
 * (getExamResults) lolos. Defensif: tabel/kolom belum dimigrasi → [] / tanpa nomor.
 */
export async function loadRosterForExport(institutionId: string | null | undefined): Promise<RosterEntry[]> {
  if (!institutionId) return [];
  const supabase = createServiceClient();

  const withAbsen = await selectAllRows<{ kelas: string; nama: string; no_absen: number | null }>((from, to) =>
    supabase
      .from("student_roster")
      .select("kelas, nama, no_absen")
      .eq("institution_id", institutionId)
      .order("id")
      .range(from, to)
  );
  if (!withAbsen.error) return withAbsen.data ?? [];

  // Kolom no_absen belum ada → nomor absen dihitung A–Z per kelas.
  const plain = await selectAllRows<{ kelas: string; nama: string }>((from, to) =>
    supabase
      .from("student_roster")
      .select("kelas, nama")
      .eq("institution_id", institutionId)
      .order("id")
      .range(from, to)
  );
  if (plain.error) return [];
  return (plain.data ?? []).map((row) => ({ ...row, no_absen: null }));
}
