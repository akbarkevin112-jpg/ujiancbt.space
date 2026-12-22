import React from "react";
import clsx from "clsx";

interface PageHeaderProps {
  /** @deprecated Tidak ditampilkan lagi (desain baru tanpa label di atas judul). */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Right-aligned actions (buttons, links) */
  actions?: React.ReactNode;
  /** @deprecated Tidak ditampilkan lagi (desain baru tanpa ikon judul). */
  icon?: React.ReactNode;
  className?: string;
}

export default function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div
      className={clsx(
        "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight text-[var(--color-text)] sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-base text-[var(--color-text-muted)]">{description}</p>}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
