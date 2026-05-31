"use client";

import { useState } from "react";

export default function ScientificCalculatorExtension() {
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");

  const handleNum = (num: string) => setDisplay(display === "0" ? num : display + num);
  const handleOp = (op: string) => { setEquation(display + " " + op + " "); setDisplay("0"); };
  const handleClear = () => { setDisplay("0"); setEquation(""); };

  const handleFunc = (func: string) => {
    try {
      const val = parseFloat(display);
      let res = 0;
      if (func === "sin") res = Math.sin((val * Math.PI) / 180);
      else if (func === "cos") res = Math.cos((val * Math.PI) / 180);
      else if (func === "tan") res = Math.tan((val * Math.PI) / 180);
      else if (func === "log") res = Math.log10(val);
      else if (func === "ln") res = Math.log(val);
      else if (func === "sqrt") res = Math.sqrt(val);
      else if (func === "sq") res = val * val;
      
      setDisplay(String(res));
    } catch {
      setDisplay("Error");
    }
  };

  const handleEqual = () => {
    try {
      const expr = equation + display;
      const result = new Function("return " + expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**"))();
      setDisplay(String(result));
      setEquation("");
    } catch {
      setDisplay("Error");
    }
  };

  return (
    <div className="flex h-full w-full flex-col p-2 text-[var(--color-text)]">
      <div className="mb-4 flex h-16 w-full flex-col items-end justify-center rounded-xl bg-[var(--color-surface-light)] border border-[var(--color-border)] p-3 shadow-inner">
        <span className="text-xs text-[var(--color-text-muted)] h-4">{equation}</span>
        <span className="text-2xl font-mono tracking-wider truncate w-full text-right">{display}</span>
      </div>
      <div className="grid grid-cols-5 gap-2 flex-1 text-sm">
        <button onClick={() => handleFunc("sin")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">sin</button>
        <button onClick={() => handleFunc("cos")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">cos</button>
        <button onClick={() => handleFunc("tan")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">tan</button>
        <button onClick={handleClear} className="col-span-2 rounded bg-red-500/10 text-red-500 font-bold hover:bg-red-500/20 active:scale-95">C</button>

        <button onClick={() => handleFunc("log")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">log</button>
        <button onClick={() => handleFunc("ln")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">ln</button>
        <button onClick={() => setDisplay(display.slice(0, -1) || "0")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">⌫</button>
        <button onClick={() => handleOp("^")} className="rounded bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95">x^y</button>
        <button onClick={() => handleOp("/")} className="rounded bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95">÷</button>

        <button onClick={() => handleFunc("sqrt")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">√</button>
        {["7", "8", "9"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] font-medium active:scale-95">{n}</button>
        ))}
        <button onClick={() => handleOp("*")} className="rounded bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95">×</button>

        <button onClick={() => handleFunc("sq")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95">x²</button>
        {["4", "5", "6"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] font-medium active:scale-95">{n}</button>
        ))}
        <button onClick={() => handleOp("-")} className="rounded bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95">−</button>

        <button onClick={() => handleNum("3.14159")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95 font-serif italic">π</button>
        {["1", "2", "3"].map(n => (
          <button key={n} onClick={() => handleNum(n)} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] font-medium active:scale-95">{n}</button>
        ))}
        <button onClick={() => handleOp("+")} className="rounded bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-bold hover:bg-[var(--color-primary-light)]/30 active:scale-95">+</button>

        <button onClick={() => handleNum("2.71828")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] active:scale-95 font-serif italic">e</button>
        <button onClick={() => handleNum("0")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] font-medium active:scale-95">0</button>
        <button onClick={() => handleNum(".")} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] hover:bg-[var(--color-border)] font-medium active:scale-95">.</button>
        <button onClick={handleEqual} className="col-span-2 rounded bg-[var(--color-primary)] text-white font-bold hover:bg-[var(--color-primary-light)] active:scale-95">=</button>
      </div>
    </div>
  );
}
