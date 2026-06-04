"use client";

import { useMemo, useState } from "react";
import { parseFormula, molarMass, ATOMIC_MASSES } from "@/lib/atomic-masses";

function fmt(x: number, dp = 3): string {
  if (!Number.isFinite(x)) return "—";
  return x.toFixed(dp).replace(/\.?0+$/, "");
}

export default function MolarMassExtension() {
  const [formula, setFormula] = useState("");
  const [grams, setGrams] = useState("");
  const [moles, setMoles] = useState("");

  const parsed = useMemo(() => (formula.trim() ? parseFormula(formula) : null), [formula]);
  const valid = !!parsed && parsed.unknown.length === 0;
  const mr = valid ? molarMass(parsed!.counts) : null;

  const gNum = parseFloat(grams);
  const mNum = parseFloat(moles);
  const molFromGram = mr && !Number.isNaN(gNum) ? gNum / mr : null;
  const gramFromMol = mr && !Number.isNaN(mNum) ? mNum * mr : null;

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-3 overflow-y-auto text-[var(--color-text)]">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--color-text-muted)]">Rumus kimia</label>
        <input
          type="text"
          value={formula}
          onChange={(e) => setFormula(e.target.value)}
          placeholder="contoh: H2SO4, Ca(OH)2, C6H12O6"
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary-light)]"
        />
      </div>

      {formula.trim() && !parsed && (
        <p className="rounded-md bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-danger-fg)]">
          Format rumus tidak valid.
        </p>
      )}
      {parsed && parsed.unknown.length > 0 && (
        <p className="rounded-md bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-danger-fg)]">
          Unsur tidak dikenal: {parsed.unknown.join(", ")}
        </p>
      )}

      {valid && mr !== null && (
        <>
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Massa Molekul Relatif (Mr)</p>
            <p className="text-2xl font-bold text-[var(--color-primary)]">{fmt(mr, 3)} g/mol</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(parsed!.counts).map(([el, c]) => (
                <span key={el} className="rounded bg-[var(--color-surface)] px-1.5 py-0.5 text-[11px] font-mono">
                  {el}: {c} × {ATOMIC_MASSES[el]} = {fmt(ATOMIC_MASSES[el] * c, 3)}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
              <label className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Massa (gram) → mol</label>
              <input
                type="number"
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="massa dalam gram"
                className="mt-1 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-primary-light)]"
              />
              {molFromGram !== null && <p className="mt-1 text-sm font-bold">= {fmt(molFromGram, 4)} mol</p>}
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
              <label className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Mol → massa (gram)</label>
              <input
                type="number"
                value={moles}
                onChange={(e) => setMoles(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="jumlah mol"
                className="mt-1 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-primary-light)]"
              />
              {gramFromMol !== null && <p className="mt-1 text-sm font-bold">= {fmt(gramFromMol, 4)} gram</p>}
            </div>
          </div>
        </>
      )}

      {!formula.trim() && (
        <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Masukkan rumus kimia untuk menghitung Mr & konversi mol.</p>
      )}
    </div>
  );
}
