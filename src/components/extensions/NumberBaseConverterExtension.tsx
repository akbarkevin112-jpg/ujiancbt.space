"use client";

import { useState } from "react";

type Base = 2 | 8 | 10 | 16;
const BASES: { base: Base; label: string }[] = [
  { base: 2, label: "Biner (2)" },
  { base: 8, label: "Oktal (8)" },
  { base: 10, label: "Desimal (10)" },
  { base: 16, label: "Heksadesimal (16)" },
];
const VALID: Record<Base, RegExp> = {
  2: /^[01]+$/,
  8: /^[0-7]+$/,
  10: /^[0-9]+$/,
  16: /^[0-9a-fA-F]+$/,
};

export default function NumberBaseConverterExtension() {
  const [value, setValue] = useState("");
  const [base, setBase] = useState<Base>(10);

  const clean = value.trim();
  const valid = clean === "" || VALID[base].test(clean);
  const decimal = valid && clean !== "" ? parseInt(clean, base) : null;

  return (
    <div className="flex h-full w-full flex-col gap-3 text-[var(--color-text)]">
      <div className="space-y-2">
        <label className="text-xs font-semibold text-[var(--color-text-muted)]">Masukkan bilangan</label>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="contoh: 1010"
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary-light)]"
        />
        <div className="flex flex-wrap gap-1.5">
          {BASES.map((b) => (
            <button
              key={b.base}
              onClick={() => setBase(b.base)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                base === b.base ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {clean !== "" && !valid && (
        <p className="rounded-md bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-danger-fg)]">
          Bukan angka yang valid untuk basis {base}.
        </p>
      )}

      <div className="space-y-2">
        {BASES.map((b) => (
          <div key={b.base} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
            <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">{b.label}</p>
            <p className="break-all font-mono text-sm font-bold">
              {decimal === null ? "—" : decimal.toString(b.base).toUpperCase()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
