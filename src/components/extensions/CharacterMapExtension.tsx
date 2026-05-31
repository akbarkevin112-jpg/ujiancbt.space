"use client";

import { useState } from "react";

const CHARS = [
  { label: "Matematika", chars: ["±", "×", "÷", "≈", "≠", "≤", "≥", "∞", "√", "∫", "∑", "∏", "π"] },
  { label: "Yunani", chars: ["α", "β", "γ", "δ", "ε", "θ", "λ", "μ", "ρ", "σ", "τ", "φ", "ω"] },
  { label: "Simbol", chars: ["°", "℃", "℉", "‰", "™", "©", "®", "✓", "✗", "★"] },
  { label: "Mata Uang", chars: ["$","€","£","¥","₩","₹","₽","฿"] }
];

export default function CharacterMapExtension() {
  const [copied, setCopied] = useState("");

  const handleCopy = (char: string) => {
    navigator.clipboard.writeText(char);
    setCopied(char);
    setTimeout(() => setCopied(""), 2000);
  };

  return (
    <div className="flex h-full w-full flex-col px-1">
      <div className="flex-1 overflow-y-auto">
        {CHARS.map(group => (
          <div key={group.label} className="mb-4">
            <h4 className="text-xs font-bold text-[var(--color-text-muted)] mb-2 uppercase">{group.label}</h4>
            <div className="grid grid-cols-5 gap-2">
              {group.chars.map(char => (
                <button
                  key={char}
                  onClick={() => handleCopy(char)}
                  title="Klik untuk copy"
                  className="flex h-10 items-center justify-center rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] hover:bg-[var(--color-primary)]/10 hover:border-[var(--color-primary-light)] text-lg transition-all active:scale-95"
                >
                  {char}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {copied ? (
        <div className="mt-2 text-center text-xs font-bold text-emerald-500 py-2 border-t border-[var(--color-border)]">
          Tersalin: {copied}
        </div>
      ) : (
        <div className="mt-2 text-center text-xs text-[var(--color-text-muted)] py-2 border-t border-[var(--color-border)]">
          Klik simbol untuk menyalin ke clipboard
        </div>
      )}
    </div>
  );
}
