"use client";

import { useState } from "react";

const ELEMENTS = [
  { atomic: 1, symbol: "H", name: "Hidrogen", mass: 1.008, group: "nonmetal" },
  { atomic: 2, symbol: "He", name: "Helium", mass: 4.0026, group: "noble" },
  { atomic: 3, symbol: "Li", name: "Litium", mass: 6.94, group: "alkali" },
  { atomic: 4, symbol: "Be", name: "Berilium", mass: 9.0122, group: "alkaline" },
  { atomic: 5, symbol: "B", name: "Boron", mass: 10.81, group: "metalloid" },
  { atomic: 6, symbol: "C", name: "Karbon", mass: 12.011, group: "nonmetal" },
  { atomic: 7, symbol: "N", name: "Nitrogen", mass: 14.007, group: "nonmetal" },
  { atomic: 8, symbol: "O", name: "Oksigen", mass: 15.999, group: "nonmetal" },
  { atomic: 9, symbol: "F", name: "Fluorin", mass: 18.998, group: "halogen" },
  { atomic: 10, symbol: "Ne", name: "Neon", mass: 20.180, group: "noble" },
  { atomic: 11, symbol: "Na", name: "Natrium", mass: 22.990, group: "alkali" },
  { atomic: 12, symbol: "Mg", name: "Magnesium", mass: 24.305, group: "alkaline" },
  { atomic: 13, symbol: "Al", name: "Aluminium", mass: 26.982, group: "metal" },
  { atomic: 14, symbol: "Si", name: "Silikon", mass: 28.085, group: "metalloid" },
  { atomic: 15, symbol: "P", name: "Fosfor", mass: 30.974, group: "nonmetal" },
  { atomic: 16, symbol: "S", name: "Belerang", mass: 32.06, group: "nonmetal" },
  { atomic: 17, symbol: "Cl", name: "Klorin", mass: 35.45, group: "halogen" },
  { atomic: 18, symbol: "Ar", name: "Argon", mass: 39.95, group: "noble" },
  { atomic: 19, symbol: "K", name: "Kalium", mass: 39.098, group: "alkali" },
  { atomic: 20, symbol: "Ca", name: "Kalsium", mass: 40.078, group: "alkaline" },
];

const GROUP_COLORS: Record<string, string> = {
  nonmetal: "bg-green-500/20 text-green-700",
  noble: "bg-purple-500/20 text-purple-700",
  alkali: "bg-red-500/20 text-red-700",
  alkaline: "bg-orange-500/20 text-orange-700",
  metalloid: "bg-teal-500/20 text-teal-700",
  halogen: "bg-yellow-500/20 text-yellow-700",
  metal: "bg-blue-500/20 text-blue-700",
};

export default function PeriodicTableExtension() {
  const [search, setSearch] = useState("");

  const filtered = ELEMENTS.filter(
    (el) =>
      el.name.toLowerCase().includes(search.toLowerCase()) ||
      el.symbol.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex h-full w-full flex-col p-1">
      <input
        type="text"
        placeholder="Cari unsur (mis. Oksigen, Au)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex-1 overflow-y-auto pr-1 space-y-2">
        {filtered.map((el) => (
          <div
            key={el.atomic}
            className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2 shadow-sm"
          >
            <div
              className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-md font-bold ${
                GROUP_COLORS[el.group] || "bg-gray-100 text-gray-800"
              }`}
            >
              <span className="text-[10px] leading-none opacity-80">{el.atomic}</span>
              <span className="text-lg leading-none">{el.symbol}</span>
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="truncate text-sm font-bold text-[var(--color-text)]">{el.name}</h4>
              <p className="text-xs text-[var(--color-text-muted)]">Massa: {el.mass}</p>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-xs text-[var(--color-text-muted)] py-4">
            Unsur tidak ditemukan.
          </p>
        )}
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        *Hanya menampilkan 20 unsur pertama untuk versi beta.
      </p>
    </div>
  );
}
