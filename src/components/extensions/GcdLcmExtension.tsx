"use client";

import { useMemo, useState } from "react";

function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
}
function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs((a / gcd(a, b)) * b);
}

export default function GcdLcmExtension() {
  const [input, setInput] = useState("");

  const res = useMemo(() => {
    const nums = input
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    if (nums.length < 2) return null;
    const fpb = nums.reduce((a, b) => gcd(a, b));
    const kpk = nums.reduce((a, b) => lcm(a, b));
    return { nums, fpb, kpk };
  }, [input]);

  return (
    <div className="flex h-full w-full flex-col gap-3 text-[var(--color-text)]">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--color-text-muted)]">Masukkan 2+ bilangan bulat positif</label>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="contoh: 12 18 24"
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary-light)]"
        />
      </div>
      {!res ? (
        <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">Masukkan minimal 2 bilangan.</p>
      ) : (
        <div className="space-y-2">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">FPB (Faktor Persekutuan Terbesar)</p>
            <p className="text-2xl font-bold text-[var(--color-primary)]">{res.fpb}</p>
          </div>
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">KPK (Kelipatan Persekutuan Terkecil)</p>
            <p className="text-2xl font-bold text-[var(--color-primary)]">{res.kpk.toLocaleString("id-ID")}</p>
          </div>
          <p className="text-center text-[10px] text-[var(--color-text-muted)]">dari {res.nums.join(", ")}</p>
        </div>
      )}
    </div>
  );
}
