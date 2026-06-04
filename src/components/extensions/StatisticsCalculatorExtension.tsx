"use client";

import { useMemo, useState } from "react";

function parseNumbers(s: string): number[] {
  return s
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => !Number.isNaN(n));
}

function fmt(x: number): string {
  if (Number.isInteger(x)) return String(x);
  return x.toFixed(4).replace(/\.?0+$/, "");
}

function Stat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2 ${wide ? "col-span-2" : ""}`}>
      <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">{label}</p>
      <p className="font-bold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

export default function StatisticsCalculatorExtension() {
  const [input, setInput] = useState("");

  const stats = useMemo(() => {
    const nums = parseNumbers(input);
    const n = nums.length;
    if (n === 0) return null;
    const sorted = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / n;
    const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const freq = new Map<number, number>();
    nums.forEach((x) => freq.set(x, (freq.get(x) || 0) + 1));
    let maxF = 0;
    freq.forEach((f) => {
      if (f > maxF) maxF = f;
    });
    const modes =
      maxF > 1
        ? [...freq.entries()].filter(([, f]) => f === maxF).map(([v]) => v).sort((a, b) => a - b)
        : [];
    const min = sorted[0];
    const max = sorted[n - 1];
    const variance = nums.reduce((a, x) => a + (x - mean) ** 2, 0) / n;
    return { n, sum, mean, median, modes, min, max, range: max - min, variance, std: Math.sqrt(variance) };
  }, [input]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={3}
        placeholder="Masukkan angka (pisah spasi/koma/enter). Contoh: 7 8 8 9 10"
        className="w-full shrink-0 resize-none rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!stats ? (
          <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">Masukkan data angka untuk dihitung.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Stat label="Banyak data (n)" value={String(stats.n)} />
            <Stat label="Jumlah (Σx)" value={fmt(stats.sum)} />
            <Stat label="Rata-rata" value={fmt(stats.mean)} />
            <Stat label="Median" value={fmt(stats.median)} />
            <Stat label="Modus" value={stats.modes.length ? stats.modes.map(fmt).join(", ") : "Tidak ada"} wide />
            <Stat label="Minimum" value={fmt(stats.min)} />
            <Stat label="Maksimum" value={fmt(stats.max)} />
            <Stat label="Jangkauan" value={fmt(stats.range)} />
            <Stat label="Varians" value={fmt(stats.variance)} />
            <Stat label="Simpangan baku" value={fmt(stats.std)} wide />
          </div>
        )}
      </div>
    </div>
  );
}
