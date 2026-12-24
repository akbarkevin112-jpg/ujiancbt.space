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
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-sm",
        hover && "transition-colors duration-150 hover:border-[var(--color-border-light)]",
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
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-token-sm",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
          <p className={clsx("mt-0.5 text-[28px] font-bold leading-tight tabular-nums", trendColor)}>{value}</p>
          {sub && <p className="mt-0.5 text-[13px] text-[var(--color-text-muted)]">{sub}</p>}
        </div>
        {icon && (
          <div className="text-[var(--color-text-muted)]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
