"use client";

// Tetris (Balok Jatuh). Murni client, grid div (ringan, seperti Snake). Logika
// di ref agar bebas closure basi; tampilan disimpan di state `view` (jangan baca
// ref saat render). Keyboard (panah/spasi) + DPad + tombol Putar. Auto-pause
// saat tab disembunyikan.

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton, DPad, type Dir } from "./ui";

const COLS = 10;
const ROWS = 16;
const COLORS = [
  "",
  "bg-cyan-400",
  "bg-yellow-400",
  "bg-purple-400",
  "bg-emerald-400",
  "bg-red-400",
  "bg-blue-400",
  "bg-orange-400",
];
const SHAPES: { m: number[][]; color: number }[] = [
  { m: [[1, 1, 1, 1]], color: 1 }, // I
  { m: [[1, 1], [1, 1]], color: 2 }, // O
  { m: [[1, 1, 1], [0, 1, 0]], color: 3 }, // T
  { m: [[0, 1, 1], [1, 1, 0]], color: 4 }, // S
  { m: [[1, 1, 0], [0, 1, 1]], color: 5 }, // Z
  { m: [[1, 0, 0], [1, 1, 1]], color: 6 }, // J
  { m: [[0, 0, 1], [1, 1, 1]], color: 7 }, // L
];

type Piece = { m: number[][]; r: number; c: number; color: number };

function emptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}
function rotateCW(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  return Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => m[rows - 1 - r][c]));
}
function spawnPiece(): Piece {
  const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return { m: s.m, color: s.color, r: 0, c: Math.floor((COLS - s.m[0].length) / 2) };
}

