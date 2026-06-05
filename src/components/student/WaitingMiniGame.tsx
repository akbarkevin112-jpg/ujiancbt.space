"use client";

// Minigame 2048 untuk mengisi waktu menunggu kode keluar SEB setelah submit.
// SEPENUHNYA client-side: TIDAK ada panggilan server/DB/jaringan. Skor terbaik
// hanya disimpan di localStorage perangkat (murni hiburan). Tanpa library.

import React, { useCallback, useEffect, useRef, useState } from "react";

type Dir = "left" | "right" | "up" | "down";
const BEST_KEY = "ujiancbt_minigame_2048_best";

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

/** Geser+gabung satu baris ke kiri. */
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
  for (let k = 0; k < 4; k++) {
    if (dir === "left" || dir === "right") line.push(b[i * 4 + k]);
    else line.push(b[k * 4 + i]);
  }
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
  const changed = next.some((v, i) => v !== board[i]);
  return { board: next, gained, changed };
}

function canMove(b: number[]): boolean {
  if (b.some((v) => v === 0)) return true;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = b[r * 4 + c];
      if (c < 3 && b[r * 4 + c + 1] === v) return true;
      if (r < 3 && b[(r + 1) * 4 + c] === v) return true;
    }
  }
  return false;
}

const TILE: Record<number, { bg: string; fg: string }> = {
  2: { bg: "#eee4da", fg: "#776e65" },
  4: { bg: "#ede0c8", fg: "#776e65" },
  8: { bg: "#f2b179", fg: "#ffffff" },
  16: { bg: "#f59563", fg: "#ffffff" },
  32: { bg: "#f67c5f", fg: "#ffffff" },
  64: { bg: "#f65e3b", fg: "#ffffff" },
  128: { bg: "#edcf72", fg: "#ffffff" },
  256: { bg: "#edcc61", fg: "#ffffff" },
  512: { bg: "#edc850", fg: "#ffffff" },
  1024: { bg: "#edc53f", fg: "#ffffff" },
  2048: { bg: "#edc22e", fg: "#ffffff" },
};

function tileStyle(v: number): React.CSSProperties {
  if (v === 0) return { backgroundColor: "var(--color-surface)", color: "transparent" };
  const t = TILE[v] ?? { bg: "#3c3a32", fg: "#ffffff" };
  return { backgroundColor: t.bg, color: t.fg };
}

export default function WaitingMiniGame() {
  const [open, setOpen] = useState(false);
  const [board, setBoard] = useState<number[]>(newBoard);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const [won, setWon] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    try {
      const b = Number(localStorage.getItem(BEST_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (b > 0) setBest(b);
    } catch {
      /* localStorage tak tersedia — abaikan */
    }
  }, []);

  useEffect(() => {
    if (open) boardRef.current?.focus();
  }, [open]);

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
      if (ns > best) {
        setBest(ns);
        try {
          localStorage.setItem(BEST_KEY, String(ns));
        } catch {
          /* abaikan */
        }
      }
      if (!won && next.includes(2048)) setWon(true);
      if (!canMove(next)) setOver(true);
    },
    [board, score, best, over, won]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const map: Record<string, Dir> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      d: "right",
      w: "up",
      s: "down",
    };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    doMove(dir);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    touch.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] shadow-token-sm transition-colors hover:bg-[var(--color-surface)]"
      >
        <span aria-hidden className="text-base">🎮</span>
        Bosan menunggu? Main 2048
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span aria-hidden className="text-base">🎮</span>
          <h3 className="text-sm font-bold">2048</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-center">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Skor</p>
            <p className="font-display text-sm font-bold leading-none">{score}</p>
          </div>
          <div className="rounded-md bg-[var(--color-surface)] px-2.5 py-1 text-center">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Terbaik</p>
            <p className="font-display text-sm font-bold leading-none">{best}</p>
          </div>
        </div>
      </div>

      <div className="relative">
        <div
          ref={boardRef}
          role="grid"
          tabIndex={0}
          aria-label="Papan 2048 — gunakan tombol panah atau geser"
          onKeyDown={onKeyDown}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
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
            <button
              type="button"
              onClick={reset}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
            >
              Main lagi
            </button>
          </div>
        )}
      </div>

      {/* Kontrol layar (untuk sentuh/klik) */}
      <div className="mx-auto mt-3 grid w-32 grid-cols-3 gap-1.5">
        <span />
        <ControlButton label="Atas" onClick={() => doMove("up")}>↑</ControlButton>
        <span />
        <ControlButton label="Kiri" onClick={() => doMove("left")}>←</ControlButton>
        <ControlButton label="Bawah" onClick={() => doMove("down")}>↓</ControlButton>
        <ControlButton label="Kanan" onClick={() => doMove("right")}>→</ControlButton>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <p className="text-[11px] text-[var(--color-text-muted)]">Skor cuma di perangkatmu — murni hiburan.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reset}
            className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
          >
            Ulang
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

function ControlButton({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)] active:scale-95"
    >
      {children}
    </button>
  );
}
