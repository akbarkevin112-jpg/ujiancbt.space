"use client";

// Pukul Tikus (Whack-a-Mole). Murni client. Ronde 30 dtk, tikus pindah lubang
// tiap ~0,8 dtk, tap untuk skor. Auto-stop saat tab disembunyikan.

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const HOLES = 9;
const ROUND = 30; // detik

export default function GameWhack() {
  const [active, setActive] = useState(-1);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(ROUND);
  const [running, setRunning] = useState(false);
  const [best, updateBest] = useBestScore("ujiancbt_whack_best", "max");
  const moleTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scoreRef = useRef(0);

  // Sinkron skor ke ref (untuk dibaca saat waktu habis) — assignment hanya di efek.
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  const stop = useCallback(() => {
    if (moleTimer.current) clearInterval(moleTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    moleTimer.current = null;
    tickTimer.current = null;
    setRunning(false);
    setActive(-1);
  }, []);

  const start = useCallback(() => {
    setScore(0);
    setTime(ROUND);
    setRunning(true);
    moleTimer.current = setInterval(() => setActive(Math.floor(Math.random() * HOLES)), 800);
    tickTimer.current = setInterval(() => {
      setTime((t) => {
        if (t <= 1) {
          stop();
          updateBest(scoreRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
  }, [stop, updateBest]);

  const hit = (i: number) => {
    if (!running || i !== active) return;
    setScore((s) => s + 1);
    setActive(-1);
  };

  // Auto-stop saat tab disembunyikan.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && running) stop();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [running, stop]);

  // Bersihkan timer saat komponen dilepas.
  useEffect(() => () => stop(), [stop]);

  const over = !running && time === 0;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Pukul 🐹 secepatnya!</p>
        <div className="flex items-center gap-2">
          <StatChip label="Skor" value={score} />
          <StatChip label="Waktu" value={time} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto grid max-w-[18rem] grid-cols-3 gap-2">
        {Array.from({ length: HOLES }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => hit(i)}
            aria-label={`Lubang ${i + 1}`}
            className={`flex aspect-square items-center justify-center rounded-full text-3xl transition-all ${
              i === active ? "scale-100 bg-amber-500/20" : "scale-90 bg-[var(--color-surface)]"
            }`}
          >
            <span className={i === active ? "" : "opacity-0"}>🐹</span>
          </button>
        ))}

        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            {over && <p className="text-lg font-black text-white">Selesai! Skor: {score}</p>}
            <MiniButton variant="primary" onClick={start}>
              {over ? "Main lagi" : "▶ Mulai"}
            </MiniButton>
          </div>
        )}
      </div>
    </div>
  );
}
