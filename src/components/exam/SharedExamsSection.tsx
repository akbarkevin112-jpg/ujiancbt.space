import Link from "next/link";
import type { Exam } from "@/types";
import { EXAM_CATEGORY_LABELS } from "@/types";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import ExamStatusBadge from "./ExamStatusBadge";
import DuplicateExamButton from "./DuplicateExamButton";

/**
 * Daftar ujian yang DIBAGIKAN ke guru oleh admin/pembuat. Aksi terbatas: hanya
 * Monitor & Rekap Hasil (nilai essay dari halaman rekap). Tanpa Edit/Hapus/
 * Kelola Soal. Dipakai di halaman khusus /teacher/shared.
 */
export default function SharedExamsSection({
  exams,
  basePath,
  mode = "rekap",
}: {
  exams: Exam[];
  basePath: string;
  /** "rekap" = monitor+rekap saja. "edit" = boleh ubah ujian + kelola soal. */
  mode?: "rekap" | "edit";
}) {
  if (!exams || exams.length === 0) return null;
  const isEdit = mode === "edit";

  return (
    <div className="space-y-2">
      {exams.map((exam) => (
        <div
          key={exam.id}
          className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate font-semibold text-[var(--color-text)]">{exam.mapel}</span>
              <ExamStatusBadge waktuMulai={exam.waktu_mulai} waktuSelesai={exam.waktu_selesai} />
              <Badge variant={isEdit ? "success" : "purple"}>{isEdit ? "Bisa Diedit" : "Rekap"}</Badge>
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-text-muted)]">
                {EXAM_CATEGORY_LABELS[exam.kategori ?? "ulangan_harian"].short}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              {formatDateTime(exam.waktu_mulai)} — {formatDateTime(exam.waktu_selesai)}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {isEdit && exam.tipe_ujian === "internal" && (
              <Link href={`${basePath}/${exam.id}/questions`}>
                <Button variant="secondary" size="sm">Kelola Soal</Button>
              </Link>
            )}
            {isEdit && (
              <Link href={`${basePath}/${exam.id}/edit`}>
                <Button variant="secondary" size="sm">Edit Ujian</Button>
              </Link>
            )}
            {isEdit && (
              <DuplicateExamButton examId={exam.id} mapel={exam.mapel} defaultKategori={exam.kategori ?? "ulangan_harian"} />
            )}
            <Link href={`${basePath}/${exam.id}/monitor`}>
              <Button variant="secondary" size="sm">Monitor</Button>
            </Link>
            <Link href={`${basePath}/${exam.id}/results`}>
              <Button size="sm">{isEdit ? "Rekap" : "Rekap Hasil"}</Button>
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
