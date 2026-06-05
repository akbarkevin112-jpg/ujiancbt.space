"use client";

import { useCallback, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

export default function GameTebakAngka() {
  const [secret, setSecret] = useState(() => Math.floor(Math.random() * 100) + 1);
  const [guess, setGuess] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [tone, setTone] = useState<"info" | "win" | "warn">("info");
  const [guesses, setGuesses] = useState(0);
  const [won, setWon] = useState(false);
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(100);
  const [best, updateBest] = useBestScore("ujiancbt_tebak_best", "min");
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    if (won) return;
    const n = parseInt(guess, 10);
    if (!Number.isFinite(n) || n < 1 || n > 100) {
      setHint("Masukkan angka 1–100.");
      setTone("warn");
      return;
    }
    const ng = guesses + 1;
    setGuesses(ng);
    if (n === secret) {
      setWon(true);
      setHint(`🎉 Tepat! Angkanya ${secret} — ketemu dalam ${ng} tebakan.`);
      setTone("win");
      updateBest(ng);
    } else if (n < secret) {
      setHint("Lebih tinggi ⬆️");
      setTone("info");
      setLow((v) => Math.max(v, n + 1));
    } else {
      setHint("Lebih rendah ⬇️");
      setTone("info");
      setHigh((v) => Math.min(v, n - 1));
    }
    setGuess("");
    inputRef.current?.focus();
  };

  const reset = useCallback(() => {
    setSecret(Math.floor(Math.random() * 100) + 1);
    setGuess("");
    setHint(null);
    setGuesses(0);
    setWon(false);
    setLow(1);
    setHigh(100);
    inputRef.current?.focus();
  }, []);

  const toneClass =
    tone === "win"
      ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
      : tone === "warn"
        ? "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
        : "bg-[var(--color-info-bg)] text-[var(--color-info-fg)]";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Tebak angka 1–100.</p>
        <div className="flex items-center gap-2">
          <StatChip label="Tebakan" value={guesses} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-center">
        <p className="text-sm text-[var(--color-text-muted)]">Aku memikirkan sebuah angka.</p>
        <p className="mt-1 font-display text-lg font-bold">
          Antara <span className="text-[var(--color-accent-fg)]">{low}</span> – <span className="text-[var(--color-accent-fg)]">{high}</span>
        </p>

        {!won && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <input
              ref={inputRef}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="?"
              className="w-24 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-center text-lg font-bold outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
            />
            <MiniButton variant="primary" onClick={submit}>Tebak</MiniButton>
          </div>
        )}

        {hint && <p className={`mx-auto mt-4 inline-block rounded-full px-3 py-1 text-sm font-semibold ${toneClass}`}>{hint}</p>}
      </div>

      <div className="mt-3 flex justify-end">
        <MiniButton onClick={reset}>{won ? "Main lagi" : "Angka baru"}</MiniButton>
      </div>
    </div>
  );
}
