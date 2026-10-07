"use client";

import { useState } from "react";
import { durationDiscountTiers, maxDurationMonths, type DurationOption } from "@/lib/marketing";

/**
 * Pilih jumlah bulan langganan sendiri (mis. 2, 4, 5 bulan) — stepper −/+ plus
 * input angka, dibatasi 1..maxDurationMonths. Dipakai di Landing Page dan
 * halaman Langganan supaya perilaku & keterangan diskonnya selalu sama.
 */
export default function CustomMonthsPicker({
  value,
  onChange,
  durations,
}: {
  value: number;
  onChange: (months: number) => void;
  durations: DurationOption[];
}) {
  const max = maxDurationMonths(durations);
  // Teks sementara saat mengetik (boleh kosong/di luar batas); nilai baru
  // dikirim ke atas hanya bila sah, dan input kembali ke nilai sah saat blur.
  const [draft, setDraft] = useState<string | null>(null);
  const tiers = durationDiscountTiers(durations);

  const step = (delta: number) => {
    setDraft(null);
    onChange(Math.min(max, Math.max(1, value + delta)));
  };

  const btnCls =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] text-lg font-bold transition-colors hover:bg-[var(--color-surface-light)] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Kurangi satu bulan" className={btnCls} disabled={value <= 1} onClick={() => step(-1)}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          aria-label="Jumlah bulan"
          value={draft ?? String(value)}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = Number(e.target.value);
            if (Number.isInteger(n) && n >= 1 && n <= max) onChange(n);
          }}
          onBlur={() => setDraft(null)}
          className="h-9 w-16 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-center text-sm font-bold"
        />
        <button type="button" aria-label="Tambah satu bulan" className={btnCls} disabled={value >= max} onClick={() => step(1)}>
          +
        </button>
        <span className="text-sm text-[var(--color-text-muted)]">bulan</span>
      </div>
      <p className="text-center text-[11px] text-[var(--color-text-muted)]">
        Bebas 1–{max} bulan.
        {tiers.length > 0 && (
          <>
            {" "}Diskon otomatis:{" "}
            {tiers
              .map((t) => `${t.from === t.to ? t.from : `${t.from}–${t.to}`} bln −${Math.round(t.discount * 100)}%`)
              .join(" · ")}
          </>
        )}
      </p>
    </div>
  );
}
