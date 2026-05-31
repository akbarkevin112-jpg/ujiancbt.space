"use client";

import { useState } from "react";

type UnitCategory = "Panjang" | "Massa" | "Suhu";

const UNITS = {
  Panjang: ["Meter", "Kilometer", "Centimeter", "Mil", "Inci"],
  Massa: ["Kilogram", "Gram", "Pound", "Ounce"],
  Suhu: ["Celcius", "Fahrenheit", "Kelvin"],
};

const CONVERSIONS = {
  Panjang: {
    Meter: 1,
    Kilometer: 1000,
    Centimeter: 0.01,
    Mil: 1609.34,
    Inci: 0.0254,
  },
  Massa: {
    Kilogram: 1,
    Gram: 0.001,
    Pound: 0.453592,
    Ounce: 0.0283495,
  },
};

export default function UnitConverterExtension() {
  const [category, setCategory] = useState<UnitCategory>("Panjang");
  const [fromUnit, setFromUnit] = useState(UNITS["Panjang"][0]);
  const [toUnit, setToUnit] = useState(UNITS["Panjang"][1]);
  const [amount, setAmount] = useState<string>("1");

  const handleCategoryChange = (cat: UnitCategory) => {
    setCategory(cat);
    setFromUnit(UNITS[cat][0]);
    setToUnit(UNITS[cat][1]);
  };

  const getResult = () => {
    const val = parseFloat(amount);
    if (isNaN(val)) return "0";

    if (category === "Suhu") {
      let c = 0;
      if (fromUnit === "Celcius") c = val;
      else if (fromUnit === "Fahrenheit") c = (val - 32) * 5 / 9;
      else if (fromUnit === "Kelvin") c = val - 273.15;

      if (toUnit === "Celcius") return c.toFixed(2);
      else if (toUnit === "Fahrenheit") return (c * 9 / 5 + 32).toFixed(2);
      else if (toUnit === "Kelvin") return (c + 273.15).toFixed(2);
    } else {
      const baseMap = CONVERSIONS[category as keyof typeof CONVERSIONS];
      const fromFactor = baseMap[fromUnit as keyof typeof baseMap];
      const toFactor = baseMap[toUnit as keyof typeof baseMap];
      return ((val * fromFactor) / toFactor).toPrecision(6).replace(/\.0+$/, "");
    }
    return "0";
  };

  return (
    <div className="flex h-full w-full flex-col p-2 space-y-4">
      <div>
        <label className="text-xs font-bold text-[var(--color-text-muted)] uppercase mb-1 block">Kategori</label>
        <select
          value={category}
          onChange={(e) => handleCategoryChange(e.target.value as UnitCategory)}
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)]"
        >
          {Object.keys(UNITS).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-t-lg border-x border-t border-[var(--color-border)] bg-[var(--color-surface-light)] p-2 text-lg font-bold text-[var(--color-text)] outline-none text-center focus:border-[var(--color-primary-light)]"
          />
          <select
            value={fromUnit}
            onChange={(e) => setFromUnit(e.target.value)}
            className="w-full rounded-b-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm text-[var(--color-text-muted)] outline-none text-center"
          >
            {UNITS[category].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
      </div>

      <div className="flex justify-center -my-2 z-10 relative">
        <button
          onClick={() => {
            const temp = fromUnit;
            setFromUnit(toUnit);
            setToUnit(temp);
          }}
          className="rounded-full bg-[var(--color-primary)] p-2 text-white shadow hover:bg-[var(--color-primary-light)] transition-transform active:rotate-180"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
            <path fillRule="evenodd" d="M2.24 6.8a.75.75 0 0 0 1.06-.04l1.95-2.1v8.59a.75.75 0 0 0 1.5 0V4.66l1.95 2.1a.75.75 0 1 0 1.1-1.02l-3.25-3.5a.75.75 0 0 0-1.1 0L2.2 5.74a.75.75 0 0 0 .04 1.06Zm8 6.4a.75.75 0 0 0-.04 1.06l3.25 3.5a.75.75 0 0 0 1.1 0l3.25-3.5a.75.75 0 1 0-1.1-1.02l-1.95 2.1V6.75a.75.75 0 0 0-1.5 0v8.59l-1.95-2.1a.75.75 0 0 0-1.06-.04Z" clipRule="evenodd" />
          </svg>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <div className="w-full rounded-t-lg border-x border-t border-[var(--color-border)] bg-[var(--color-surface-light)] p-2 text-lg font-bold text-[var(--color-text)] text-center min-h-[44px] flex items-center justify-center break-all shadow-inner">
            {getResult()}
          </div>
          <select
            value={toUnit}
            onChange={(e) => setToUnit(e.target.value)}
            className="w-full rounded-b-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm text-[var(--color-text-muted)] outline-none text-center"
          >
            {UNITS[category].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}
