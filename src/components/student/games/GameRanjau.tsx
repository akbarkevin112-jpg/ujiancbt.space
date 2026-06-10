"use client";

// Minesweeper (Ranjau) — 9×9, 10 ranjau (level pemula). Murni client. Ranjau
// ditaruh SETELAH klik pertama (klik pertama selalu aman). Mode bendera untuk
// sentuh. Rekor = waktu tercepat (mode "min").

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const N = 9;
const MINES = 10;
const SIZE = N * N;

type Cell = { mine: boolean; adj: number; open: boolean; flag: boolean };

function blank(): Cell[] {
  return Array.from({ length: SIZE }, () => ({ mine: false, adj: 0, open: false, flag: false }));
}
function neighbors(i: number): number[] {
  const r = Math.floor(i / N);
  const c = i % N;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < N && nc >= 0 && nc < N) out.push(nr * N + nc);
    }
  return out;
}
function placeMines(cells: Cell[], safe: number): Cell[] {
  const b = cells.map((c) => ({ ...c }));
  const forbidden = new Set([safe, ...neighbors(safe)]);
  let placed = 0;
  while (placed < MINES) {
    const i = Math.floor(Math.random() * SIZE);
    if (b[i].mine || forbidden.has(i)) continue;
    b[i].mine = true;
    placed++;
  }
  for (let i = 0; i < SIZE; i++) {
    if (b[i].mine) continue;
    b[i].adj = neighbors(i).filter((j) => b[j].mine).length;
  }
  return b;
}
function floodOpen(b: Cell[], start: number): Cell[] {
  const nb = b.map((c) => ({ ...c }));
  const stack = [start];
  while (stack.length) {
    const i = stack.pop()!;
    if (nb[i].open || nb[i].flag) continue;
    nb[i].open = true;
    if (nb[i].adj === 0 && !nb[i].mine) {
      for (const j of neighbors(i)) if (!nb[j].open && !nb[j].mine) stack.push(j);
    }
  }
  return nb;
}

const NUM_COLOR = ["", "text-blue-400", "text-emerald-400", "text-red-400", "text-purple-400", "text-amber-400", "text-cyan-400", "text-pink-400", "text-slate-300"];

export default function GameRanjau() {
  const [cells, setCells] = useState<Cell[]>(blank);
  const [seeded, setSeeded] = useState(false);
  const [dead, setDead] = useState(false);
  const [won, setWon] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [time, setTime] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_ranjau_best", "min");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const reset = useCallback(() => {
    stopTimer();
    setCells(blank());
    setSeeded(false);
    setDead(false);
    setWon(false);
    setTime(0);
  }, [stopTimer]);

  const checkWin = (b: Cell[]) => b.every((c) => c.mine || c.open);

  const open = (i: number) => {
    if (dead || won) return;
    if (flagMode) {
      toggleFlag(i);
      return;
    }
    setCells((prev) => {
      let b = prev;
      if (!seeded) {
        b = placeMines(prev, i);
        setSeeded(true);
        setTime(0);
        stopTimer();
        timer.current = setInterval(() => setTime((t) => t + 1), 1000);
      }
      if (b[i].flag || b[i].open) return b;
      if (b[i].mine) {
        const nb = b.map((c) => ({ ...c, open: c.mine ? true : c.open }));
        setDead(true);
        stopTimer();
        return nb;
      }
      const nb = floodOpen(b, i);
      if (checkWin(nb)) {
        setWon(true);
        stopTimer();
        setTime((t) => {
          updateBest(t);
          return t;
        });
      }
      return nb;
    });
  };

  const toggleFlag = (i: number) => {
    if (dead || won) return;
    setCells((prev) => {
      if (prev[i].open) return prev;
      const nb = prev.map((c) => ({ ...c }));
      nb[i].flag = !nb[i].flag;
      return nb;
    });
  };

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stopTimer();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [stopTimer]);
  useEffect(() => () => stopTimer(), [stopTimer]);

  const flags = cells.filter((c) => c.flag).length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Buka semua kotak aman</p>
        <div className="flex items-center gap-2">
          <StatChip label="Ranjau" value={MINES - flags} />
          <StatChip label="Waktu" value={time} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="mb-2 flex items-center justify-center gap-2">
        <MiniButton variant={flagMode ? "primary" : "ghost"} onClick={() => setFlagMode((v) => !v)}>
          🚩 Mode bendera: {flagMode ? "ON" : "off"}
        </MiniButton>
      </div>

      <div className="relative mx-auto max-w-[20rem]">
        <div
          className="grid touch-none select-none gap-[2px] rounded-xl bg-[var(--color-border)]/40 p-2"
          style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}
        >
          {cells.map((c, i) => (
            <button
              key={i}
              type="button"
              onClick={() => open(i)}
              onContextMenu={(e) => {
                e.preventDefault();
                toggleFlag(i);
              }}
              aria-label={`Kotak ${i + 1}`}
              className={`flex aspect-square items-center justify-center rounded-[3px] text-[11px] font-bold ${
                c.open
                  ? c.mine
                    ? "bg-red-500/80"
                    : "bg-[var(--color-surface)]"
                  : "bg-[var(--color-surface-hover)] hover:brightness-110"
              }`}
            >
              {c.open ? (
                c.mine ? "💣" : c.adj > 0 ? <span className={NUM_COLOR[c.adj]}>{c.adj}</span> : ""
              ) : c.flag ? (
                "🚩"
              ) : (
                ""
              )}
            </button>
          ))}
        </div>

        {(dead || won) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">{won ? `Menang! ${time} dtk 🎉` : "Kena ranjau 💥"}</p>
            <MiniButton variant="primary" onClick={reset}>
              Main lagi
            </MiniButton>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-[var(--color-text-muted)]">
        Tap untuk buka · klik kanan / Mode bendera untuk menandai ranjau.
      </p>
    </div>
  );
}
