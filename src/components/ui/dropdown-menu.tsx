"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";

interface DropdownMenuProps {
  /** Custom trigger; defaults to a kebab (⋮) icon button */
  trigger?: React.ReactNode;
  label?: string;
  align?: "left" | "right";
  children: React.ReactNode;
  className?: string;
}

export function DropdownMenu({
  trigger,
  label = "Aksi lainnya",
  align = "right",
  children,
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className={clsx("relative inline-block text-left", className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
      >
        {trigger ?? (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
            <path d="M10 6a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm0 5.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm0 5.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
          </svg>
        )}
      </button>

      {open && (
        <div
          role="menu"
          onClick={() => setOpen(false)}
          className={clsx(
            "animate-dialog-in absolute z-50 mt-1 min-w-[10rem] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] py-1 shadow-token-lg",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

interface DropdownItemProps {
  onClick?: () => void;
  href?: string;
  tone?: "default" | "danger";
  icon?: React.ReactNode;
  children: React.ReactNode;
  disabled?: boolean;
}

export function DropdownItem({ onClick, href, tone = "default", icon, children, disabled }: DropdownItemProps) {
  const cls = clsx(
    "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors",
    tone === "danger"
      ? "text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)]"
      : "text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]",
    disabled && "pointer-events-none opacity-50"
  );

  const inner = (
    <>
      {icon && <span className="shrink-0 text-[var(--color-text-muted)]">{icon}</span>}
      {children}
    </>
  );

  if (href) {
    return (
      <Link href={href} role="menuitem" className={cls}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" role="menuitem" onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}
