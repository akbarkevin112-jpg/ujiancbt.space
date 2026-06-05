// Badge status waktu ujian (Belum mulai / Aktif / Selesai). Dihitung dari
// waktu_mulai & waktu_selesai vs sekarang. Warna konsisten dengan dashboard.
// Murni (tanpa hook) → bisa dipakai di server maupun client component.

export type ExamTimeStatus = "Belum mulai" | "Aktif" | "Selesai";

export function getExamTimeStatus(
  waktuMulai: string,
  waktuSelesai: string,
  now: number = Date.now()
): ExamTimeStatus {
  const start = new Date(waktuMulai).getTime();
  const end = new Date(waktuSelesai).getTime();
  if (now < start) return "Belum mulai";
  if (now > end) return "Selesai";
  return "Aktif";
}

function statusClass(status: ExamTimeStatus): string {
  if (status === "Aktif")
    return "border-[var(--color-success)]/25 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]";
  if (status === "Belum mulai")
    return "border-[var(--color-info)]/25 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]";
  return "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]";
}

export default function ExamStatusBadge({
  waktuMulai,
  waktuSelesai,
  className = "",
}: {
  waktuMulai: string;
  waktuSelesai: string;
  className?: string;
}) {
  const status = getExamTimeStatus(waktuMulai, waktuSelesai);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${statusClass(status)} ${className}`}
    >
      {status === "Aktif" && (
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success-fg)] animate-pulse" aria-hidden />
      )}
      {status}
    </span>
  );
}
