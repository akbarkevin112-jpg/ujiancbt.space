"use client";

import clsx from "clsx";

export interface FilterTile<K extends string> {
  key: K;
  label: string;
  value: number | string;
  sub?: string;
  /** Angka & keterangan merah: butuh perhatian. */
  alert?: boolean;
  /** Warna penanda di samping label, sama artinya dengan warna label status. */
  tone?: "info" | "success" | "warning" | "danger";
}

const TONE_DOT = {
  info: "bg-[var(--color-info-fg)]",
  success: "bg-[var(--color-success-fg)]",
  warning: "bg-[var(--color-warning-fg)]",
  danger: "bg-[var(--color-danger-fg)]",
} as const;

/** Angka ringkasan yang sekaligus jadi saringan: satu kontrol, bukan angka + tab terpisah. */
export default function FilterTiles<K extends string>({
  tiles,
  active,
  onChange,
  label,
  className,
}: {
  tiles: FilterTile<K>[];
  active: K;
  onChange: (key: K) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={clsx("flex flex-wrap border-b border-[var(--color-border)]", className)}>
      {tiles.map((tile, i) => {
        const on = tile.key === active;
        return (
          <button
            key={tile.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(tile.key)}
            className={clsx(
              "focus-ring flex min-w-0 flex-[1_1_110px] flex-col justify-start border-b-[3px] px-4 pb-2 pt-2.5 text-left transition-colors",
              i > 0 && "border-l border-l-[var(--color-border)]",
              on
                ? "border-b-[var(--color-primary)] bg-[var(--color-info-bg)]"
                : "border-b-transparent hover:bg-[var(--color-surface-hover)]"
            )}
          >
            <span className={clsx("flex items-center gap-1.5 text-sm", on ? "font-semibold text-[var(--color-info-fg)]" : "text-[var(--color-text-muted)]")}>
              {tile.tone && <span aria-hidden="true" className={clsx("h-2 w-2 shrink-0 rounded-full", TONE_DOT[tile.tone])} />}
              {tile.label}
            </span>
            <span
              className={clsx(
                "block text-[28px] font-bold leading-tight tabular-nums",
                tile.alert && "text-[var(--color-danger-fg)]"
              )}
            >
              {tile.value}
            </span>
            {tile.sub && (
              <span
                className={clsx(
                  "block text-[13px]",
                  tile.alert ? "text-[var(--color-danger-fg)]" : "text-[var(--color-text-muted)]"
                )}
              >
                {tile.sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
