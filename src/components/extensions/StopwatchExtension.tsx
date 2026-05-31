"use client";

import { useState, useEffect } from "react";

export default function StopwatchExtension() {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
      interval = setInterval(() => setTime((prev) => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning]);

  const formatTime = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const s = (totalSeconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-4">
      <div className="mb-6 text-6xl font-mono text-[var(--color-primary)] tabular-nums tracking-wider drop-shadow-sm">
        {formatTime(time)}
      </div>
      <div className="flex gap-3">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className={`w-24 rounded-full px-4 py-2 font-bold text-white transition-all active:scale-95 shadow-md ${
            isRunning
              ? "bg-amber-500 hover:bg-amber-600"
              : "bg-emerald-500 hover:bg-emerald-600"
          }`}
        >
          {isRunning ? "Jeda" : "Mulai"}
        </button>
        <button
          onClick={() => {
            setIsRunning(false);
            setTime(0);
          }}
          className="w-24 rounded-full bg-[var(--color-surface-light)] border border-[var(--color-border)] px-4 py-2 font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-border)] transition-all active:scale-95"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
