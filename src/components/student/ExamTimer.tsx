"use client";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { useState, useEffect, useCallback, useRef } from "react";

interface ExamTimerProps {
  waktuSelesai: string;
  serverTime: string;
  durasiMinimal: number; // menit
  waktuMulai: string;
  onTimeUp: () => void;
  onCanSubmit: (canSubmit: boolean) => void;
}

export default function ExamTimer({
  waktuSelesai,
  serverTime,
  durasiMinimal,
  waktuMulai,
  onTimeUp,
  onCanSubmit,
}: ExamTimerProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const hasTriggeredTimeUp = useRef(false);

  useEffect(() => {
    // Hitung offset antara waktu server dan waktu client
    const serverNow = new Date(serverTime).getTime();
    const clientNow = Date.now();
    const offset = serverNow - clientNow;

    const endTime = new Date(waktuSelesai).getTime();
    const startTime = new Date(waktuMulai).getTime();
    const minDurationMs = durasiMinimal * 60 * 1000;

    const interval = setInterval(() => {
      const correctedNow = Date.now() + offset;
      const diff = Math.max(0, Math.floor((endTime - correctedNow) / 1000));
      setRemainingSeconds(diff);

      // Cek apakah durasi minimal sudah tercapai
      const elapsed = correctedNow - startTime;
      onCanSubmit(elapsed >= minDurationMs);

      if (diff <= 0 && !hasTriggeredTimeUp.current) {
        hasTriggeredTimeUp.current = true;
        clearInterval(interval);
        onTimeUp();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [waktuSelesai, serverTime, durasiMinimal, waktuMulai, onTimeUp, onCanSubmit]);

  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  const isWarning = remainingSeconds <= 600; // 10 menit terakhir
  const isUrgent = remainingSeconds <= 300; // 5 menit terakhir
  const isCritical = remainingSeconds <= 60; // 1 menit terakhir
  const warningLabel = isCritical
    ? "1 menit terakhir"
    : isUrgent
      ? "5 menit terakhir"
      : isWarning
        ? "10 menit terakhir"
        : "";

  return (
    <div
      className={`flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-lg font-bold tabular-nums transition-colors ${
        isCritical
          ? "animate-pulse bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]"
          : isUrgent
            ? "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
            : isWarning
              ? "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
            : "bg-[var(--color-surface)] text-[var(--color-text)]"
      }`}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5 flex-shrink-0">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z" clipRule="evenodd" />
      </svg>
      <span>
        {hours > 0 && `${String(hours).padStart(2, "0")}:`}
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </span>
      {warningLabel && (
        <span className="hidden border-l border-current/25 pl-2 font-sans text-[10px] font-bold uppercase tracking-normal sm:inline">
          {warningLabel}
        </span>
      )}
    </div>
  );
}
