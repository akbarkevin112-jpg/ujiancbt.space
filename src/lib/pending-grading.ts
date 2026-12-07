/**
 * Penanda "Perlu koreksi" — murni, tanpa DB (dipakai server & komponen klien).
 *
 * Siswa "menunggu koreksi" = sudah selesai mengerjakan ujian internal tetapi
 * nilainya masih kosong karena jawaban essay belum dinilai guru.
 */

/** id ujian → jumlah siswa yang menunggu koreksi essay (hanya yang > 0). */
export type PendingGradingCounts = Record<string, number>;

export interface PendingGradingSummary {
  /** Total siswa yang menunggu koreksi di semua ujian. */
  students: number;
  /** Jumlah ujian yang masih punya siswa menunggu koreksi. */
  exams: number;
  /** Diisi bila tepat satu ujian yang menunggu koreksi → tautan langsung. */
  single: { id: string; mapel: string; students: number } | null;
}

/** Baris pending_grading_counts() → { examId: n }. Baris rusak dibuang. */
export function toPendingGradingCounts(rows: unknown): PendingGradingCounts {
  const counts: PendingGradingCounts = {};
  if (!Array.isArray(rows)) return counts;
  for (const row of rows) {
    const examId = (row as { exam_id?: unknown })?.exam_id;
    const pending = Number((row as { pending?: unknown })?.pending);
    if (typeof examId !== "string" || !Number.isFinite(pending) || pending <= 0) continue;
    counts[examId] = (counts[examId] ?? 0) + Math.floor(pending);
  }
  return counts;
}

/** Hitung sendiri dari baris sesi { exam_id } (cara lama, sebelum migration). */
export function countPendingRows(rows: unknown): PendingGradingCounts {
  const counts: PendingGradingCounts = {};
  if (!Array.isArray(rows)) return counts;
  for (const row of rows) {
    const examId = (row as { exam_id?: unknown })?.exam_id;
    if (typeof examId === "string") counts[examId] = (counts[examId] ?? 0) + 1;
  }
  return counts;
}

export function summarizePendingGrading(
  counts: PendingGradingCounts,
  exams: ReadonlyArray<{ id: string; mapel: string }>
): PendingGradingSummary {
  const pendingExams = exams.filter((exam) => (counts[exam.id] ?? 0) > 0);
  const students = pendingExams.reduce((sum, exam) => sum + counts[exam.id], 0);
  const only = pendingExams.length === 1 ? pendingExams[0] : null;
  return {
    students,
    exams: pendingExams.length,
    single: only ? { id: only.id, mapel: only.mapel, students: counts[only.id] } : null,
  };
}

/**
 * Tujuan tombol di dashboard: satu ujian → langsung ke halaman Koreksi Essay;
 * beberapa ujian → Daftar Ujian yang sudah tersaring "Perlu koreksi".
 */
export function pendingGradingHref(examsBasePath: string, summary: PendingGradingSummary): string {
  if (summary.single) return `${examsBasePath}/${summary.single.id}/grade`;
  return `${examsBasePath}?koreksi=1`;
}
