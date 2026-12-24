import React from "react";
import clsx from "clsx";

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral" | "purple";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

// Label status berlatar warna: hijau = beres, kuning = perlu diperhatikan,
// merah = bermasalah, biru = sedang berjalan, abu = netral.
const variantStyles: Record<BadgeVariant, { text: string; mark: "check" | "dot" | null }> = {
  success: { text: "border-[var(--color-success-fg)]/35 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]", mark: "check" },
  warning: { text: "border-[var(--color-warning-fg)]/35 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]", mark: "dot" },
  danger: { text: "border-[var(--color-danger-fg)]/35 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]", mark: "dot" },
  info: { text: "border-[var(--color-info-fg)]/35 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]", mark: "dot" },
  neutral: { text: "border-[var(--color-neutral-fg)]/30 bg-[var(--color-neutral-bg)] text-[var(--color-neutral-fg)]", mark: null },
  purple: { text: "border-[var(--color-accent-fg)]/35 bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]", mark: "dot" },
};

export default function Badge({ children, variant = "neutral", dot = false, className }: BadgeProps) {
  const style = variantStyles[variant];
  // `dot` dipertahankan untuk kompatibilitas; tanda kini selalu tampil sesuai jenisnya.
  void dot;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] border px-2 py-0.5 text-[13px] font-semibold leading-5",
        style.text,
        className
      )}
    >
      {style.mark === "check" && (
        <svg aria-hidden="true" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l4 4 10-10" />
        </svg>
      )}
      {style.mark === "dot" && <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ─── Pre-mapped status badge for exam sessions ─── */
type SessionStatus = "login" | "in_progress" | "submitted" | "time_expired" | "exit_verified";

const statusMap: Record<SessionStatus, { label: string; variant: BadgeVariant }> = {
  login:         { label: "Login",         variant: "neutral" },
  in_progress:   { label: "Mengerjakan",   variant: "info" },
  submitted:     { label: "Selesai",       variant: "success" },
  time_expired:  { label: "Waktu Habis",   variant: "warning" },
  exit_verified: { label: "Selesai",       variant: "success" },
};

export function StatusBadge({ status }: { status: string }) {
  const mapped = statusMap[status as SessionStatus] || { label: status, variant: "neutral" as BadgeVariant };
  return (
    <Badge variant={mapped.variant} dot>
      {mapped.label}
    </Badge>
  );
}
