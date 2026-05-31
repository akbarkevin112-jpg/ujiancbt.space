"use client";

import { useState } from "react";

export default function NumberLineExtension() {
  const [val, setVal] = useState(0);

  return (
    <div className="flex h-full w-full flex-col p-4 items-center justify-center relative">
      <div className="w-full relative mb-12 mt-8">
        <div className="absolute top-1/2 left-0 right-0 h-1 bg-[var(--color-border)] -translate-y-1/2 rounded" />
        
        <div className="flex justify-between relative z-10">
          {[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(n => (
            <div key={n} className="flex flex-col items-center cursor-pointer group" onClick={() => setVal(n)}>
              <div className={`h-4 w-1 mb-1 transition-colors ${val === n ? 'bg-[var(--color-primary)] scale-y-150' : 'bg-gray-400 group-hover:bg-gray-600'}`} />
              <span className={`text-xs font-bold transition-colors ${val === n ? 'text-[var(--color-primary)] text-sm' : 'text-gray-500'}`}>{n}</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="flex gap-4 items-center">
        <button onClick={() => setVal(v => Math.max(-5, v - 1))} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] px-4 py-2 hover:bg-[var(--color-border)] active:scale-95 font-bold">-1</button>
        <span className="text-3xl font-mono font-bold text-[var(--color-primary)] w-16 text-center">{val}</span>
        <button onClick={() => setVal(v => Math.min(5, v + 1))} className="rounded bg-[var(--color-surface-light)] border border-[var(--color-border)] px-4 py-2 hover:bg-[var(--color-border)] active:scale-95 font-bold">+1</button>
      </div>
    </div>
  );
}
