"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { DPad, StatChip, MiniButton, swipeDir, type Dir } from "./ui";

const N = 13;
const SPEED = 130; // ms/tick (~7.7 gerak/detik) — ringan.

type Cell = { x: number; y: number };
const DELTA: Record<Dir, Cell> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

function initSnake(): Cell[] {
  return [{ x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 }];
}
function randFood(snake: Cell[]): Cell {
  const occ = new Set(snake.map((c) => `${c.x},${c.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!occ.has(`${x},${y}`)) free.push({ x, y });
  return free[Math.floor(Math.random() * free.length)] ?? { x: 0, y: 0 };
}

export default function GameSnake() {
  const [snake, setSnake] = useState<Cell[]>(initSnake);
  const [food, setFood] = useState<Cell>(() => randFood(initSnake()));
  const [score, setScore] = useState(0);
  const [best, updateBest] = useBestScore("ujiancbt_snake_best", "max");
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Sumber kebenaran loop (hindari closure basi di setInterval).
  const snakeRef = useRef(snake);
  const foodRef = useRef(food);
  const dirRef = useRef<Dir>("right");
  const pendingRef = useRef<Dir>("right");
  const scoreRef = useRef(0);

  useEffect(() => {
    boardRef.current?.focus();
  }, []);

  const endGame = useCallback(() => {
    setRunning(false);
    setOver(true);
  }, []);

  const tick = useCallback(() => {
    dirRef.current = pendingRef.current;
    const d = DELTA[dirRef.current];
    const head = snakeRef.current[0];
    const nh = { x: head.x + d.x, y: head.y + d.y };
    if (nh.x < 0 || nh.x >= N || nh.y < 0 || nh.y >= N) return endGame();
    const ate = nh.x === foodRef.current.x && nh.y === foodRef.current.y;
    const body = ate ? snakeRef.current : snakeRef.current.slice(0, -1);
    if (body.some((c) => c.x === nh.x && c.y === nh.y)) return endGame();
    const ns = [nh, ...snakeRef.current];
    if (ate) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      updateBest(scoreRef.current);
      foodRef.current = randFood(ns);
      setFood(foodRef.current);
    } else {
      ns.pop();
    }
    snakeRef.current = ns;
    setSnake(ns);
  }, [endGame, updateBest]);

  useEffect(() => {
    if (!running || over) return;
    const id = setInterval(tick, SPEED);
    return () => clearInterval(id);
  }, [running, over, tick]);

  // Auto-pause saat tab disembunyikan → hemat CPU/baterai.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const turn = useCallback(
    (dir: Dir) => {
      if (over || dir === OPP[dirRef.current]) return;
      pendingRef.current = dir;
      setRunning(true);
    },
    [over]
  );

  const reset = useCallback(() => {
    const s = initSnake();
    snakeRef.current = s;
    setSnake(s);
    foodRef.current = randFood(s);
    setFood(foodRef.current);
    dirRef.current = "right";
    pendingRef.current = "right";
    scoreRef.current = 0;
    setScore(0);
    setOver(false);
    setRunning(false);
    boardRef.current?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === " ") {
      e.preventDefault();
      if (!over) setRunning((r) => !r);
      return;
    }
    const map: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    turn(dir);
  };

  const headKey = `${snake[0].x},${snake[0].y}`;
  const bodySet = new Set(snake.slice(1).map((c) => `${c.x},${c.y}`));
  const foodKey = `${food.x},${food.y}`;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Makan 🔴, jangan nabrak.</p>
        <div className="flex items-center gap-2">
          <StatChip label="Skor" value={score} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto max-w-[20rem]">
        <div
          ref={boardRef}
          role="grid"
          tabIndex={0}
          aria-label="Papan Snake — panah/WASD, spasi untuk jeda"
          onKeyDown={onKeyDown}
          onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            if (!touch.current) return;
            const dir = swipeDir(e.changedTouches[0].clientX - touch.current.x, e.changedTouches[0].clientY - touch.current.y);
            touch.current = null;
            if (dir) turn(dir);
          }}
          className="grid touch-none select-none gap-[2px] rounded-xl bg-[var(--color-border)]/50 p-2 outline-none focus:ring-2 focus:ring-emerald-500/50"
          style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }}
        >
          {Array.from({ length: N * N }, (_, i) => {
            const x = i % N;
            const y = Math.floor(i / N);
            const key = `${x},${y}`;
            const cls =
              key === headKey ? "bg-emerald-700" : bodySet.has(key) ? "bg-emerald-500" : key === foodKey ? "bg-red-500" : "bg-[var(--color-surface)]";
            return <div key={i} className={`aspect-square rounded-[2px] ${cls}`} />;
          })}
        </div>

        {!running && !over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-black/45 backdrop-blur-sm">
            <p className="text-sm font-bold text-white">Tekan panah / ▶ untuk mulai</p>
          </div>
        )}
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">Game over</p>
            <p className="text-sm text-white/80">Skor: {score}</p>
            <MiniButton variant="primary" onClick={reset}>Main lagi</MiniButton>
          </div>
        )}
      </div>

      <DPad onDir={turn} />

      <div className="mt-3 flex justify-center gap-2">
        {!over && (
          <MiniButton variant="primary" onClick={() => setRunning((r) => !r)}>
            {running ? "Jeda" : "▶ Mulai"}
          </MiniButton>
        )}
        <MiniButton onClick={reset}>Ulang</MiniButton>
      </div>
    </div>
  );
}
