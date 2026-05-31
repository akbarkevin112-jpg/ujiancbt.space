"use client";

import { useState } from "react";

const FORMULAS = [
  {
    category: "Matematika",
    items: [
      { name: "Luas Lingkaran", formula: "A = πr²" },
      { name: "Keliling Lingkaran", formula: "C = 2πr" },
      { name: "Teorema Pythagoras", formula: "c² = a² + b²" },
      { name: "Rumus ABC", formula: "x = (-b ± √(b² - 4ac)) / 2a" },
    ]
  },
  {
    category: "Fisika",
    items: [
      { name: "Hukum Newton II", formula: "F = m · a" },
      { name: "Energi Kinetik", formula: "Ek = ½mv²" },
      { name: "Energi Potensial", formula: "Ep = mgh" },
      { name: "Hukum Ohm", formula: "V = I · R" },
    ]
  },
  {
    category: "Kimia",
    items: [
      { name: "Molaritas", formula: "M = n / V" },
      { name: "Hukum Gas Ideal", formula: "PV = nRT" },
      { name: "pH Asam Kuat", formula: "pH = -log[H+]" },
    ]
  }
];

export default function FormulaSheetExtension() {
  const [activeTab, setActiveTab] = useState("Matematika");

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex border-b border-[var(--color-border)] mb-3 overflow-x-auto">
        {FORMULAS.map(f => (
          <button
            key={f.category}
            onClick={() => setActiveTab(f.category)}
            className={`px-3 py-2 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
              activeTab === f.category 
                ? "border-[var(--color-primary)] text-[var(--color-primary)]" 
                : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {f.category}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto px-1 space-y-3">
        {FORMULAS.find(f => f.category === activeTab)?.items.map((item, i) => (
          <div key={i} className="rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3">
            <p className="text-xs text-[var(--color-text-muted)] mb-1">{item.name}</p>
            <p className="font-mono text-sm text-[var(--color-text)] font-semibold">{item.formula}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
