import React from "react";
import clsx from "clsx";

type ButtonVariant = "primary" | "accent" | "secondary" | "soft" | "success" | "danger" | "dangerSoft" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

// Warna menandai jenis aksi, tanpa gradasi:
// primary = aksi utama, soft = aksi lanjutan, success = setujui/aktifkan,
// danger = hapus/mendesak, dangerSoft = tolak, secondary = netral, ghost = pelengkap.
const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "border border-[var(--color-primary)] bg-[var(--color-primary)] text-white hover:border-[var(--color-primary-hover)] hover:bg-[var(--color-primary-hover)]",
  accent:
    "border border-[var(--color-accent)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)]",
  secondary:
    "border border-[var(--color-border-light)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-token-sm hover:border-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]",
  soft:
    "border border-[var(--color-info-fg)]/45 bg-[var(--color-info-bg)] text-[var(--color-info-fg)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white",
  success:
    "border border-[#1f7a4f] bg-[#1f7a4f] text-white hover:border-[#17603d] hover:bg-[#17603d]",
  danger:
    "border border-[var(--color-danger)] bg-[var(--color-danger)] text-white hover:opacity-90",
  dangerSoft:
    "border border-[var(--color-danger-fg)]/45 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)] hover:border-[var(--color-danger)] hover:bg-[var(--color-danger)] hover:text-white",
  ghost:
    "border border-transparent bg-[var(--color-neutral-bg)] text-[var(--color-primary-light)] hover:bg-[var(--color-surface-hover)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-sm gap-1.5 rounded-[var(--radius-md)]",
  md: "px-4 py-2 text-[15px] gap-2 rounded-[var(--radius-md)]",
  lg: "px-5 py-2.5 text-[15px] gap-2 rounded-[var(--radius-md)]",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  children,
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center font-semibold transition-colors duration-150 focus-ring",
        "disabled:pointer-events-none disabled:opacity-50",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
}
