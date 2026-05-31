import React from "react";
import clsx from "clsx";
import Button from "./button";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export default function ErrorState({
  title = "Terjadi Kesalahan",
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div className={clsx("flex flex-col items-center justify-center py-16 text-center", className)}>
      <div className="mb-4 rounded-full bg-red-500/10 p-4">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="h-10 w-10 text-red-400"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
          />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-[var(--color-text)]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[var(--color-text-muted)]">{message}</p>
      {onRetry && (
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Coba Lagi
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─── Inline Alert ─── */
type AlertVariant = "error" | "warning" | "info" | "success";

interface AlertProps {
  variant?: AlertVariant;
  children: React.ReactNode;
  className?: string;
}

const alertStyles: Record<AlertVariant, string> = {
  error:   "border-red-500/30 bg-red-500/10 text-red-400",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  info:    "border-blue-500/30 bg-blue-500/10 text-blue-400",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
};

export function Alert({ variant = "error", children, className }: AlertProps) {
  return (
    <div
      className={clsx(
        "rounded-[var(--radius-lg)] border px-4 py-3 text-sm",
        alertStyles[variant],
        className
      )}
    >
      {children}
    </div>
  );
}
