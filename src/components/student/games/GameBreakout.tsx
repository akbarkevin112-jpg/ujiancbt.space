"use client";

// Pemecah Bata (Breakout). Murni client, <canvas> kecil + requestAnimationFrame.
// Paddle: panah kiri/kanan atau geser sentuh. Auto-pause saat tab disembunyikan.
// Rekor = skor tertinggi (localStorage).

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const W = 300;
const H = 360;
const PADDLE_W = 64;
const PADDLE_H = 10;
const BALL_R = 5;
const ROWS = 5;
const COLS = 7;
const BRICK_H = 16;
const GAP = 4;
const PAD = 8;
const BRICK_W = (W - PAD * 2 - GAP * (COLS - 1)) / COLS;
const BRICK_COLORS = ["#f87171", "#fb923c", "#fbbf24", "#34d399", "#38bdf8"];

type Ball = { x: number; y: number; vx: number; vy: number };

export default function GameBreakout() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const raf = useRef<number | null>(null);
  const loopRef = useRef<() => void>(() => {}); // loop terbaru → hindari siklus referensi
  const runningRef = useRef(false);
  const paddleX = useRef((W - PADDLE_W) / 2);
  const ball = useRef<Ball>({ x: W / 2, y: H - 40, vx: 2.4, vy: -2.4 });
  const bricks = useRef<boolean[]>([]);
  const left = useRef(false);
  const right = useRef(false);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [running, setRunning] = useState(false);
  const [over, setOver] = useState(false);
  const [won, setWon] = useState(false);
  const [best, updateBest] = useBestScore("ujiancbt_breakout_best", "max");

  const resetBall = useCallback(() => {
    ball.current = { x: W / 2, y: H - 40, vx: Math.random() > 0.5 ? 2.4 : -2.4, vy: -2.4 };
    paddleX.current = (W - PADDLE_W) / 2;
  }, []);

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    // bricks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!bricks.current[r * COLS + c]) continue;
        const x = PAD + c * (BRICK_W + GAP);
        const y = PAD + r * (BRICK_H + GAP) + 8;
        ctx.fillStyle = BRICK_COLORS[r % BRICK_COLORS.length];
        ctx.fillRect(x, y, BRICK_W, BRICK_H);
      }
    }
    // paddle
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(paddleX.current, H - PADDLE_H - 6, PADDLE_W, PADDLE_H);
    // ball
    ctx.beginPath();
    ctx.arc(ball.current.x, ball.current.y, BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = "#34d399";
    ctx.fill();
  }, []);

  const stop = useCallback(() => {
    runningRef.current = false;
    setRunning(false);
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
  }, []);

  const loop = useCallback(() => {
    if (!runningRef.current) return;
    const b = ball.current;
    // paddle dari keyboard
    if (left.current) paddleX.current = Math.max(0, paddleX.current - 5);
    if (right.current) paddleX.current = Math.min(W - PADDLE_W, paddleX.current + 5);

    b.x += b.vx;
    b.y += b.vy;
    if (b.x < BALL_R || b.x > W - BALL_R) b.vx *= -1;
    if (b.y < BALL_R) b.vy *= -1;

    // paddle
    const py = H - PADDLE_H - 6;
    if (b.vy > 0 && b.y + BALL_R >= py && b.y < py + PADDLE_H && b.x >= paddleX.current && b.x <= paddleX.current + PADDLE_W) {
      b.vy *= -1;
      const hit = (b.x - (paddleX.current + PADDLE_W / 2)) / (PADDLE_W / 2);
      b.vx = hit * 3.2;
      b.y = py - BALL_R;
    }

    // bricks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!bricks.current[r * COLS + c]) continue;
        const x = PAD + c * (BRICK_W + GAP);
        const y = PAD + r * (BRICK_H + GAP) + 8;
        if (b.x + BALL_R > x && b.x - BALL_R < x + BRICK_W && b.y + BALL_R > y && b.y - BALL_R < y + BRICK_H) {
          bricks.current[r * COLS + c] = false;
          b.vy *= -1;
          scoreRef.current += 10;
          setScore(scoreRef.current);
          updateBest(scoreRef.current);
          if (bricks.current.every((v) => !v)) {
            setWon(true);
            stop();
          }
        }
      }
    }

    // bawah → kehilangan nyawa
    if (b.y > H + BALL_R) {
      livesRef.current -= 1;
      setLives(livesRef.current);
      if (livesRef.current <= 0) {
        setOver(true);
        stop();
      } else {
        resetBall();
      }
    }

    draw();
    raf.current = requestAnimationFrame(() => loopRef.current());
  }, [draw, resetBall, stop, updateBest]);

  // Loop rAF memanggil versi terbaru lewat ref (assignment hanya di efek).
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  const start = useCallback(() => {
    bricks.current = Array(ROWS * COLS).fill(true);
    scoreRef.current = 0;
    livesRef.current = 3;
    setScore(0);
    setLives(3);
    setOver(false);
    setWon(false);
    resetBall();
    runningRef.current = true;
    setRunning(true);
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => loopRef.current());
  }, [resetBall]);

  // gambar awal
  useEffect(() => {
    bricks.current = Array(ROWS * COLS).fill(true);
    draw();
  }, [draw]);

  // keyboard
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") left.current = true;
      if (e.key === "ArrowRight" || e.key === "d") right.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") left.current = false;
      if (e.key === "ArrowRight" || e.key === "d") right.current = false;
    };
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", dn);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // auto-pause
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && runningRef.current) stop();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [stop]);

  useEffect(() => () => stop(), [stop]);

  const movePaddleTo = (clientX: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((clientX - rect.left) / rect.width) * W;
    paddleX.current = Math.max(0, Math.min(W - PADDLE_W, x - PADDLE_W / 2));
    if (!runningRef.current) draw();
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Hancurkan semua bata</p>
        <div className="flex items-center gap-2">
          <StatChip label="Skor" value={score} />
          <StatChip label="Nyawa" value={lives} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[20rem]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onTouchMove={(e) => movePaddleTo(e.touches[0].clientX)}
          onTouchStart={(e) => movePaddleTo(e.touches[0].clientX)}
          onMouseMove={(e) => {
            if (runningRef.current) movePaddleTo(e.clientX);
          }}
          className="h-auto w-full touch-none rounded-xl border border-[var(--color-border)] bg-slate-900"
        />

        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            {(over || won) && (
              <p className="text-lg font-black text-white">{won ? `Menang! ${score} 🎉` : `Game over · ${score}`}</p>
            )}
            <MiniButton variant="primary" onClick={start}>
              {over || won ? "Main lagi" : "▶ Mulai"}
            </MiniButton>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-[11px] text-[var(--color-text-muted)]">
        Geser jari/mouse atau panah ←/→ untuk menggerakkan paddle.
      </p>
    </div>
  );
}
