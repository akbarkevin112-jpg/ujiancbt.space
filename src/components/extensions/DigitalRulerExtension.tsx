"use client";

import { useState } from "react";

export default function DigitalRulerExtension() {
  const [unit, setUnit] = useState<"cm" | "inch">("cm");

  const marks = Array.from({ length: 31 }, (_, i) => i);

  return (
    <div className="flex h-full w-full flex-col p-4 relative">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-sm font-bold text-[var(--color-text)]">Penggaris Virtual</h3>
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as "cm" | "inch")}
          className="rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] px-2 py-1 text-xs outline-none"
        >
          <option value="cm">Sentimeter (cm)</option>
          <option value="inch">Inci (in)</option>
        </select>
      </div>
      
      <div className="flex-1 flex flex-col justify-end relative">
        <p className="text-xs text-[var(--color-text-muted)] text-center mb-8">
          Gunakan tepian panel ini untuk mengukur objek di layar. Kalibrasi bergantung pada resolusi dan ukuran fisik monitor Anda.
        </p>
        
        {/* Ruler Edge */}
        <div className="absolute bottom-0 left-0 right-0 h-12 bg-amber-200/40 border-t-2 border-amber-500 overflow-hidden">
          <div className="flex h-full w-[200%]">
            {marks.map((m) => (
              <div key={m} className={`relative flex flex-col shrink-0 ${unit === "cm" ? 'w-[37.8px]' : 'w-[96px]'}`}>
                <div className="absolute top-0 left-0 w-px h-4 bg-amber-700"></div>
                {/* Minor marks for cm */}
                {unit === "cm" && (
                  <>
                    <div className="absolute top-0 left-[18.9px] w-px h-2 bg-amber-700/50"></div>
                  </>
                )}
                {/* Minor marks for inch */}
                {unit === "inch" && (
                  <>
                    <div className="absolute top-0 left-[24px] w-px h-2 bg-amber-700/50"></div>
                    <div className="absolute top-0 left-[48px] w-px h-3 bg-amber-700"></div>
                    <div className="absolute top-0 left-[72px] w-px h-2 bg-amber-700/50"></div>
                  </>
                )}
                <span className="absolute top-5 left-1 text-[10px] font-bold text-amber-900">{m}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
