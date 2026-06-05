import React from "react";
import clsx from "clsx";

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral" | "purple";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, { bg: string; text: string; dot: string }> = {
  success: { bg: "bg-[var(--color-success-bg)]", text: "text-[var(--color-success-fg)]", dot: "bg-[var(--color-success-fg)]" },
  warning: { bg: "bg-[var(--color-warning-bg)]", text: "text-[var(--color-warning-fg)]", dot: "bg-[var(--color-warning-fg)]" },
  danger:  { bg: "bg-[var(--color-danger-bg)]",  text: "text-[var(--color-danger-fg)]",  dot: "bg-[var(--color-danger-fg)]" },
  info:    { bg: "bg-[var(--color-info-bg)]",    text: "text-[var(--color-info-fg)]",    dot: "bg-[var(--color-info-fg)]" },
  neutral: { bg: "bg-[var(--color-neutral-bg)]", text: "text-[var(--color-neutral-fg)]", dot: "bg-[var(--color-neutral-fg)]" },
  purple:  { bg: "bg-[var(--color-accent-bg)]",  text: "text-[var(--color-accent-fg)]",  dot: "bg-[var(--color-accent-fg)]" },
};

export default function Badge({ children, variant = "neutral", dot = false, className }: BadgeProps) {
  const style = variantStyles[variant];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        style.bg,
        style.text,
        className
      )}
    >
      {dot && <span className={clsx("h-1.5 w-1.5 rounded-full", style.dot)} />}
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
