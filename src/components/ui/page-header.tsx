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
          <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] text-[var(--color-text-muted)] sm:flex">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-sm font-medium text-[var(--color-text-muted)]">
              {eyebrow}
            </p>
          )}
          <h1 className="text-[28px] font-semibold leading-tight text-[var(--color-text)] sm:text-[32px]">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-base text-[var(--color-text-muted)]">
              {description}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
