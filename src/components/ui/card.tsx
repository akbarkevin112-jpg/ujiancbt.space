import React from "react";
import clsx from "clsx";

/* ─── Base Card ─── */
interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
  /** Adds a subtle lift on hover (use for clickable cards) */
  hover?: boolean;
}

const paddings = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

export function Card({ children, className, padding = "md", hover = false }: CardProps) {
  return (
    <div
      className={clsx(
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-sm",
        hover &&
          "transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--color-accent-light)]/50 hover:shadow-token-md",
        paddings[padding],
        className
      )}
    >
      {children}
    </div>
  );
}

/* ─── Stat Card ─── */
interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: "up" | "down" | "neutral";
  /** Sub-teks kecil di bawah nilai (mis. "+2 minggu ini") */
  sub?: React.ReactNode;
  className?: string;
}

export function StatCard({ label, value, icon, trend, sub, className }: StatCardProps) {
  const trendColor =
    trend === "up"
      ? "text-[var(--color-success-fg)]"
      : trend === "down"
        ? "text-[var(--color-danger-fg)]"
        : "text-[var(--color-text)]";

  return (
    <div
      className={clsx(
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-token-md",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            {label}
          </p>
          <p className={clsx("mt-1.5 font-display text-2xl font-bold", trendColor)}>{value}</p>
          {sub && <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{sub}</p>}
        </div>
        {icon && (
          <div className="rounded-[var(--radius-lg)] bg-[var(--color-accent-bg)] p-2.5 text-[var(--color-accent-fg)]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
