"use client";

import { useState, useEffect, useRef } from "react";

interface WaitingRoomProps {
  mapel: string;
  waktuMulai: string;
  serverTime: string;
  studentName: string;
  onStart: () => void;
}

export default function WaitingRoom({
  mapel,
  waktuMulai,
  serverTime,
  studentName,
  onStart,
}: WaitingRoomProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [isReady, setIsReady] = useState(false);
  const hasTriggered = useRef(false);

  useEffect(() => {
    const serverNow = new Date(serverTime).getTime();
    const clientNow = Date.now();
    const offset = serverNow - clientNow;

    const startTime = new Date(waktuMulai).getTime();

    // Initial check
    const initialDiff = Math.max(0, Math.floor((startTime - (Date.now() + offset)) / 1000));
    if (initialDiff <= 0) {
      if (!hasTriggered.current) {
        hasTriggered.current = true;
        onStart();
      }
      return;
    }
    
// eslint-disable-next-line react-hooks/set-state-in-effect
    setRemainingSeconds(initialDiff);
    setIsReady(true);

    const interval = setInterval(() => {
      const correctedNow = Date.now() + offset;
      const diff = Math.max(0, Math.floor((startTime - correctedNow) / 1000));
      
      setRemainingSeconds(diff);

      if (diff <= 0 && !hasTriggered.current) {
        hasTriggered.current = true;
        clearInterval(interval);
        onStart();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [waktuMulai, serverTime, onStart]);

  if (!isReady) return null; // Prevent hydration flash

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--color-background)] p-4 sm:p-8">
      <div className="w-full max-w-2xl text-center">
        {/* Lottie or Icon placeholder */}
        <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-12 animate-pulse"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        
        <h1 className="mb-2 text-3xl font-bold md:text-5xl">Ruang Tunggu Ujian</h1>
        <p className="text-lg text-[var(--color-text-muted)] md:text-xl">
          Halo <span className="font-semibold text-[var(--color-text)]">{studentName}</span>, ujian Anda akan segera dimulai.
        </p>

        <div className="my-10 flex flex-col items-center justify-center rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-xl">
          <div className="mb-6 flex items-center gap-3 text-lg font-medium text-[var(--color-primary)]">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
            <span>Mata Pelajaran: {mapel}</span>
          </div>
          
          <div className="flex items-baseline gap-4 font-mono">
            <div className="flex flex-col items-center">
              <span className="text-6xl font-black tabular-nums md:text-8xl">
                {String(minutes).padStart(2, "0")}
              </span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
                Menit
              </span>
            </div>
            <span className="text-6xl font-black text-[var(--color-text-muted)]/30 md:text-8xl">:</span>
            <div className="flex flex-col items-center">
              <span className="text-6xl font-black tabular-nums md:text-8xl">
                {String(seconds).padStart(2, "0")}
              </span>
              <span className="mt-2 text-sm font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
                Detik
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-left text-sm text-amber-600 dark:text-amber-400">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-5 w-5 flex-shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <p>
            <strong>Mohon perhatian:</strong> Jangan menutup atau me-refresh (*reload*) halaman ini.
            Layar akan otomatis berubah menjadi lembar soal ujian ketika hitung mundur mencapai angka nol.
          </p>
        </div>
      </div>
    </div>
  );
}
