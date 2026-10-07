"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startRetake } from "@/app/(student)/exam/[sessionId]/actions";

interface RetakeOfferProps {
  sessionId: string;
  threshold: number;
  retakesLeft: number;
  maxRetakes: number;
}

/** Tawaran "Ulangi Ujian" di halaman selesai (hanya dirender bila siswa layak). */
export default function RetakeOffer({ sessionId, threshold, retakesLeft, maxRetakes }: RetakeOfferProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () =>
    startTransition(async () => {
      setError(null);
      const res = await startRetake(sessionId);
      if (res.error) {
        setError(res.error);
        setConfirming(false);
        return;
      }
      if (res.redirect) router.replace(res.redirect);
    });

  return (
    <div className="mt-4 rounded-xl border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] p-4 text-left">
      <p className="text-sm font-bold text-[var(--color-warning-fg)]">Nilai Anda di bawah batas {threshold}</p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
        Anda boleh mengulang ujian ini — sisa <strong className="text-[var(--color-text)]">{retakesLeft}</strong> dari{" "}
        {maxRetakes} kesempatan. Yang disimpan adalah <strong className="text-[var(--color-text)]">nilai tertinggi</strong>{" "}
        dari semua percobaan, jadi nilai Anda sekarang tidak akan turun.
      </p>

      {confirming ? (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-semibold text-[var(--color-text)]">
            Mulai ulang sekarang? Semua soal dikerjakan dari awal dengan sisa waktu ujian yang ada.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={pending}
              className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={start}
              disabled={pending}
              className="flex-1 rounded-lg bg-[var(--color-primary)] px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
            >
              {pending ? "Memulai..." : "Ya, Ulangi"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h1.633a.75.75 0 0 0 0-1.5H3.75a.75.75 0 0 0-.75.75v3.682a.75.75 0 0 0 1.5 0v-1.762l.343.343a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.443-.39ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.311h-1.633a.75.75 0 0 0 0 1.5h3.682a.75.75 0 0 0 .75-.75V3.498a.75.75 0 0 0-1.5 0v1.762l-.343-.343A7 7 0 0 0 3.245 8.055a.75.75 0 0 0 1.443.39Z" clipRule="evenodd" />
          </svg>
          Ulangi Ujian
        </button>
      )}

      {error && <p className="mt-2 text-xs font-semibold text-[var(--color-danger-fg)]">{error}</p>}
    </div>
  );
}
