import React from "react";
import clsx from "clsx";

/* ─── Table Wrapper ─── */
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={clsx("overflow-x-auto rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)]", className)}>
      <table className="w-full text-left text-sm text-[var(--color-text)]">{children}</table>
    </div>
  );
}

/* ─── Table Head ─── */
export function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <tr className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
        {children}
      </tr>
    </thead>
  );
}

/* ─── Table Body ─── */
export function TableBody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-[var(--color-border)]">{children}</tbody>;
}

/* ─── Table Row ─── */
interface TableRowProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export function TableRow({ children, className, onClick }: TableRowProps) {
  return (
    <tr
      className={clsx(
        "transition-colors duration-100",
        onClick && "cursor-pointer hover:bg-[var(--color-surface-hover)]",
        className
      )}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}

/* ─── Table Cell ─── */
interface TableCellProps {
  children: React.ReactNode;
  className?: string;
  header?: boolean;
}

export function TableCell({ children, className, header }: TableCellProps) {
  const Tag = header ? "th" : "td";
  return (
    <Tag className={clsx("px-4 py-3", header && "font-semibold", className)}>
      {children}
    </Tag>
  );
}
