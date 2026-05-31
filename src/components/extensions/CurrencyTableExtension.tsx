"use client";

import { useState } from "react";

const CURRENCIES = [
  { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp" },
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "CAD", name: "Canadian Dollar", symbol: "C$" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "RM" },
  { code: "SAR", name: "Saudi Riyal", symbol: "﷼" },
];

export default function CurrencyTableExtension() {
  const [search, setSearch] = useState("");

  const filtered = CURRENCIES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex h-full w-full flex-col p-1">
      <input
        type="text"
        placeholder="Cari mata uang..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex-1 overflow-y-auto pr-1 space-y-2">
        {filtered.map((c) => (
          <div
            key={c.code}
            className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2 shadow-sm"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-bold text-lg">
              {c.symbol}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="truncate text-sm font-bold text-[var(--color-text)]">{c.code}</h4>
              <p className="text-xs text-[var(--color-text-muted)] truncate">{c.name}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        *Hanya data simbol, bukan nilai tukar real-time.
      </p>
    </div>
  );
}
