"use client";

import { useState } from "react";

export default function LogTableExtension() {
  const [base, setBase] = useState(10);
  const nums = Array.from({ length: 20 }, (_, i) => i + 1);

  return (
    <div className="flex h-full w-full flex-col p-1">
      <div className="flex items-center gap-2 mb-3">
        <label className="text-xs font-bold text-[var(--color-text-muted)]">Basis Log:</label>
        <select
          value={base}
          onChange={(e) => setBase(Number(e.target.value))}
          className="rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] px-2 py-1 text-sm outline-none"
        >
          <option value={10}>Logaritma Biasa (Basis 10)</option>
          <option value={Math.E}>Logaritma Natural (ln)</option>
          <option value={2}>Logaritma Biner (Basis 2)</option>
        </select>
      </div>
      <div className="flex-1 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
        <table className="w-full text-center text-sm">
          <thead className="sticky top-0 bg-[var(--color-surface)] shadow-sm">
            <tr>
              <th className="p-2 border-b border-[var(--color-border)] font-bold text-[var(--color-primary)]">x</th>
              <th className="p-2 border-b border-[var(--color-border)] font-bold">{base === Math.E ? "ln(x)" : `log${base}(x)`}</th>
            </tr>
          </thead>
          <tbody>
            {nums.map(n => {
              const val = Math.log(n) / Math.log(base);
              return (
                <tr key={n} className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-primary)]/5">
                  <td className="p-2 font-bold text-[var(--color-text-muted)]">{n}</td>
                  <td className="p-2 font-mono">{val.toFixed(4)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
