"use client";

import { useMemo, useState } from "react";

interface Prov {
  provinsi: string;
  ibukota: string;
  pulau: string;
}

const PROVINCES: Prov[] = [
  { provinsi: "Aceh", ibukota: "Banda Aceh", pulau: "Sumatra" },
  { provinsi: "Sumatera Utara", ibukota: "Medan", pulau: "Sumatra" },
  { provinsi: "Sumatera Barat", ibukota: "Padang", pulau: "Sumatra" },
  { provinsi: "Riau", ibukota: "Pekanbaru", pulau: "Sumatra" },
  { provinsi: "Kepulauan Riau", ibukota: "Tanjungpinang", pulau: "Sumatra" },
  { provinsi: "Jambi", ibukota: "Jambi", pulau: "Sumatra" },
  { provinsi: "Bengkulu", ibukota: "Bengkulu", pulau: "Sumatra" },
  { provinsi: "Sumatera Selatan", ibukota: "Palembang", pulau: "Sumatra" },
  { provinsi: "Kepulauan Bangka Belitung", ibukota: "Pangkalpinang", pulau: "Sumatra" },
  { provinsi: "Lampung", ibukota: "Bandar Lampung", pulau: "Sumatra" },
  { provinsi: "Banten", ibukota: "Serang", pulau: "Jawa" },
  { provinsi: "DKI Jakarta", ibukota: "Jakarta", pulau: "Jawa" },
  { provinsi: "Jawa Barat", ibukota: "Bandung", pulau: "Jawa" },
  { provinsi: "Jawa Tengah", ibukota: "Semarang", pulau: "Jawa" },
  { provinsi: "DI Yogyakarta", ibukota: "Yogyakarta", pulau: "Jawa" },
  { provinsi: "Jawa Timur", ibukota: "Surabaya", pulau: "Jawa" },
  { provinsi: "Bali", ibukota: "Denpasar", pulau: "Bali & Nusa Tenggara" },
  { provinsi: "Nusa Tenggara Barat", ibukota: "Mataram", pulau: "Bali & Nusa Tenggara" },
  { provinsi: "Nusa Tenggara Timur", ibukota: "Kupang", pulau: "Bali & Nusa Tenggara" },
  { provinsi: "Kalimantan Barat", ibukota: "Pontianak", pulau: "Kalimantan" },
  { provinsi: "Kalimantan Tengah", ibukota: "Palangka Raya", pulau: "Kalimantan" },
  { provinsi: "Kalimantan Selatan", ibukota: "Banjarbaru", pulau: "Kalimantan" },
  { provinsi: "Kalimantan Timur", ibukota: "Samarinda", pulau: "Kalimantan" },
  { provinsi: "Kalimantan Utara", ibukota: "Tanjung Selor", pulau: "Kalimantan" },
  { provinsi: "Sulawesi Utara", ibukota: "Manado", pulau: "Sulawesi" },
  { provinsi: "Gorontalo", ibukota: "Gorontalo", pulau: "Sulawesi" },
  { provinsi: "Sulawesi Tengah", ibukota: "Palu", pulau: "Sulawesi" },
  { provinsi: "Sulawesi Barat", ibukota: "Mamuju", pulau: "Sulawesi" },
  { provinsi: "Sulawesi Selatan", ibukota: "Makassar", pulau: "Sulawesi" },
  { provinsi: "Sulawesi Tenggara", ibukota: "Kendari", pulau: "Sulawesi" },
  { provinsi: "Maluku", ibukota: "Ambon", pulau: "Maluku" },
  { provinsi: "Maluku Utara", ibukota: "Sofifi", pulau: "Maluku" },
  { provinsi: "Papua", ibukota: "Jayapura", pulau: "Papua" },
  { provinsi: "Papua Barat", ibukota: "Manokwari", pulau: "Papua" },
  { provinsi: "Papua Selatan", ibukota: "Merauke", pulau: "Papua" },
  { provinsi: "Papua Tengah", ibukota: "Nabire", pulau: "Papua" },
  { provinsi: "Papua Pegunungan", ibukota: "Wamena", pulau: "Papua" },
  { provinsi: "Papua Barat Daya", ibukota: "Sorong", pulau: "Papua" },
];

const PULAU = ["Semua", "Sumatra", "Jawa", "Bali & Nusa Tenggara", "Kalimantan", "Sulawesi", "Maluku", "Papua"];

export default function IndonesiaMapExtension() {
  const [search, setSearch] = useState("");
  const [pulau, setPulau] = useState("Semua");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PROVINCES.filter((p) => {
      if (pulau !== "Semua" && p.pulau !== pulau) return false;
      if (!q) return true;
      return p.provinsi.toLowerCase().includes(q) || p.ibukota.toLowerCase().includes(q) || p.pulau.toLowerCase().includes(q);
    });
  }, [search, pulau]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari provinsi / ibu kota..."
        className="w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex shrink-0 gap-1 overflow-x-auto pb-1">
        {PULAU.map((p) => (
          <button
            key={p}
            onClick={() => setPulau(p)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              pulau === p ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <p className="shrink-0 text-center text-[10px] text-[var(--color-text-muted)]">{filtered.length} dari 38 provinsi</p>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {filtered.map((p) => (
          <div key={p.provinsi} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">{p.provinsi}</p>
              <span className="shrink-0 rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{p.pulau}</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">Ibu kota: <span className="font-semibold text-[var(--color-text)]">{p.ibukota}</span></p>
          </div>
        ))}
        {filtered.length === 0 && <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Tidak ditemukan.</p>}
      </div>
    </div>
  );
}
