"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip } from "./ui";

type Phase = "idle" | "waiting" | "go" | "result" | "early";

export default function GameRefleks() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [ms, setMs] = useState<number | null>(null);
  const [best, updateBest] = useBestScore("ujiancbt_refleks_best", "min");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goAtRef = useRef(0);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const start = useCallback(() => {
    setMs(null);
    setPhase("waiting");
    const delay = 1200 + Math.random() * 2300;
    timeoutRef.current = setTimeout(() => {
      goAtRef.current = performance.now();
      setPhase("go");
    }, delay);
  }, []);

  const handle = () => {
    if (phase === "idle" || phase === "result" || phase === "early") {
      start();
      return;
    }
    if (phase === "waiting") {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setPhase("early");
      return;
    }
    if (phase === "go") {
      const delta = Math.round(performance.now() - goAtRef.current);
      setMs(delta);
      updateBest(delta);
      setPhase("result");
    }
  };

  const view = {
    idle: { bg: "bg-[var(--color-surface)]", title: "Ketuk untuk mulai", sub: "Uji kecepatan reaksimu" },
    waiting: { bg: "bg-red-500", title: "Tunggu…", sub: "Ketuk saat berubah hijau" },
    go: { bg: "bg-emerald-500", title: "KETUK!", sub: "Sekarang!" },
    result: { bg: "bg-[var(--color-surface)]", title: `${ms} ms`, sub: "Ketuk untuk ulang" },
    early: { bg: "bg-amber-500", title: "Kecepetan! 😅", sub: "Ketuk untuk coba lagi" },
  }[phase];

  const whiteText = phase === "waiting" || phase === "go" || phase === "early";

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Ketuk saat hijau.</p>
        <div className="flex items-center gap-2">
          <StatChip label="Terakhir" value={ms !== null ? `${ms}ms` : "—"} />
          <StatChip label="Tercepat" value={best !== null ? `${best}ms` : "—"} />
        </div>
      </div>

      <button
        type="button"
        onClick={handle}
        className={`flex h-56 w-full flex-col items-center justify-center gap-1 rounded-xl text-center transition-colors duration-100 ${view.bg} ${
          whiteText ? "text-white" : "text-[var(--color-text)]"
        }`}
      >
        <span className="font-display text-3xl font-black">{view.title}</span>
        <span className={`text-sm ${whiteText ? "text-white/80" : "text-[var(--color-text-muted)]"}`}>{view.sub}</span>
      </button>
    </div>
  );
}
