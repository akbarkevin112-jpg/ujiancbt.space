"use client";

import { useState } from "react";

export default function CalculatorExtension() {
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");

  const handleNum = (num: string) => {
    setDisplay(display === "0" ? num : display + num);
  };

  const handleOp = (op: string) => {
    setEquation(display + " " + op + " ");
    setDisplay("0");
  };

  const handleEqual = () => {
    try {
      // Safe enough for simple client-side calc
      const expr = equation + display;
      const result = new Function("return " + expr.replace(/×/g, "*").replace(/÷/g, "/"))();
      setDisplay(String(result));
      setEquation("");
    } catch {
      setDisplay("Error");
    }
  };

  const handleClear = () => {
    setDisplay("0");
    setEquation("");
  };

  // Persen kontekstual:
  //  - "200 + 10 %" -> 200 + (10% dari 200) = 220
  //  - "200 × 10 %" / pembagian -> 10/100 = 0.1 (mis. 200 × 10% = 20)
  //  - "50 %" tanpa operasi -> 0.5
  const handlePercent = () => {
    const cur = parseFloat(display);
    if (isNaN(cur)) return;
    const m = equation.trim().match(/^(-?\d*\.?\d+)\s*([+\-*/])$/);
    if (m && (m[2] === "+" || m[2] === "-")) {
      const base = parseFloat(m[1]);
      setDisplay(String((base * cur) / 100));
    } else {
      setDisplay(String(cur / 100));
    }
  };

  return (
    <div className="flex h-full w-full flex-col p-2 text-[var(--color-text)]">
      {/* Screen */}
      <div className="mb-4 flex h-16 w-full flex-col items-end justify-center rounded-xl bg-[var(--color-surface-light)] border border-[var(--color-border)] p-3 shadow-inner">
        <span className="text-xs text-[var(--color-text-muted)] h-4">{equation}</span>
        <span className="text-2xl font-mono tracking-wider truncate w-full text-right">{display}</span>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2 flex-1">
        <button onClick={handleClear} className="rounded-lg bg-red-500/10 text-red-500 font-bold hover:bg-red-500/20 active:scale-95 transition-all">C</button>
        <button onClick={handlePercent} className="rounded-lg bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95 transition-all">%</button>
        <button onClick={() => setDisplay(display.slice(0, -1) || "0")} className="rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95 transition-all">⌫</button>
        <button onClick={() => handleOp("/")} className="rounded-lg bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95 transition-all">÷</button>

        {["7", "8", "9"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] text-lg font-medium active:scale-95 transition-all">{n}</button>
        ))}
        <button onClick={() => handleOp("*")} className="rounded-lg bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95 transition-all">×</button>

        {["4", "5", "6"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] text-lg font-medium active:scale-95 transition-all">{n}</button>
        ))}
        <button onClick={() => handleOp("-")} className="rounded-lg bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95 transition-all">−</button>

        {["1", "2", "3"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] text-lg font-medium active:scale-95 transition-all">{n}</button>
        ))}
        <button onClick={() => handleOp("+")} className="rounded-lg bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95 transition-all">+</button>

        <button onClick={() => handleNum("0")} className="col-span-2 rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] text-lg font-medium active:scale-95 transition-all">0</button>
        <button onClick={() => handleNum(".")} className="rounded-lg bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] text-lg font-medium active:scale-95 transition-all">.</button>
        <button onClick={handleEqual} className="rounded-lg bg-[var(--color-primary)] text-white font-bold hover:bg-[var(--color-primary-light)] active:scale-95 transition-all">=</button>
      </div>
    </div>
  );
}
