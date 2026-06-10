"use client";

// Ikuti Pola (Simon). Murni client, tanpa audio (cukup kilat warna) → ringan &
// bebas isu suara di SEB. Urutan makin panjang tiap level. Rekor = level tertinggi.

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const PADS = [
  { on: "bg-emerald-400", off: "bg-emerald-800/40" },
  { on: "bg-red-400", off: "bg-red-800/40" },
  { on: "bg-sky-400", off: "bg-sky-800/40" },
  { on: "bg-amber-400", off: "bg-amber-800/40" },
];

type Phase = "idle" | "show" | "input" | "over";

export default function GameSimon() {
  const [seq, setSeq] = useState<number[]>([]);
  const [flash, setFlash] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_simon_best", "max");
  const inputIdx = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const showSeq = useCallback(
    (s: number[]) => {
      setPhase("show");
      clearTimers();
      s.forEach((pad, i) => {
        timers.current.push(setTimeout(() => setFlash(pad), 600 * i + 250));
        timers.current.push(setTimeout(() => setFlash(null), 600 * i + 600));
      });
      timers.current.push(
        setTimeout(() => {
          inputIdx.current = 0;
          setPhase("input");
        }, 600 * s.length + 350)
      );
    },
    [clearTimers]
  );

  const next = useCallback(
    (cur: number[]) => {
      const s = [...cur, Math.floor(Math.random() * 4)];
      setSeq(s);
      setLevel(s.length);
      showSeq(s);
    },
    [showSeq]
  );

  const start = () => {
    setSeq([]);
    setLevel(0);
    next([]);
  };

  const tap = (pad: number) => {
    if (phase !== "input") return;
    setFlash(pad);
    timers.current.push(setTimeout(() => setFlash(null), 160));
    if (pad === seq[inputIdx.current]) {
      inputIdx.current += 1;
      if (inputIdx.current === seq.length) {
        updateBest(seq.length);
        setPhase("show"); // kunci input sementara
        timers.current.push(setTimeout(() => next(seq), 650));
      }
    } else {
      setPhase("over");
    }
  };

  // Pindah tab saat menghafal/menjawab → anggap gagal (hindari timer berjalan di latar).
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && (phase === "show" || phase === "input")) {
        clearTimers();
        setFlash(null);
        setPhase("over");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase, clearTimers]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Hafal & ulangi polanya</p>
        <div className="flex items-center gap-2">
          <StatChip label="Level" value={level} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto grid max-w-[16rem] grid-cols-2 gap-2">
        {PADS.map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            disabled={phase !== "input"}
            aria-label={`Pad ${i + 1}`}
            className={`aspect-square rounded-2xl transition-all duration-150 ${
              flash === i ? `${p.on} scale-105` : p.off
            } ${phase === "input" ? "cursor-pointer" : "cursor-default"}`}
          />
        ))}

        {(phase === "idle" || phase === "over") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            {phase === "over" && (
              <p className="text-lg font-black text-white">Selesai! Level {level}</p>
            )}
            <MiniButton variant="primary" onClick={start}>
              {phase === "over" ? "Coba lagi" : "▶ Mulai"}
            </MiniButton>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-[var(--color-text-muted)]">
        {phase === "show" ? "Perhatikan…" : phase === "input" ? "Giliranmu — ulangi pola" : " "}
      </p>
    </div>
  );
}
