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
  success: { bg: "bg-emerald-500/15", text: "text-emerald-400", dot: "bg-emerald-400" },
  warning: { bg: "bg-amber-500/15", text: "text-amber-400", dot: "bg-amber-400" },
  danger:  { bg: "bg-red-500/15", text: "text-red-400", dot: "bg-red-400" },
  info:    { bg: "bg-blue-500/15", text: "text-blue-400", dot: "bg-blue-400" },
  neutral: { bg: "bg-slate-500/15", text: "text-slate-400", dot: "bg-slate-400" },
  purple:  { bg: "bg-purple-500/15", text: "text-purple-400", dot: "bg-purple-400" },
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
  exit_verified: { label: "Keluar",        variant: "purple" },
};

export function StatusBadge({ status }: { status: string }) {
  const mapped = statusMap[status as SessionStatus] || { label: status, variant: "neutral" as BadgeVariant };
  return (
    <Badge variant={mapped.variant} dot>
      {mapped.label}
    </Badge>
  );
}
