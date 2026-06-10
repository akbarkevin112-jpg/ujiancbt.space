"use client";

// 4 Sejajar (Connect Four) vs AI. Murni client. AI = minimax depth 4 + alpha-beta
// (murah utk papan 7×6). Rekor = menang beruntun.

import { useCallback, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const ROWS = 6;
const COLS = 7;
const EMPTY = 0;
const ME = 1; // pemain (merah)
const AI = 2; // komputer (kuning)

type Board = number[][];

function empty(): Board {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}
function validCols(b: Board): number[] {
  const out: number[] = [];
  for (let c = 0; c < COLS; c++) if (b[0][c] === EMPTY) out.push(c);
  return out;
}
function drop(b: Board, col: number, p: number): { board: Board; row: number } | null {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (b[r][col] === EMPTY) {
      const nb = b.map((row) => [...row]);
      nb[r][col] = p;
      return { board: nb, row: r };
    }
  }
  return null;
}
const DIRS = [
  [0, 1], [1, 0], [1, 1], [1, -1],
];
function winner(b: Board): number {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = b[r][c];
      if (!p) continue;
      for (const [dr, dc] of DIRS) {
        let k = 1;
        while (
          k < 4 &&
          r + dr * k >= 0 && r + dr * k < ROWS &&
          c + dc * k >= 0 && c + dc * k < COLS &&
          b[r + dr * k][c + dc * k] === p
        )
          k++;
        if (k === 4) return p;
      }
    }
  }
  return 0;
}
function isFull(b: Board): boolean {
  return b[0].every((v) => v !== EMPTY);
}

// Eval heuristik untuk AI (maksimalkan AI).
function scoreWindow(cells: number[]): number {
  const ai = cells.filter((v) => v === AI).length;
  const me = cells.filter((v) => v === ME).length;
  const e = cells.filter((v) => v === EMPTY).length;
  if (ai > 0 && me > 0) return 0;
  if (ai === 3 && e === 1) return 50;
  if (ai === 2 && e === 2) return 10;
  if (me === 3 && e === 1) return -80;
  if (me === 2 && e === 2) return -8;
  return 0;
}
function evaluate(b: Board): number {
  let s = 0;
  for (let r = 0; r < ROWS; r++) if (b[r][3] === AI) s += 3; // sukai kolom tengah
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of DIRS) {
        const er = r + dr * 3;
        const ec = c + dc * 3;
        if (er < 0 || er >= ROWS || ec < 0 || ec >= COLS) continue;
        const cells = [0, 1, 2, 3].map((k) => b[r + dr * k][c + dc * k]);
        s += scoreWindow(cells);
      }
  return s;
}
function minimax(b: Board, depth: number, alpha: number, beta: number, maxing: boolean): [number, number] {
  const w = winner(b);
  if (w === AI) return [100000 + depth, -1];
  if (w === ME) return [-100000 - depth, -1];
  const cols = validCols(b);
  if (depth === 0 || cols.length === 0) return [evaluate(b), -1];
  // Urut dari tengah agar alpha-beta lebih efektif.
  cols.sort((a, c) => Math.abs(3 - a) - Math.abs(3 - c));
  let bestCol = cols[0];
  if (maxing) {
    let best = -Infinity;
    for (const c of cols) {
      const nb = drop(b, c, AI)!.board;
      const [sc] = minimax(nb, depth - 1, alpha, beta, false);
      if (sc > best) { best = sc; bestCol = c; }
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return [best, bestCol];
  } else {
    let best = Infinity;
    for (const c of cols) {
      const nb = drop(b, c, ME)!.board;
      const [sc] = minimax(nb, depth - 1, alpha, beta, true);
      if (sc < best) { best = sc; bestCol = c; }
      beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return [best, bestCol];
  }
}

export default function GameConnect4() {
  const [board, setBoard] = useState<Board>(empty);
  const [result, setResult] = useState<number | "draw" | null>(null);
  const [busy, setBusy] = useState(false);
  const [streak, setStreak] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_c4_best", "max");

  const finish = useCallback(
    (r: number | "draw") => {
      setResult(r);
      if (r === ME) {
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

  const play = (col: number) => {
    if (result || busy) return;
    const res = drop(board, col, ME);
    if (!res) return;
    setBoard(res.board);
    if (winner(res.board) === ME) return finish(ME);
    if (isFull(res.board)) return finish("draw");
    setBusy(true);
    window.setTimeout(() => {
      const [, aiCol] = minimax(res.board, 4, -Infinity, Infinity, true);
      const aiRes = drop(res.board, aiCol >= 0 ? aiCol : validCols(res.board)[0], AI);
      if (aiRes) {
        setBoard(aiRes.board);
        if (winner(aiRes.board) === AI) finish(AI);
        else if (isFull(aiRes.board)) finish("draw");
      }
      setBusy(false);
    }, 320);
  };

  const reset = () => {
    setBoard(empty());
    setResult(null);
    setBusy(false);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Kamu 🔴 vs Komputer 🟡</p>
        <div className="flex items-center gap-2">
          <StatChip label="Beruntun" value={streak} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto max-w-[20rem]">
        <div className="grid grid-cols-7 gap-1 rounded-xl bg-blue-600/80 p-2">
          {Array.from({ length: COLS }, (_, c) => (
            <button
              key={c}
              type="button"
              onClick={() => play(c)}
              disabled={Boolean(result) || busy || board[0][c] !== EMPTY}
              aria-label={`Kolom ${c + 1}`}
              className="flex flex-col gap-1 rounded-md p-0.5 transition-colors hover:bg-white/10 disabled:cursor-default"
            >
              {Array.from({ length: ROWS }, (_, r) => {
                const v = board[r][c];
                return (
                  <span
                    key={r}
                    className={`aspect-square rounded-full ${
                      v === ME ? "bg-red-500" : v === AI ? "bg-amber-400" : "bg-[var(--color-surface)]"
                    }`}
                  />
                );
              })}
            </button>
          ))}
        </div>

        {result && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">
              {result === ME ? "Kamu menang! 🎉" : result === AI ? "Komputer menang" : "Seri"}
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
