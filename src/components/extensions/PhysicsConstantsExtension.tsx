"use client";

import { useState } from "react";

const CONSTANTS = [
  { name: "Kecepatan Cahaya (c)", value: "299,792,458", unit: "m/s" },
  { name: "Konstanta Gravitasi (G)", value: "6.67430 × 10^-11", unit: "m³/kg·s²" },
  { name: "Konstanta Planck (h)", value: "6.62607 × 10^-34", unit: "J·s" },
  { name: "Konstanta Avogadro (N_A)", value: "6.02214 × 10^23", unit: "mol^-1" },
  { name: "Konstanta Boltzmann (k)", value: "1.38065 × 10^-23", unit: "J/K" },
  { name: "Massa Elektron (m_e)", value: "9.10938 × 10^-31", unit: "kg" },
  { name: "Massa Proton (m_p)", value: "1.67262 × 10^-27", unit: "kg" },
  { name: "Muatan Elementer (e)", value: "1.60217 × 10^-19", unit: "C" },
  { name: "Konstanta Gas Ideal (R)", value: "8.31446", unit: "J/(mol·K)" },
  { name: "Permitivitas Vakum (ε_0)", value: "8.85418 × 10^-12", unit: "F/m" },
];

export default function PhysicsConstantsExtension() {
  const [search, setSearch] = useState("");
  const filtered = CONSTANTS.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex h-full w-full flex-col p-1">
      <input
        type="text"
        placeholder="Cari konstanta..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {filtered.map((c, i) => (
          <div key={i} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <h4 className="text-sm font-bold text-[var(--color-text)] mb-1">{c.name}</h4>
            <div className="flex justify-between items-end">
              <span className="font-mono text-sm text-[var(--color-primary)]">{c.value}</span>
              <span className="text-xs text-[var(--color-text-muted)] font-mono">{c.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
