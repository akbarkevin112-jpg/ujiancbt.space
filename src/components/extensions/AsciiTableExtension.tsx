"use client";

import { useMemo, useState } from "react";

const NAMES: Record<number, string> = {
  0: "NUL", 1: "SOH", 2: "STX", 3: "ETX", 4: "EOT", 5: "ENQ", 6: "ACK", 7: "BEL",
  8: "BS", 9: "HT (Tab)", 10: "LF (\\n)", 11: "VT", 12: "FF", 13: "CR (\\r)", 14: "SO", 15: "SI",
  16: "DLE", 17: "DC1", 18: "DC2", 19: "DC3", 20: "DC4", 21: "NAK", 22: "SYN", 23: "ETB",
  24: "CAN", 25: "EM", 26: "SUB", 27: "ESC", 28: "FS", 29: "GS", 30: "RS", 31: "US",
  32: "Spasi", 127: "DEL",
};

interface Row {
  dec: number;
  hex: string;
  display: string;
  special: boolean;
  search: string;
}

const ROWS: Row[] = Array.from({ length: 128 }, (_, dec) => {
  const hex = dec.toString(16).toUpperCase().padStart(2, "0");
  const named = NAMES[dec];
  const display = named ?? String.fromCharCode(dec);
  return { dec, hex, display, special: !!named, search: `${dec} ${hex} ${display}`.toLowerCase() };
});

export default function AsciiTableExtension() {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ROWS;
    return ROWS.filter((r) => r.search.includes(q) || (search.length === 1 && String.fromCharCode(r.dec) === search));
  }, [search]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari (mis. A, 65, 41, Tab)..."
        className="w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {filtered.map((r) => (
          <div key={r.dec} className="flex items-center gap-2 border-b border-[var(--color-border)]/50 py-1.5">
            <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md bg-[var(--color-surface-light)] px-1.5 font-mono text-sm font-bold">
              {r.display}
            </span>
            <span className="flex-1 text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">
              {r.special ? "kontrol/khusus" : "karakter"}
            </span>
            <span className="shrink-0 font-mono text-sm">Dec {r.dec}</span>
            <span className="w-14 shrink-0 text-right font-mono text-sm text-[var(--color-text-muted)]">0x{r.hex}</span>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Tidak ditemukan.</p>
        )}
      </div>
    </div>
  );
}
