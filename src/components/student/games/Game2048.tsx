"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { DPad, StatChip, MiniButton, swipeDir, type Dir } from "./ui";

function newBoard(): number[] {
  return addRandom(addRandom(Array(16).fill(0)));
}
function addRandom(board: number[]): number[] {
  const empties = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empties.length === 0) return board;
  const idx = empties[Math.floor(Math.random() * empties.length)];
  const next = [...board];
  next[idx] = Math.random() < 0.9 ? 2 : 4;
  return next;
}
function slide(line: number[]): { line: number[]; gained: number } {
  const nums = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
      const merged = nums[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(nums[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { line: out, gained };
}
function getLine(b: number[], i: number, dir: Dir): number[] {
  const line: number[] = [];
  for (let k = 0; k < 4; k++) line.push(dir === "left" || dir === "right" ? b[i * 4 + k] : b[k * 4 + i]);
  if (dir === "right" || dir === "down") line.reverse();
  return line;
}
function setLine(b: number[], i: number, dir: Dir, line: number[]) {
  const out = dir === "right" || dir === "down" ? [...line].reverse() : line;
  for (let k = 0; k < 4; k++) {
    if (dir === "left" || dir === "right") b[i * 4 + k] = out[k];
    else b[k * 4 + i] = out[k];
  }
}
function move(board: number[], dir: Dir): { board: number[]; gained: number; changed: boolean } {
  const next = [...board];
  let gained = 0;
  for (let i = 0; i < 4; i++) {
    const s = slide(getLine(next, i, dir));
    gained += s.gained;
    setLine(next, i, dir, s.line);
  }
  return { board: next, gained, changed: next.some((v, i) => v !== board[i]) };
}
function canMove(b: number[]): boolean {
  if (b.some((v) => v === 0)) return true;
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const v = b[r * 4 + c];
      if (c < 3 && b[r * 4 + c + 1] === v) return true;
      if (r < 3 && b[(r + 1) * 4 + c] === v) return true;
    }
  return false;
}

const TILE: Record<number, { bg: string; fg: string }> = {
  2: { bg: "#eee4da", fg: "#776e65" },
  4: { bg: "#ede0c8", fg: "#776e65" },
  8: { bg: "#f2b179", fg: "#fff" },
  16: { bg: "#f59563", fg: "#fff" },
  32: { bg: "#f67c5f", fg: "#fff" },
  64: { bg: "#f65e3b", fg: "#fff" },
  128: { bg: "#edcf72", fg: "#fff" },
  256: { bg: "#edcc61", fg: "#fff" },
  512: { bg: "#edc850", fg: "#fff" },
  1024: { bg: "#edc53f", fg: "#fff" },
  2048: { bg: "#edc22e", fg: "#fff" },
};
function tileStyle(v: number): React.CSSProperties {
  if (v === 0) return { backgroundColor: "var(--color-surface)", color: "transparent" };
  const t = TILE[v] ?? { bg: "#3c3a32", fg: "#fff" };
  return { backgroundColor: t.bg, color: t.fg };
}

export default function Game2048() {
  const [board, setBoard] = useState<number[]>(newBoard);
  const [score, setScore] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_2048_best", "max");
  const [over, setOver] = useState(false);
  const [won, setWon] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    boardRef.current?.focus();
  }, []);

  const reset = useCallback(() => {
    setBoard(newBoard());
    setScore(0);
    setOver(false);
    setWon(false);
    boardRef.current?.focus();
  }, []);

  const doMove = useCallback(
    (dir: Dir) => {
      if (over) return;
      const res = move(board, dir);
      if (!res.changed) return;
      const next = addRandom(res.board);
      setBoard(next);
      const ns = score + res.gained;
      setScore(ns);
      updateBest(ns);
      if (!won && next.includes(2048)) setWon(true);
      if (!canMove(next)) setOver(true);
    },
    [board, score, over, won, updateBest]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, Dir> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    doMove(dir);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Gabungkan angka jadi 2048.</p>
        <div className="flex items-center gap-2">
          <StatChip label="Skor" value={score} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative">
        <div
          ref={boardRef}
          role="grid"
          tabIndex={0}
          aria-label="Papan 2048 — panah atau geser"
          onKeyDown={onKeyDown}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dir = swipeDir(e.changedTouches[0].clientX - touch.current.x, e.changedTouches[0].clientY - touch.current.y);
            touch.current = null;
            if (dir) doMove(dir);
          }}
          className="grid touch-none select-none grid-cols-4 gap-2 rounded-xl bg-[var(--color-border)]/50 p-2 outline-none focus:ring-2 focus:ring-emerald-500/50"
        >
          {board.map((v, i) => (
            <div
              key={i}
              className="flex aspect-square items-center justify-center rounded-md font-display font-bold transition-colors duration-100"
              style={{ ...tileStyle(v), fontSize: v >= 1000 ? "0.95rem" : v >= 100 ? "1.1rem" : "1.3rem" }}
            >
              {v !== 0 ? v : ""}
            </div>
          ))}
        </div>

        {(over || won) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">{won && !over ? "🎉 Tembus 2048!" : "Permainan selesai"}</p>
            <p className="text-sm text-white/80">Skor: {score}</p>
            <MiniButton variant="primary" onClick={reset}>Main lagi</MiniButton>
          </div>
        )}
      </div>

      <DPad onDir={doMove} />

      <div className="mt-3 flex justify-end">
        <MiniButton onClick={reset}>Ulang</MiniButton>
      </div>
    </div>
  );
}
