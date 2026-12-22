import React from "react";
import clsx from "clsx";

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral" | "purple";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

// Status ditulis seperti coretan guru: teks berwarna dengan tanda kecil, bukan pil.
// Hijau tidak dipakai; "beres" cukup tinta biasa dengan centang.
const variantStyles: Record<BadgeVariant, { text: string; mark: "check" | "dot" | null }> = {
  success: { text: "text-[var(--color-text)]", mark: "check" },
  warning: { text: "text-[var(--color-danger-fg)]", mark: "dot" },
  danger: { text: "text-[var(--color-danger-fg)]", mark: "dot" },
  info: { text: "text-[var(--color-info-fg)]", mark: "dot" },
  neutral: { text: "text-[var(--color-text-muted)]", mark: null },
  purple: { text: "text-[var(--color-accent-fg)]", mark: "dot" },
};

export default function Badge({ children, variant = "neutral", dot = false, className }: BadgeProps) {
  const style = variantStyles[variant];
  // `dot` dipertahankan untuk kompatibilitas; tanda kini selalu tampil sesuai jenisnya.
  void dot;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium",
        style.text,
        className
      )}
    >
      {style.mark === "check" && (
        <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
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
