import React from "react";
import clsx from "clsx";

/* ─── Base Card ─── */
interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
}

const paddings = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

export function Card({ children, className, padding = "md" }: CardProps) {
  return (
    <div
      className={clsx(
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)]",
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
  className?: string;
}

export function StatCard({ label, value, icon, trend, className }: StatCardProps) {
  const trendColor =
    trend === "up"
      ? "text-emerald-400"
      : trend === "down"
        ? "text-red-400"
        : "text-[var(--color-text)]";

  return (
    <div
      className={clsx(
        "rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--color-text-muted)]">
            {label}
          </p>
          <p className={clsx("mt-1.5 text-2xl font-bold", trendColor)}>{value}</p>
        </div>
        {icon && (
          <div className="rounded-[var(--radius-lg)] bg-[var(--color-surface)] p-2.5 text-[var(--color-text-muted)]">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
