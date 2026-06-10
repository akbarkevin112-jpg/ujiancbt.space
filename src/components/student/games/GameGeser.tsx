"use client";

// Geser Angka (15-Puzzle). Murni client. Diacak via langkah valid dari kondisi
// solved → DIJAMIN bisa diselesaikan. Rekor = langkah tersedikit (mode "min").

import { useCallback, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton, swipeDir, type Dir } from "./ui";

const N = 4;
const SIZE = N * N;
const SOLVED = Array.from({ length: SIZE }, (_, i) => (i + 1) % SIZE); // [1..15, 0]

function neighbors(i: number): number[] {
  const r = Math.floor(i / N);
  const c = i % N;
  const out: number[] = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
}

function isSolved(b: number[]): boolean {
  return b.every((v, i) => v === SOLVED[i]);
}

function shuffle(): number[] {
  const b = [...SOLVED];
  let blank = SIZE - 1;
  let prev = -1;
  for (let k = 0; k < 250; k++) {
    const opts = neighbors(blank).filter((i) => i !== prev);
    const pick = opts[Math.floor(Math.random() * opts.length)];
    [b[blank], b[pick]] = [b[pick], b[blank]];
    prev = blank;
    blank = pick;
  }
  return isSolved(b) ? shuffle() : b;
}

export default function GameGeser() {
  const [board, setBoard] = useState<number[]>(SOLVED);
  const [moves, setMoves] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, updateBest] = useBestScore("ujiancbt_geser_best", "min");
  const boardRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const won = started && isSolved(board);

  const start = () => {
    setBoard(shuffle());
    setMoves(0);
    setStarted(true);
    boardRef.current?.focus();
  };

  // Geser ubin tertentu (yang bersebelahan dengan kotak kosong).
  const slideTile = useCallback(
    (tile: number) => {
      setBoard((b) => {
        if (isSolved(b)) return b;
        const blank = b.indexOf(0);
        if (!neighbors(blank).includes(tile)) return b;
        const nb = [...b];
        [nb[blank], nb[tile]] = [nb[tile], nb[blank]];
        setMoves((m) => {
          const nm = m + 1;
          if (isSolved(nb)) updateBest(nm);
          return nm;
        });
        return nb;
      });
    },
    [updateBest]
  );

  // Arah panah/swipe: pindahkan ubin ke kotak kosong sesuai arah dorongan.
  const moveDir = useCallback(
    (d: Dir) => {
      setBoard((b) => {
        if (isSolved(b)) return b;
        const blank = b.indexOf(0);
        const r = Math.floor(blank / N);
        const c = blank % N;
        let tile = -1;
        if (d === "up" && r < N - 1) tile = blank + N;
        else if (d === "down" && r > 0) tile = blank - N;
        else if (d === "left" && c < N - 1) tile = blank + 1;
        else if (d === "right" && c > 0) tile = blank - 1;
        if (tile < 0) return b;
        const nb = [...b];
        [nb[blank], nb[tile]] = [nb[tile], nb[blank]];
        setMoves((m) => {
          const nm = m + 1;
          if (isSolved(nb)) updateBest(nm);
          return nm;
        });
        return nb;
      });
    },
    [updateBest]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!started) return;
    const map: Record<string, Dir> = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      w: "up", s: "down", a: "left", d: "right",
    };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    moveDir(dir);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Susun 1–15 berurutan</p>
        <div className="flex items-center gap-2">
          <StatChip label="Langkah" value={moves} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto max-w-[18rem]">
        <div
          ref={boardRef}
          tabIndex={0}
          role="grid"
          aria-label="Papan 15-puzzle — panah/WASD atau ketuk ubin"
          onKeyDown={onKeyDown}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dir = swipeDir(
              e.changedTouches[0].clientX - touch.current.x,
              e.changedTouches[0].clientY - touch.current.y
            );
            touch.current = null;
            if (dir) moveDir(dir);
          }}
          className="grid touch-none select-none grid-cols-4 gap-1.5 rounded-xl bg-[var(--color-border)]/40 p-2 outline-none focus:ring-2 focus:ring-emerald-500/50"
        >
          {board.map((v, i) =>
            v === 0 ? (
              <div key={i} className="aspect-square rounded-lg" />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => slideTile(i)}
                className="flex aspect-square items-center justify-center rounded-lg bg-[var(--color-surface)] font-display text-lg font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
              >
                {v}
              </button>
            )
          )}
        </div>

        {!started && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/45 backdrop-blur-sm">
            <MiniButton variant="primary" onClick={start}>
              ▶ Mulai
            </MiniButton>
          </div>
        )}
        {won && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">Selesai! {moves} langkah 🎉</p>
            <MiniButton variant="primary" onClick={start}>
              Acak lagi
            </MiniButton>
          </div>
        )}
      </div>

      <div className="mt-3 flex justify-center">
        <MiniButton onClick={start}>Acak ulang</MiniButton>
      </div>
    </div>
  );
}
