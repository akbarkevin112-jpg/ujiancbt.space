"use client";

import { useState } from "react";

function fmt(x: number): string {
  if (Number.isInteger(x)) return String(x);
  return x.toFixed(4).replace(/\.?0+$/, "");
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col items-center gap-1">
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onWheel={(e) => e.currentTarget.blur()}
        className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-center font-mono text-base outline-none focus:border-[var(--color-primary-light)]"
      />
      <span className="text-[10px] font-bold text-[var(--color-text-muted)]">{label}</span>
    </label>
  );
}

export default function QuadraticSolverExtension() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [c, setC] = useState("");

  const na = parseFloat(a);
  const nb = parseFloat(b);
  const nc = parseFloat(c);
  const allFilled = a !== "" && b !== "" && c !== "";
  const ok = allFilled && !Number.isNaN(na) && !Number.isNaN(nb) && !Number.isNaN(nc);

  let body: React.ReactNode = (
    <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">Isi nilai a, b, dan c.</p>
  );

  if (ok && na === 0) {
    body = <p className="rounded-md bg-[var(--color-warning-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-warning-fg)]">Nilai a tidak boleh 0 (bukan persamaan kuadrat).</p>;
  } else if (ok) {
    const D = nb * nb - 4 * na * nc;
    let jenis = "";
    let akar: string[] = [];
    if (D > 0) {
      jenis = "Dua akar real berbeda";
      const s = Math.sqrt(D);
      akar = [fmt((-nb + s) / (2 * na)), fmt((-nb - s) / (2 * na))];
    } else if (D === 0) {
      jenis = "Akar kembar (real)";
      akar = [fmt(-nb / (2 * na))];
    } else {
      jenis = "Akar imajiner (kompleks)";
      const re = fmt(-nb / (2 * na));
      const im = fmt(Math.sqrt(-D) / (2 * na));
      akar = [`${re} + ${im}i`, `${re} − ${im}i`];
    }
    body = (
      <div className="space-y-2 text-sm">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
          <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Diskriminan (D = b² − 4ac)</p>
          <p className="font-bold">{fmt(D)} — {jenis}</p>
        </div>
        {akar.map((x, i) => (
          <div key={i} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">{akar.length > 1 ? `x${i + 1}` : "x"}</p>
            <p className="font-mono font-bold">{x}</p>
          </div>
        ))}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
          <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Titik puncak (sumbu simetri)</p>
          <p className="font-mono font-bold">x = {fmt(-nb / (2 * na))}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col gap-3 text-[var(--color-text)]">
      <p className="text-center text-sm font-semibold">ax² + bx + c = 0</p>
      <div className="grid grid-cols-3 gap-2">
        <Field label="a" value={a} onChange={setA} />
        <Field label="b" value={b} onChange={setB} />
        <Field label="c" value={c} onChange={setC} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
    </div>
  );
}