export default function GameTetris() {
  const boardRef = useRef<number[][]>(emptyBoard());
  const pieceRef = useRef<Piece | null>(null);
  const scoreRef = useRef(0);
  const linesRef = useRef(0);
  const runningRef = useRef(false);
  const overRef = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepRef = useRef<() => void>(() => {}); // dipakai loop → hindari siklus referensi

  const [view, setView] = useState<number[][]>(() => emptyBoard());
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [best, updateBest] = useBestScore("ujiancbt_tetris_best", "max");
  const boxRef = useRef<HTMLDivElement>(null);

  // Bangun grid tampilan (board + piece aktif) ke STATE — bukan dibaca saat render.
  const commit = useCallback(() => {
    const v = boardRef.current.map((row) => [...row]);
    const p = pieceRef.current;
    if (p) {
      for (let i = 0; i < p.m.length; i++)
        for (let j = 0; j < p.m[i].length; j++)
          if (p.m[i][j] && p.r + i >= 0 && p.r + i < ROWS) v[p.r + i][p.c + j] = p.color;
    }
    setView(v);
  }, []);

  const collides = useCallback((m: number[][], r: number, c: number): boolean => {
    for (let i = 0; i < m.length; i++) {
      for (let j = 0; j < m[i].length; j++) {
        if (!m[i][j]) continue;
        const nr = r + i;
        const nc = c + j;
        if (nc < 0 || nc >= COLS || nr >= ROWS) return true;
        if (nr >= 0 && boardRef.current[nr][nc]) return true;
      }
    }
    return false;
  }, []);

  const stopTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    const speed = Math.max(120, 600 - linesRef.current * 25);
    timer.current = setInterval(() => stepRef.current(), speed);
  }, [stopTimer]);

  const lockAndNext = useCallback(() => {
    const p = pieceRef.current!;
    for (let i = 0; i < p.m.length; i++)
      for (let j = 0; j < p.m[i].length; j++)
        if (p.m[i][j] && p.r + i >= 0) boardRef.current[p.r + i][p.c + j] = p.color;

    let cleared = 0;
    boardRef.current = boardRef.current.filter((row) => {
      if (row.every((v) => v)) {
        cleared++;
        return false;
      }
      return true;
    });
    while (boardRef.current.length < ROWS) boardRef.current.unshift(Array(COLS).fill(0));
    if (cleared > 0) {
      linesRef.current += cleared;
      scoreRef.current += [0, 40, 100, 300, 1200][cleared];
      setLines(linesRef.current);
      setScore(scoreRef.current);
      updateBest(scoreRef.current);
      startTimer(); // sesuaikan kecepatan dengan level baru
    }

    const np = spawnPiece();
    if (collides(np.m, np.r, np.c)) {
      pieceRef.current = null;
      overRef.current = true;
      runningRef.current = false;
      setOver(true);
      setRunning(false);
      stopTimer();
      commit();
      return;
    }
    pieceRef.current = np;
    commit();
  }, [collides, commit, startTimer, stopTimer, updateBest]);

  const step = useCallback(() => {
    const p = pieceRef.current;
    if (!p || overRef.current) return;
    if (!collides(p.m, p.r + 1, p.c)) {
      p.r += 1;
      commit();
    } else {
      lockAndNext();
    }
  }, [collides, lockAndNext, commit]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  const move = useCallback(
    (dc: number) => {
      const p = pieceRef.current;
      if (!p || overRef.current || !runningRef.current) return;
      if (!collides(p.m, p.r, p.c + dc)) {
        p.c += dc;
        commit();
      }
    },
    [collides, commit]
  );

  const rotate = useCallback(() => {
    const p = pieceRef.current;
    if (!p || overRef.current || !runningRef.current) return;
    const rm = rotateCW(p.m);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(rm, p.r, p.c + kick)) {
        p.m = rm;
        p.c += kick;
        commit();
        return;
      }
    }
  }, [collides, commit]);

  const hardDrop = useCallback(() => {
    const p = pieceRef.current;
    if (!p || overRef.current || !runningRef.current) return;
    while (!collides(p.m, p.r + 1, p.c)) p.r += 1;
    lockAndNext();
  }, [collides, lockAndNext]);

  const start = useCallback(() => {
    boardRef.current = emptyBoard();
    scoreRef.current = 0;
    linesRef.current = 0;
    overRef.current = false;
    runningRef.current = true;
    pieceRef.current = spawnPiece();
    setScore(0);
    setLines(0);
    setOver(false);
    setRunning(true);
    startTimer();
    commit();
    boxRef.current?.focus();
  }, [commit, startTimer]);

  const onDir = useCallback(
    (d: Dir) => {
      if (d === "left") move(-1);
      else if (d === "right") move(1);
      else if (d === "down") step();
      else if (d === "up") rotate();
    },
    [move, rotate, step]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d", "w", "s"].includes(k)) e.preventDefault();
    if (k === "ArrowLeft" || k === "a") move(-1);
    else if (k === "ArrowRight" || k === "d") move(1);
    else if (k === "ArrowUp" || k === "w") rotate();
    else if (k === "ArrowDown" || k === "s") step();
    else if (k === " ") hardDrop();
  };

  // Auto-pause saat tab disembunyikan.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && runningRef.current) {
        runningRef.current = false;
        setRunning(false);
        stopTimer();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [stopTimer]);

  useEffect(() => () => stopTimer(), [stopTimer]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Susun & hapus baris</p>
        <div className="flex items-center gap-2">
          <StatChip label="Skor" value={score} />
          <StatChip label="Baris" value={lines} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto max-w-[14rem]">
        <div
          ref={boxRef}
          role="grid"
          tabIndex={0}
          aria-label="Papan Tetris — panah gerak/putar, spasi jatuhkan"
          onKeyDown={onKeyDown}
          className="grid gap-[2px] rounded-xl bg-[var(--color-border)]/50 p-2 outline-none focus:ring-2 focus:ring-emerald-500/50"
          style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
        >
          {view.flat().map((v, i) => (
            <div key={i} className={`aspect-square rounded-[2px] ${v ? COLORS[v] : "bg-[var(--color-surface)]"}`} />
          ))}
        </div>

        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            {over && <p className="text-lg font-black text-white">Game over · {score}</p>}
            <MiniButton variant="primary" onClick={start}>
              {over ? "Main lagi" : "▶ Mulai"}
            </MiniButton>
          </div>
        )}
      </div>

      <DPad onDir={onDir} />
      <div className="mt-2 flex justify-center gap-2">
        <MiniButton onClick={rotate}>⟳ Putar</MiniButton>
        <MiniButton onClick={hardDrop}>⤓ Jatuhkan</MiniButton>
      </div>
    </div>
  );
}
