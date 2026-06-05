"use client";

// Skor terbaik per game — disimpan HANYA di localStorage perangkat (tanpa server/DB).
import { useCallback, useEffect, useState } from "react";

export function useBestScore(
  key: string,
  mode: "max" | "min" = "max"
): [number | null, (value: number) => void] {
  const [best, setBest] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw !== null && raw !== "") setBest(Number(raw));
    } catch {
      /* localStorage tak tersedia — abaikan */
    }
  }, [key]);

  // Stabil (useCallback) — penting agar loop game (mis. Snake) tak reset tiap render.
  const update = useCallback(
    (value: number) =>
      setBest((prev) => {
        const better = prev === null || (mode === "max" ? value > prev : value < prev);
        if (!better) return prev;
        try {
          localStorage.setItem(key, String(value));
        } catch {
          /* abaikan */
        }
        return value;
      }),
    [key, mode]
  );

  return [best, update];
}
