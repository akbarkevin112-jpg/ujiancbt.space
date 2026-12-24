"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

// Estimasi tinggi menu untuk menentukan flip ke atas saat dekat tepi bawah layar.
const MENU_HEIGHT_ESTIMATE = 220;
const GAP = 4;

interface MenuCoords {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export function DropdownMenu({
  trigger,
  label = "Aksi lainnya",
  align = "right",
  children,
  className,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    // Flip ke atas bila tidak cukup ruang di bawah.
    const flipUp = rect.bottom + MENU_HEIGHT_ESTIMATE > window.innerHeight;

    const next: MenuCoords = flipUp
      ? { bottom: window.innerHeight - rect.top + GAP }
      : { top: rect.bottom + GAP };

    if (align === "right") {
      next.right = window.innerWidth - rect.right;
    } else {
      next.left = rect.left;
    }

    setCoords(next);
  }, [align]);

  // Hitung posisi sebelum paint saat menu dibuka (hindari "loncat").
  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  // Outside-click, Escape, reposisi saat scroll/resize — hanya ketika terbuka.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    // capture: true agar menangkap scroll dari kontainer mana pun (mis. tabel).
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  return (
    <div className={clsx("inline-block text-left", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className={clsx(
          "focus-ring inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]",
          !trigger && "h-[34px] w-[34px] border border-[var(--color-border-light)] bg-[var(--color-surface)] shadow-token-sm"
        )}
      >
        {trigger ?? (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <path d="M4.5 11.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5.5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5.5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
          </svg>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            onClick={() => setOpen(false)}
            style={{ position: "fixed", zIndex: 80, ...coords }}
            className="animate-dialog-in min-w-[12rem] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] py-1.5 shadow-token-lg"
          >
            {children}
          </div>,
          document.body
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
    "flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[15px] transition-colors",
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
