"use client";

import { useMemo, useState } from "react";
import { parseFormula, molarMass } from "@/lib/atomic-masses";

interface Mol {
  nama: string;
  rumus: string;
  bentuk: string;
  polar: string;
  ket: string;
}

const MOLECULES: Mol[] = [
  { nama: "Air", rumus: "H2O", bentuk: "Bengkok (V)", polar: "Polar", ket: "Pelarut universal" },
  { nama: "Karbon dioksida", rumus: "CO2", bentuk: "Linear", polar: "Nonpolar", ket: "Gas hasil respirasi" },
  { nama: "Karbon monoksida", rumus: "CO", bentuk: "Linear", polar: "Polar", ket: "Gas beracun" },
  { nama: "Amonia", rumus: "NH3", bentuk: "Piramida segitiga", polar: "Polar", ket: "Bahan pupuk" },
  { nama: "Metana", rumus: "CH4", bentuk: "Tetrahedral", polar: "Nonpolar", ket: "Gas alam" },
  { nama: "Oksigen", rumus: "O2", bentuk: "Diatomik linear", polar: "Nonpolar", ket: "Untuk pernapasan" },
  { nama: "Nitrogen", rumus: "N2", bentuk: "Diatomik linear", polar: "Nonpolar", ket: "78% udara" },
  { nama: "Hidrogen", rumus: "H2", bentuk: "Diatomik linear", polar: "Nonpolar", ket: "Gas paling ringan" },
  { nama: "Ozon", rumus: "O3", bentuk: "Bengkok", polar: "Polar", ket: "Lapisan pelindung UV" },
  { nama: "Asam klorida", rumus: "HCl", bentuk: "Linear", polar: "Polar", ket: "Asam kuat" },
  { nama: "Asam sulfat", rumus: "H2SO4", bentuk: "Tetrahedral", polar: "Polar", ket: "Asam kuat (aki)" },
  { nama: "Asam nitrat", rumus: "HNO3", bentuk: "Trigonal", polar: "Polar", ket: "Asam kuat" },
  { nama: "Asam asetat (cuka)", rumus: "CH3COOH", bentuk: "—", polar: "Polar", ket: "Cuka makan" },
  { nama: "Asam karbonat", rumus: "H2CO3", bentuk: "—", polar: "Polar", ket: "Dalam minuman bersoda" },
  { nama: "Natrium hidroksida", rumus: "NaOH", bentuk: "Ionik", polar: "Ionik", ket: "Basa kuat (soda api)" },
  { nama: "Natrium klorida", rumus: "NaCl", bentuk: "Kristal ionik", polar: "Ionik", ket: "Garam dapur" },
  { nama: "Kalsium karbonat", rumus: "CaCO3", bentuk: "Ionik", polar: "Ionik", ket: "Kapur/marmer" },
  { nama: "Kalsium oksida", rumus: "CaO", bentuk: "Ionik", polar: "Ionik", ket: "Kapur tohor" },
  { nama: "Glukosa", rumus: "C6H12O6", bentuk: "—", polar: "Polar", ket: "Gula darah" },
  { nama: "Sukrosa", rumus: "C12H22O11", bentuk: "—", polar: "Polar", ket: "Gula tebu" },
  { nama: "Etanol", rumus: "C2H5OH", bentuk: "—", polar: "Polar", ket: "Alkohol" },
  { nama: "Metanol", rumus: "CH3OH", bentuk: "—", polar: "Polar", ket: "Spiritus" },
  { nama: "Benzena", rumus: "C6H6", bentuk: "Heksagonal datar", polar: "Nonpolar", ket: "Pelarut organik" },
  { nama: "Urea", rumus: "CO(NH2)2", bentuk: "—", polar: "Polar", ket: "Pupuk nitrogen" },
  { nama: "Belerang dioksida", rumus: "SO2", bentuk: "Bengkok", polar: "Polar", ket: "Polutan udara" },
  { nama: "Hidrogen peroksida", rumus: "H2O2", bentuk: "—", polar: "Polar", ket: "Antiseptik/pemutih" },
];

function fmt(x: number): string {
  return x.toFixed(2).replace(/\.?0+$/, "");
}

export default function MoleculeViewerExtension() {
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MOLECULES.filter(
      (m) => !q || m.nama.toLowerCase().includes(q) || m.rumus.toLowerCase().includes(q) || m.ket.toLowerCase().includes(q)
    ).map((m) => {
      const parsed = parseFormula(m.rumus);
      const mr = parsed && parsed.unknown.length === 0 ? molarMass(parsed.counts) : null;
      return { ...m, mr };
    });
  }, [search]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari molekul (air, CO2, glukosa)..."
        className="w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {rows.map((m) => (
          <div key={m.rumus + m.nama} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-bold">{m.nama}</p>
              <p className="font-mono text-sm text-[var(--color-primary)]">{m.rumus}</p>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
              {m.mr !== null && <span>Mr ≈ <b className="text-[var(--color-text)]">{fmt(m.mr)}</b></span>}
              <span>Bentuk: <b className="text-[var(--color-text)]">{m.bentuk}</b></span>
              <span>{m.polar}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">{m.ket}</p>
          </div>
        ))}
        {rows.length === 0 && <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Tidak ditemukan.</p>}
      </div>
    </div>
  );
}
