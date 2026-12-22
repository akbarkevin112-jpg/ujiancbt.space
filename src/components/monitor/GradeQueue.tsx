import Link from "next/link";
import clsx from "clsx";
import type { StudentResult } from "@/app/actions/results";
import Icon from "@/components/ui/icon";

export interface QueueStudent {
  session_id: string;
  nama: string;
  kelas: string;
}

const FINAL = new Set(["submitted", "time_expired", "exit_verified"]);

/** Antrean koreksi: yang menunggu (urut kelas, nama) dan yang sudah dinilai. Fungsi murni. */
export function buildGradeQueue(results: StudentResult[]): { pending: QueueStudent[]; done: QueueStudent[] } {
  const pick = (r: StudentResult): QueueStudent => ({ session_id: r.session_id, nama: r.nama, kelas: r.kelas });
  const byKelasNama = (a: QueueStudent, b: QueueStudent) =>
    a.kelas.localeCompare(b.kelas, "id", { numeric: true }) || a.nama.localeCompare(b.nama, "id");
  return {
    pending: results.filter((r) => r.has_pending_essay).map(pick).sort(byKelasNama),
    done: results.filter((r) => !r.has_pending_essay && FINAL.has(r.status)).map(pick).sort(byKelasNama),
  };
}

function QueueLink({ href, student, current, done }: { href: string; student: QueueStudent; current: boolean; done: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "true" : undefined}
      className={clsx(
        "flex items-center justify-between gap-2 border-b border-l-[3px] border-b-[var(--color-border)] px-4 py-2.5 transition-colors",
        current
          ? "border-l-[var(--color-primary)] bg-[var(--color-surface-hover)]"
          : "border-l-transparent hover:bg-[var(--color-surface-hover)]"
      )}
    >
      <span className="min-w-0">
        <span className="block truncate font-medium">{student.nama}</span>
        <span className="block text-[13px] text-[var(--color-text-muted)]">{student.kelas}</span>
      </span>
      {done ? (
        <Icon name="check" size={14} strokeWidth={2.4} className="shrink-0 text-[var(--color-text-muted)]" />
      ) : (
        <span aria-label="belum dinilai" className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--color-danger)]" />
      )}
    </Link>
  );
}

/** Daftar siswa di samping lembar koreksi; yang belum dinilai di atas. */
export default function GradeQueue({
  baseHref,
  pending,
  done,
  currentId,
}: {
  /** mis. /teacher/exams/{id}/grade */
  baseHref: string;
  pending: QueueStudent[];
  done: QueueStudent[];
  currentId?: string;
}) {
  const total = pending.length + done.length;
  const currentIsDone = done.some((s) => s.session_id === currentId);
  return (
    <nav
      aria-label="Antrean koreksi"
      className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]"
    >
      <div className="border-b border-[var(--color-border)] px-4 py-3.5">
        <h2 className="text-lg font-semibold">Antrean koreksi</h2>
        <p className="mb-2 mt-0.5 text-sm text-[var(--color-text-muted)]">
          {pending.length === 0 ? `Semua ${total} siswa sudah dinilai` : `${done.length} selesai, ${pending.length} lagi`}
        </p>
        <span className="block h-1 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
          <span
            className="block h-full bg-[var(--color-nav)]"
            style={{ width: total > 0 ? `${(done.length * 100) / total}%` : "0%" }}
          />
        </span>
      </div>
      <div className="max-h-[60vh] overflow-y-auto text-[15px]">
        {pending.map((s) => (
          <QueueLink key={s.session_id} href={`${baseHref}/${s.session_id}`} student={s} current={s.session_id === currentId} done={false} />
        ))}
        {done.length > 0 && (
          <details open={pending.length === 0 || currentIsDone} className="group">
            <summary className="cursor-pointer list-none px-4 py-2.5 text-sm font-medium text-[var(--color-primary-light)] hover:underline">
              <span className="group-open:hidden">Lihat {done.length} yang sudah dinilai</span>
              <span className="hidden group-open:inline">Sembunyikan yang sudah dinilai</span>
            </summary>
            {done.map((s) => (
              <QueueLink key={s.session_id} href={`${baseHref}/${s.session_id}`} student={s} current={s.session_id === currentId} done />
            ))}
          </details>
        )}
      </div>
    </nav>
  );
}
