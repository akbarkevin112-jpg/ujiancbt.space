"use client";

import { useState } from "react";

const COUNTRIES = [
  { name: "Indonesia", capital: "Jakarta", region: "Asia Tenggara", pop: "275 Juta" },
  { name: "Malaysia", capital: "Kuala Lumpur", region: "Asia Tenggara", pop: "33 Juta" },
  { name: "Jepang", capital: "Tokyo", region: "Asia Timur", pop: "125 Juta" },
  { name: "Amerika Serikat", capital: "Washington D.C.", region: "Amerika Utara", pop: "331 Juta" },
  { name: "Inggris", capital: "London", region: "Eropa Barat", pop: "67 Juta" },
  { name: "Jerman", capital: "Berlin", region: "Eropa Barat", pop: "83 Juta" },
  { name: "Mesir", capital: "Kairo", region: "Afrika Utara", pop: "109 Juta" },
  { name: "Australia", capital: "Canberra", region: "Oseania", pop: "25 Juta" },
  { name: "Brasil", capital: "Brasília", region: "Amerika Selatan", pop: "214 Juta" },
  { name: "India", capital: "New Delhi", region: "Asia Selatan", pop: "1.4 Miliar" },
];

export default function CountryProfilesExtension() {
  const [search, setSearch] = useState("");
  const filtered = COUNTRIES.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex h-full w-full flex-col p-1">
      <input
        type="text"
        placeholder="Cari negara..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {filtered.map((c, i) => (
          <div key={i} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <h4 className="text-sm font-bold text-[var(--color-text)] mb-2">{c.name}</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[var(--color-text-muted)] block">Ibu Kota</span>
                <span className="font-semibold text-[var(--color-text)]">{c.capital}</span>
              </div>
              <div>
                <span className="text-[var(--color-text-muted)] block">Kawasan</span>
                <span className="font-semibold text-[var(--color-text)]">{c.region}</span>
              </div>
              <div className="col-span-2">
                <span className="text-[var(--color-text-muted)] block">Populasi</span>
                <span className="font-semibold text-[var(--color-text)]">{c.pop}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
