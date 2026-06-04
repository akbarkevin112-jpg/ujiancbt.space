"use client";

import { useMemo, useState } from "react";

interface Element {
  atomic: number;
  symbol: string;
  name: string;
  mass: number;
  group: string;
  /** Nama alternatif (Inggris/Latin) agar bisa ikut tercari. */
  alias?: string;
}

// Tabel periodik lengkap (118 unsur). Nama Indonesia + alias Inggris/Latin.
const ELEMENTS: Element[] = [
  { atomic: 1, symbol: "H", name: "Hidrogen", mass: 1.008, group: "nonmetal", alias: "Hydrogen" },
  { atomic: 2, symbol: "He", name: "Helium", mass: 4.0026, group: "noble" },
  { atomic: 3, symbol: "Li", name: "Litium", mass: 6.94, group: "alkali", alias: "Lithium" },
  { atomic: 4, symbol: "Be", name: "Berilium", mass: 9.0122, group: "alkaline", alias: "Beryllium" },
  { atomic: 5, symbol: "B", name: "Boron", mass: 10.81, group: "metalloid" },
  { atomic: 6, symbol: "C", name: "Karbon", mass: 12.011, group: "nonmetal", alias: "Carbon" },
  { atomic: 7, symbol: "N", name: "Nitrogen", mass: 14.007, group: "nonmetal" },
  { atomic: 8, symbol: "O", name: "Oksigen", mass: 15.999, group: "nonmetal", alias: "Oxygen" },
  { atomic: 9, symbol: "F", name: "Fluorin", mass: 18.998, group: "halogen", alias: "Fluorine" },
  { atomic: 10, symbol: "Ne", name: "Neon", mass: 20.18, group: "noble" },
  { atomic: 11, symbol: "Na", name: "Natrium", mass: 22.99, group: "alkali", alias: "Sodium" },
  { atomic: 12, symbol: "Mg", name: "Magnesium", mass: 24.305, group: "alkaline" },
  { atomic: 13, symbol: "Al", name: "Aluminium", mass: 26.982, group: "posttransition", alias: "Aluminum" },
  { atomic: 14, symbol: "Si", name: "Silikon", mass: 28.085, group: "metalloid", alias: "Silicon" },
  { atomic: 15, symbol: "P", name: "Fosfor", mass: 30.974, group: "nonmetal", alias: "Phosphorus" },
  { atomic: 16, symbol: "S", name: "Belerang", mass: 32.06, group: "nonmetal", alias: "Sulfur Sulphur" },
  { atomic: 17, symbol: "Cl", name: "Klorin", mass: 35.45, group: "halogen", alias: "Chlorine" },
  { atomic: 18, symbol: "Ar", name: "Argon", mass: 39.95, group: "noble" },
  { atomic: 19, symbol: "K", name: "Kalium", mass: 39.098, group: "alkali", alias: "Potassium" },
  { atomic: 20, symbol: "Ca", name: "Kalsium", mass: 40.078, group: "alkaline", alias: "Calcium" },
  { atomic: 21, symbol: "Sc", name: "Skandium", mass: 44.956, group: "transition", alias: "Scandium" },
  { atomic: 22, symbol: "Ti", name: "Titanium", mass: 47.867, group: "transition" },
  { atomic: 23, symbol: "V", name: "Vanadium", mass: 50.942, group: "transition" },
  { atomic: 24, symbol: "Cr", name: "Kromium", mass: 51.996, group: "transition", alias: "Chromium" },
  { atomic: 25, symbol: "Mn", name: "Mangan", mass: 54.938, group: "transition", alias: "Manganese" },
  { atomic: 26, symbol: "Fe", name: "Besi", mass: 55.845, group: "transition", alias: "Iron Ferrum" },
  { atomic: 27, symbol: "Co", name: "Kobalt", mass: 58.933, group: "transition", alias: "Cobalt" },
  { atomic: 28, symbol: "Ni", name: "Nikel", mass: 58.693, group: "transition", alias: "Nickel" },
  { atomic: 29, symbol: "Cu", name: "Tembaga", mass: 63.546, group: "transition", alias: "Copper Cuprum" },
  { atomic: 30, symbol: "Zn", name: "Seng", mass: 65.38, group: "transition", alias: "Zinc" },
  { atomic: 31, symbol: "Ga", name: "Galium", mass: 69.723, group: "posttransition", alias: "Gallium" },
  { atomic: 32, symbol: "Ge", name: "Germanium", mass: 72.63, group: "metalloid" },
  { atomic: 33, symbol: "As", name: "Arsen", mass: 74.922, group: "metalloid", alias: "Arsenic" },
  { atomic: 34, symbol: "Se", name: "Selenium", mass: 78.971, group: "nonmetal" },
  { atomic: 35, symbol: "Br", name: "Bromin", mass: 79.904, group: "halogen", alias: "Bromine" },
  { atomic: 36, symbol: "Kr", name: "Kripton", mass: 83.798, group: "noble", alias: "Krypton" },
  { atomic: 37, symbol: "Rb", name: "Rubidium", mass: 85.468, group: "alkali" },
  { atomic: 38, symbol: "Sr", name: "Stronsium", mass: 87.62, group: "alkaline", alias: "Strontium" },
  { atomic: 39, symbol: "Y", name: "Itrium", mass: 88.906, group: "transition", alias: "Yttrium" },
  { atomic: 40, symbol: "Zr", name: "Zirkonium", mass: 91.224, group: "transition", alias: "Zirconium" },
  { atomic: 41, symbol: "Nb", name: "Niobium", mass: 92.906, group: "transition" },
  { atomic: 42, symbol: "Mo", name: "Molibdenum", mass: 95.95, group: "transition", alias: "Molybdenum" },
  { atomic: 43, symbol: "Tc", name: "Teknesium", mass: 98, group: "transition", alias: "Technetium" },
  { atomic: 44, symbol: "Ru", name: "Rutenium", mass: 101.07, group: "transition", alias: "Ruthenium" },
  { atomic: 45, symbol: "Rh", name: "Rodium", mass: 102.91, group: "transition", alias: "Rhodium" },
  { atomic: 46, symbol: "Pd", name: "Paladium", mass: 106.42, group: "transition", alias: "Palladium" },
  { atomic: 47, symbol: "Ag", name: "Perak", mass: 107.87, group: "transition", alias: "Silver Argentum" },
  { atomic: 48, symbol: "Cd", name: "Kadmium", mass: 112.41, group: "transition", alias: "Cadmium" },
  { atomic: 49, symbol: "In", name: "Indium", mass: 114.82, group: "posttransition" },
  { atomic: 50, symbol: "Sn", name: "Timah", mass: 118.71, group: "posttransition", alias: "Tin Stannum" },
  { atomic: 51, symbol: "Sb", name: "Antimon", mass: 121.76, group: "metalloid", alias: "Antimony Stibium" },
  { atomic: 52, symbol: "Te", name: "Telurium", mass: 127.6, group: "metalloid", alias: "Tellurium" },
  { atomic: 53, symbol: "I", name: "Iodin", mass: 126.9, group: "halogen", alias: "Yodium Iodine" },
  { atomic: 54, symbol: "Xe", name: "Xenon", mass: 131.29, group: "noble" },
  { atomic: 55, symbol: "Cs", name: "Sesium", mass: 132.91, group: "alkali", alias: "Cesium Caesium" },
  { atomic: 56, symbol: "Ba", name: "Barium", mass: 137.33, group: "alkaline" },
  { atomic: 57, symbol: "La", name: "Lantanum", mass: 138.91, group: "lanthanide", alias: "Lanthanum" },
  { atomic: 58, symbol: "Ce", name: "Serium", mass: 140.12, group: "lanthanide", alias: "Cerium" },
  { atomic: 59, symbol: "Pr", name: "Praseodimium", mass: 140.91, group: "lanthanide", alias: "Praseodymium" },
  { atomic: 60, symbol: "Nd", name: "Neodimium", mass: 144.24, group: "lanthanide", alias: "Neodymium" },
  { atomic: 61, symbol: "Pm", name: "Prometium", mass: 145, group: "lanthanide", alias: "Promethium" },
  { atomic: 62, symbol: "Sm", name: "Samarium", mass: 150.36, group: "lanthanide" },
  { atomic: 63, symbol: "Eu", name: "Europium", mass: 151.96, group: "lanthanide" },
  { atomic: 64, symbol: "Gd", name: "Gadolinium", mass: 157.25, group: "lanthanide" },
  { atomic: 65, symbol: "Tb", name: "Terbium", mass: 158.93, group: "lanthanide" },
  { atomic: 66, symbol: "Dy", name: "Disprosium", mass: 162.5, group: "lanthanide", alias: "Dysprosium" },
  { atomic: 67, symbol: "Ho", name: "Holmium", mass: 164.93, group: "lanthanide" },
  { atomic: 68, symbol: "Er", name: "Erbium", mass: 167.26, group: "lanthanide" },
  { atomic: 69, symbol: "Tm", name: "Tulium", mass: 168.93, group: "lanthanide", alias: "Thulium" },
  { atomic: 70, symbol: "Yb", name: "Iterbium", mass: 173.05, group: "lanthanide", alias: "Ytterbium" },
  { atomic: 71, symbol: "Lu", name: "Lutesium", mass: 174.97, group: "lanthanide", alias: "Lutetium" },
  { atomic: 72, symbol: "Hf", name: "Hafnium", mass: 178.49, group: "transition" },
  { atomic: 73, symbol: "Ta", name: "Tantalum", mass: 180.95, group: "transition" },
  { atomic: 74, symbol: "W", name: "Wolfram", mass: 183.84, group: "transition", alias: "Tungsten" },
  { atomic: 75, symbol: "Re", name: "Renium", mass: 186.21, group: "transition", alias: "Rhenium" },
  { atomic: 76, symbol: "Os", name: "Osmium", mass: 190.23, group: "transition" },
  { atomic: 77, symbol: "Ir", name: "Iridium", mass: 192.22, group: "transition" },
  { atomic: 78, symbol: "Pt", name: "Platina", mass: 195.08, group: "transition", alias: "Platinum" },
  { atomic: 79, symbol: "Au", name: "Emas", mass: 196.97, group: "transition", alias: "Gold Aurum" },
  { atomic: 80, symbol: "Hg", name: "Raksa", mass: 200.59, group: "transition", alias: "Merkuri Mercury Hydrargyrum" },
  { atomic: 81, symbol: "Tl", name: "Talium", mass: 204.38, group: "posttransition", alias: "Thallium" },
  { atomic: 82, symbol: "Pb", name: "Timbal", mass: 207.2, group: "posttransition", alias: "Lead Plumbum" },
  { atomic: 83, symbol: "Bi", name: "Bismut", mass: 208.98, group: "posttransition", alias: "Bismuth" },
  { atomic: 84, symbol: "Po", name: "Polonium", mass: 209, group: "posttransition" },
  { atomic: 85, symbol: "At", name: "Astatin", mass: 210, group: "halogen", alias: "Astatine" },
  { atomic: 86, symbol: "Rn", name: "Radon", mass: 222, group: "noble" },
  { atomic: 87, symbol: "Fr", name: "Fransium", mass: 223, group: "alkali", alias: "Francium" },
  { atomic: 88, symbol: "Ra", name: "Radium", mass: 226, group: "alkaline" },
  { atomic: 89, symbol: "Ac", name: "Aktinium", mass: 227, group: "actinide", alias: "Actinium" },
  { atomic: 90, symbol: "Th", name: "Torium", mass: 232.04, group: "actinide", alias: "Thorium" },
  { atomic: 91, symbol: "Pa", name: "Protaktinium", mass: 231.04, group: "actinide", alias: "Protactinium" },
  { atomic: 92, symbol: "U", name: "Uranium", mass: 238.03, group: "actinide" },
  { atomic: 93, symbol: "Np", name: "Neptunium", mass: 237, group: "actinide" },
  { atomic: 94, symbol: "Pu", name: "Plutonium", mass: 244, group: "actinide" },
  { atomic: 95, symbol: "Am", name: "Amerisium", mass: 243, group: "actinide", alias: "Americium" },
  { atomic: 96, symbol: "Cm", name: "Kurium", mass: 247, group: "actinide", alias: "Curium" },
  { atomic: 97, symbol: "Bk", name: "Berkelium", mass: 247, group: "actinide" },
  { atomic: 98, symbol: "Cf", name: "Kalifornium", mass: 251, group: "actinide", alias: "Californium" },
  { atomic: 99, symbol: "Es", name: "Einsteinium", mass: 252, group: "actinide" },
  { atomic: 100, symbol: "Fm", name: "Fermium", mass: 257, group: "actinide" },
  { atomic: 101, symbol: "Md", name: "Mendelevium", mass: 258, group: "actinide" },
  { atomic: 102, symbol: "No", name: "Nobelium", mass: 259, group: "actinide" },
  { atomic: 103, symbol: "Lr", name: "Lawrensium", mass: 266, group: "actinide", alias: "Lawrencium" },
  { atomic: 104, symbol: "Rf", name: "Ruterfordium", mass: 267, group: "transition", alias: "Rutherfordium" },
  { atomic: 105, symbol: "Db", name: "Dubnium", mass: 268, group: "transition" },
  { atomic: 106, symbol: "Sg", name: "Seaborgium", mass: 269, group: "transition" },
  { atomic: 107, symbol: "Bh", name: "Bohrium", mass: 270, group: "transition" },
  { atomic: 108, symbol: "Hs", name: "Hasium", mass: 269, group: "transition", alias: "Hassium" },
  { atomic: 109, symbol: "Mt", name: "Meitnerium", mass: 278, group: "unknown" },
  { atomic: 110, symbol: "Ds", name: "Darmstadtium", mass: 281, group: "unknown" },
  { atomic: 111, symbol: "Rg", name: "Roentgenium", mass: 282, group: "unknown" },
  { atomic: 112, symbol: "Cn", name: "Kopernisium", mass: 285, group: "transition", alias: "Copernicium" },
  { atomic: 113, symbol: "Nh", name: "Nihonium", mass: 286, group: "posttransition" },
  { atomic: 114, symbol: "Fl", name: "Flerovium", mass: 289, group: "posttransition" },
  { atomic: 115, symbol: "Mc", name: "Moskovium", mass: 290, group: "posttransition", alias: "Moscovium" },
  { atomic: 116, symbol: "Lv", name: "Livermorium", mass: 293, group: "posttransition" },
  { atomic: 117, symbol: "Ts", name: "Tenesin", mass: 294, group: "halogen", alias: "Tennessine" },
  { atomic: 118, symbol: "Og", name: "Oganeson", mass: 294, group: "noble", alias: "Oganesson" },
];

