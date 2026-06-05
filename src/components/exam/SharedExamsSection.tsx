import Link from "next/link";
import type { Exam } from "@/types";
import { EXAM_CATEGORY_LABELS } from "@/types";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

/**
 * Ujian yang DIBAGIKAN ke guru oleh admin/pembuat. Aksi terbatas: hanya
 * Monitor & Rekap Hasil (bisa nilai essay dari halaman rekap). Tanpa
 * Edit/Hapus/Kelola Soal.
 */
export default function SharedExamsSection({
  exams,
  basePath,
}: {
  exams: Exam[];
  basePath: string;
}) {
  if (!exams || exams.length === 0) return null;

  return (
    <section className="mb-8 rounded-[var(--radius-xl)] border border-[var(--color-accent)]/30 bg-[var(--color-accent-bg)]/40 p-4">
      <div className="mb-3 flex items-center gap-2">
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5 text-[var(--color-accent-fg)]">
          <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
        </svg>
        <h2 className="text-base font-bold text-[var(--color-text)]">Dibagikan ke Saya</h2>
        <Badge variant="purple">{exams.length}</Badge>
      </div>
      <p className="mb-3 text-xs text-[var(--color-text-muted)]">
        Ujian yang dibagikan untuk Anda kelola rekapnya (lihat hasil, ekspor, monitor, nilai essay).
        Anda tidak bisa mengubah atau menghapus ujian ini.
      </p>

      <div className="space-y-2">
        {exams.map((exam) => (
          <div
            key={exam.id}
            className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate font-semibold text-[var(--color-text)]">{exam.mapel}</span>
                <Badge variant="purple">Rekap</Badge>
                <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-text-muted)]">
                  {EXAM_CATEGORY_LABELS[exam.kategori ?? "ulangan_harian"].short}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                {formatDateTime(exam.waktu_mulai)} — {formatDateTime(exam.waktu_selesai)}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link href={`${basePath}/${exam.id}/monitor`}>
                <Button variant="secondary" size="sm">Monitor</Button>
              </Link>
              <Link href={`${basePath}/${exam.id}/results`}>
                <Button size="sm">Rekap Hasil</Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
