import React from "react";
import clsx from "clsx";

interface PageHeaderProps {
  /** Small uppercase label above the title */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Right-aligned actions (buttons, links) */
  actions?: React.ReactNode;
  /** Optional leading icon shown in a gradient tile */
  icon?: React.ReactNode;
  className?: string;
}

export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  icon,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={clsx(
        "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-4">
        {icon && (
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-gradient-brand text-white shadow-token-sm sm:flex">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-muted)]">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
