"use client";

import React from "react";

export type Dir = "up" | "down" | "left" | "right";

/** Chip skor/rekor kecil. */
export function StatChip({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-center">
      <p className="text-[9px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">{label}</p>
      <p className="font-display text-sm font-bold leading-none">{value}</p>
    </div>
  );
}

/** Tombol kecil sekunder. */
export function MiniButton({
  children,
  onClick,
  variant = "ghost",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "ghost" | "primary";
}) {
  const cls =
    variant === "primary"
      ? "bg-emerald-600 text-white hover:bg-emerald-500"
      : "border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]";
  return (
    <button type="button" onClick={onClick} className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${cls}`}>
      {children}
    </button>
  );
}

/** D-pad layar (panah) untuk 2048 & Snake. */
export function DPad({ onDir }: { onDir: (dir: Dir) => void }) {
  const btn =
    "flex h-9 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)] active:scale-95";
  return (
    <div className="mx-auto mt-3 grid w-32 grid-cols-3 gap-1.5">
      <span />
      <button type="button" aria-label="Atas" onClick={() => onDir("up")} className={btn}>↑</button>
      <span />
      <button type="button" aria-label="Kiri" onClick={() => onDir("left")} className={btn}>←</button>
      <button type="button" aria-label="Bawah" onClick={() => onDir("down")} className={btn}>↓</button>
      <button type="button" aria-label="Kanan" onClick={() => onDir("right")} className={btn}>→</button>
    </div>
  );
}

/** Deteksi arah swipe dari sepasang titik sentuh. */
export function swipeDir(dx: number, dy: number, threshold = 24): Dir | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}
