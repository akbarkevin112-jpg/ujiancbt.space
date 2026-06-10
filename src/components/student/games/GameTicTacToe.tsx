"use client";

// Tic-Tac-Toe vs komputer. Murni client, tanpa jaringan. AI bisa dikalahkan
// (menang→blok→tengah/sudut/acak) supaya tetap seru. Rekor = menang beruntun.

import { useCallback, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

type Cell = "X" | "O" | null;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function winner(b: Cell[]): Cell | "draw" | null {
  for (const [a, c, d] of LINES) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  return b.every(Boolean) ? "draw" : null;
}

// AI "O": menang bila bisa → blok bila perlu → tengah → sudut → acak.
function aiMove(b: Cell[]): number {
  const empty = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const tryWin = (mark: Cell): number => {
    for (const i of empty) {
      const t = [...b];
      t[i] = mark;
      if (winner(t) === mark) return i;
    }
    return -1;
  };
  let m = tryWin("O");
  if (m >= 0) return m;
  m = tryWin("X");
  if (m >= 0) return m;
  if (b[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => b[i] === null);
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

export default function GameTicTacToe() {
  const [board, setBoard] = useState<Cell[]>(() => Array(9).fill(null));
  const [result, setResult] = useState<Cell | "draw" | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_xo_best", "max");
  const [busy, setBusy] = useState(false);

  const finish = useCallback(
    (r: Cell | "draw") => {
      setResult(r);
      if (r === "X") {
        setStreak((s) => {
          const ns = s + 1;
          updateBest(ns);
          return ns;
        });
      } else {
        setStreak(0);
      }
    },
    [updateBest]
  );

  const play = (i: number) => {
    if (board[i] || result || busy) return;
    const b1 = [...board];
    b1[i] = "X";
    setBoard(b1);
    const r1 = winner(b1);
    if (r1) {
      finish(r1);
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      const ai = aiMove(b1);
      const b2 = [...b1];
      b2[ai] = "O";
      setBoard(b2);
      const r2 = winner(b2);
      if (r2) finish(r2);
      setBusy(false);
    }, 320);
  };

  const reset = () => {
    setBoard(Array(9).fill(null));
    setResult(null);
    setBusy(false);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Kamu ✕ vs Komputer ◯</p>
        <div className="flex items-center gap-2">
          <StatChip label="Beruntun" value={streak} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto grid max-w-[16rem] grid-cols-3 gap-1.5">
        {board.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => play(i)}
            disabled={Boolean(c) || Boolean(result) || busy}
            aria-label={`Kotak ${i + 1}`}
            className="flex aspect-square items-center justify-center rounded-xl bg-[var(--color-surface)] text-3xl font-black transition-colors hover:bg-[var(--color-surface-hover)] disabled:cursor-default"
          >
            <span className={c === "X" ? "text-emerald-500" : "text-[var(--color-danger-fg)]"}>
              {c === "X" ? "✕" : c === "O" ? "◯" : ""}
            </span>
          </button>
        ))}

        {result && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">
              {result === "X" ? "Kamu menang! 🎉" : result === "O" ? "Komputer menang" : "Seri"}
            </p>
            <MiniButton variant="primary" onClick={reset}>
              Main lagi
            </MiniButton>
          </div>
        )}
      </div>

      <div className="mt-3 flex justify-center">
        <MiniButton onClick={reset}>Ulang</MiniButton>
      </div>
    </div>
  );
}
