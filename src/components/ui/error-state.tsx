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
      <div className="mb-4 rounded-full bg-[var(--color-danger-bg)] p-4">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="h-10 w-10 text-[var(--color-danger-fg)]"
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
  error:   "border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  warning: "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
  info:    "border-[var(--color-info)]/30 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]",
  success: "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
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
