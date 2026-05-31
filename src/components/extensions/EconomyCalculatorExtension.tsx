"use client";

import { useState } from "react";

export default function EconomyCalculatorExtension() {
  const [modal, setModal] = useState(1000000);
  const [rate, setRate] = useState(5);
  const [years, setYears] = useState(1);
  const [type, setType] = useState("tunggal");

  const hitung = () => {
    if (type === "tunggal") {
      return modal * (1 + (rate / 100) * years);
    } else {
      return modal * Math.pow(1 + rate / 100, years);
    }
  };

  const hasil = hitung();
  const bunga = hasil - modal;

  return (
    <div className="flex h-full w-full flex-col p-2 space-y-3">
      <div>
        <label className="text-xs font-bold text-[var(--color-text-muted)]">Modal Awal (Rp)</label>
        <input
          type="number"
          value={modal}
          onChange={(e) => setModal(Number(e.target.value))}
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm outline-none mt-1"
        />
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-xs font-bold text-[var(--color-text-muted)]">Bunga (%)</label>
          <input
            type="number"
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm outline-none mt-1"
          />
        </div>
        <div className="flex-1">
          <label className="text-xs font-bold text-[var(--color-text-muted)]">Waktu (Tahun)</label>
          <input
            type="number"
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm outline-none mt-1"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-bold text-[var(--color-text-muted)]">Jenis Bunga</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm outline-none mt-1"
        >
          <option value="tunggal">Bunga Tunggal</option>
          <option value="majemuk">Bunga Majemuk</option>
        </select>
      </div>

      <div className="mt-4 rounded-xl border border-[var(--color-primary-light)]/30 bg-[var(--color-primary)]/5 p-4 text-center shadow-inner flex-1 flex flex-col justify-center">
        <p className="text-xs text-[var(--color-text-muted)] mb-1">Total Akhir</p>
        <h3 className="text-2xl font-bold text-[var(--color-primary)]">
          Rp {hasil.toLocaleString('id-ID', { maximumFractionDigits: 0 })}
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] mt-2">
          Total Bunga: Rp {bunga.toLocaleString('id-ID', { maximumFractionDigits: 0 })}
        </p>
      </div>
    </div>
  );
}
