"use client";

import clsx from "clsx";

export interface FilterTile<K extends string> {
  key: K;
  label: string;
  value: number | string;
  sub?: string;
  /** Angka & keterangan merah: butuh perhatian. */
  alert?: boolean;
}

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
              "focus-ring min-w-0 flex-[1_1_110px] border-b-[3px] px-4 pb-2 pt-2.5 text-left transition-colors",
              i > 0 && "border-l border-l-[var(--color-border)]",
              on
                ? "border-b-[var(--color-text)] bg-[var(--color-surface-hover)]"
                : "border-b-transparent hover:bg-[var(--color-surface-hover)]"
            )}
          >
            <span className="block text-sm text-[var(--color-text-muted)]">{tile.label}</span>
            <span
              className={clsx(
                "block text-[28px] font-semibold leading-tight tabular-nums",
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
