"use client";

import { useMemo, useState } from "react";

interface Negara {
  negara: string;
  ibukota: string;
  benua: string;
}

const COUNTRIES: Negara[] = [
  // Asia
  { negara: "Indonesia", ibukota: "Jakarta", benua: "Asia" },
  { negara: "Malaysia", ibukota: "Kuala Lumpur", benua: "Asia" },
  { negara: "Singapura", ibukota: "Singapura", benua: "Asia" },
  { negara: "Thailand", ibukota: "Bangkok", benua: "Asia" },
  { negara: "Filipina", ibukota: "Manila", benua: "Asia" },
  { negara: "Vietnam", ibukota: "Hanoi", benua: "Asia" },
  { negara: "Myanmar", ibukota: "Naypyidaw", benua: "Asia" },
  { negara: "Kamboja", ibukota: "Phnom Penh", benua: "Asia" },
  { negara: "Laos", ibukota: "Vientiane", benua: "Asia" },
  { negara: "Brunei Darussalam", ibukota: "Bandar Seri Begawan", benua: "Asia" },
  { negara: "Timor Leste", ibukota: "Dili", benua: "Asia" },
  { negara: "India", ibukota: "New Delhi", benua: "Asia" },
  { negara: "Tiongkok (China)", ibukota: "Beijing", benua: "Asia" },
  { negara: "Jepang", ibukota: "Tokyo", benua: "Asia" },
  { negara: "Korea Selatan", ibukota: "Seoul", benua: "Asia" },
  { negara: "Korea Utara", ibukota: "Pyongyang", benua: "Asia" },
  { negara: "Arab Saudi", ibukota: "Riyadh", benua: "Asia" },
  { negara: "Uni Emirat Arab", ibukota: "Abu Dhabi", benua: "Asia" },
  { negara: "Turki", ibukota: "Ankara", benua: "Asia" },
  { negara: "Iran", ibukota: "Teheran", benua: "Asia" },
  { negara: "Irak", ibukota: "Baghdad", benua: "Asia" },
  { negara: "Pakistan", ibukota: "Islamabad", benua: "Asia" },
  { negara: "Bangladesh", ibukota: "Dhaka", benua: "Asia" },
  { negara: "Afghanistan", ibukota: "Kabul", benua: "Asia" },
  { negara: "Qatar", ibukota: "Doha", benua: "Asia" },
  // Eropa
  { negara: "Inggris", ibukota: "London", benua: "Eropa" },
  { negara: "Prancis", ibukota: "Paris", benua: "Eropa" },
  { negara: "Jerman", ibukota: "Berlin", benua: "Eropa" },
  { negara: "Italia", ibukota: "Roma", benua: "Eropa" },
  { negara: "Spanyol", ibukota: "Madrid", benua: "Eropa" },
  { negara: "Belanda", ibukota: "Amsterdam", benua: "Eropa" },
  { negara: "Belgia", ibukota: "Brussel", benua: "Eropa" },
  { negara: "Swiss", ibukota: "Bern", benua: "Eropa" },
  { negara: "Rusia", ibukota: "Moskow", benua: "Eropa" },
  { negara: "Portugal", ibukota: "Lisbon", benua: "Eropa" },
  { negara: "Yunani", ibukota: "Athena", benua: "Eropa" },
  { negara: "Swedia", ibukota: "Stockholm", benua: "Eropa" },
  { negara: "Norwegia", ibukota: "Oslo", benua: "Eropa" },
  { negara: "Denmark", ibukota: "Kopenhagen", benua: "Eropa" },
  { negara: "Polandia", ibukota: "Warsawa", benua: "Eropa" },
  { negara: "Austria", ibukota: "Wina", benua: "Eropa" },
  { negara: "Ukraina", ibukota: "Kyiv", benua: "Eropa" },
  { negara: "Finlandia", ibukota: "Helsinki", benua: "Eropa" },
  { negara: "Irlandia", ibukota: "Dublin", benua: "Eropa" },
  // Afrika
  { negara: "Mesir", ibukota: "Kairo", benua: "Afrika" },
  { negara: "Afrika Selatan", ibukota: "Pretoria", benua: "Afrika" },
  { negara: "Nigeria", ibukota: "Abuja", benua: "Afrika" },
  { negara: "Kenya", ibukota: "Nairobi", benua: "Afrika" },
  { negara: "Maroko", ibukota: "Rabat", benua: "Afrika" },
  { negara: "Aljazair", ibukota: "Aljir", benua: "Afrika" },
  { negara: "Ethiopia", ibukota: "Addis Ababa", benua: "Afrika" },
  { negara: "Ghana", ibukota: "Accra", benua: "Afrika" },
  { negara: "Tanzania", ibukota: "Dodoma", benua: "Afrika" },
  { negara: "Sudan", ibukota: "Khartoum", benua: "Afrika" },
  { negara: "Libya", ibukota: "Tripoli", benua: "Afrika" },
  // Amerika
  { negara: "Amerika Serikat", ibukota: "Washington, D.C.", benua: "Amerika Utara" },
  { negara: "Kanada", ibukota: "Ottawa", benua: "Amerika Utara" },
  { negara: "Meksiko", ibukota: "Mexico City", benua: "Amerika Utara" },
  { negara: "Kuba", ibukota: "Havana", benua: "Amerika Utara" },
  { negara: "Brasil", ibukota: "Brasilia", benua: "Amerika Selatan" },
  { negara: "Argentina", ibukota: "Buenos Aires", benua: "Amerika Selatan" },
  { negara: "Chili", ibukota: "Santiago", benua: "Amerika Selatan" },
  { negara: "Peru", ibukota: "Lima", benua: "Amerika Selatan" },
  { negara: "Kolombia", ibukota: "Bogota", benua: "Amerika Selatan" },
  { negara: "Venezuela", ibukota: "Caracas", benua: "Amerika Selatan" },
  // Oseania
  { negara: "Australia", ibukota: "Canberra", benua: "Oseania" },
  { negara: "Selandia Baru", ibukota: "Wellington", benua: "Oseania" },
  { negara: "Papua Nugini", ibukota: "Port Moresby", benua: "Oseania" },
  { negara: "Fiji", ibukota: "Suva", benua: "Oseania" },
];

const BENUA = ["Semua", "Asia", "Eropa", "Afrika", "Amerika Utara", "Amerika Selatan", "Oseania"];

export default function WorldMapExtension() {
  const [search, setSearch] = useState("");
  const [benua, setBenua] = useState("Semua");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COUNTRIES.filter((c) => {
      if (benua !== "Semua" && c.benua !== benua) return false;
      if (!q) return true;
      return c.negara.toLowerCase().includes(q) || c.ibukota.toLowerCase().includes(q) || c.benua.toLowerCase().includes(q);
    });
  }, [search, benua]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari negara / ibu kota..."
        className="w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex shrink-0 gap-1 overflow-x-auto pb-1">
        {BENUA.map((b) => (
          <button
            key={b}
            onClick={() => setBenua(b)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              benua === b ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {b}
          </button>
        ))}
      </div>
      <p className="shrink-0 text-center text-[10px] text-[var(--color-text-muted)]">{filtered.length} negara</p>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
        {filtered.map((c) => (
          <div key={c.negara} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">{c.negara}</p>
              <span className="shrink-0 rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{c.benua}</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">Ibu kota: <span className="font-semibold text-[var(--color-text)]">{c.ibukota}</span></p>
          </div>
        ))}
        {filtered.length === 0 && <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Tidak ditemukan.</p>}
      </div>
    </div>
  );
}