const GROUP_COLORS: Record<string, string> = {
  nonmetal: "bg-green-500/20 text-green-700",
  noble: "bg-purple-500/20 text-purple-700",
  alkali: "bg-red-500/20 text-red-700",
  alkaline: "bg-orange-500/20 text-orange-700",
  metalloid: "bg-teal-500/20 text-teal-700",
  halogen: "bg-yellow-500/20 text-yellow-700",
  transition: "bg-blue-500/20 text-blue-700",
  posttransition: "bg-slate-500/20 text-slate-700",
  lanthanide: "bg-pink-500/20 text-pink-700",
  actinide: "bg-rose-500/20 text-rose-700",
  metal: "bg-blue-500/20 text-blue-700",
  unknown: "bg-gray-300/40 text-gray-700",
};

export default function PeriodicTableExtension() {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ELEMENTS;
    return ELEMENTS.filter(
      (el) =>
        el.name.toLowerCase().includes(q) ||
        el.symbol.toLowerCase() === q ||
        el.symbol.toLowerCase().includes(q) ||
        String(el.atomic) === q ||
        (el.alias ?? "").toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col p-1">
      <input
        type="text"
        placeholder="Cari unsur (Oksigen, Au, 79, Gold)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-2 w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)]"
      />
      <p className="mb-2 shrink-0 text-center text-[10px] text-[var(--color-text-muted)]">
        {filtered.length} dari {ELEMENTS.length} unsur
      </p>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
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
            <div className="min-w-0 flex-1">
              <h4 className="truncate text-sm font-bold text-[var(--color-text)]">{el.name}</h4>
              <p className="text-xs text-[var(--color-text-muted)]">Massa: {el.mass}</p>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Unsur tidak ditemukan.</p>
        )}
      </div>
    </div>
  );
}
