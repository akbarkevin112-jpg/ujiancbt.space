"use client";

import { Suspense, useState, useRef } from "react";
import Button from "@/components/ui/button";
import { useRouter, useSearchParams } from "next/navigation";
import SebEmergencyExit from "@/components/student/SebEmergencyExit";

function SebQuitContent() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId") ?? "";
  const navigatingRef = useRef(false);

  // "Kembali" ke halaman SELESAI ujian (destinasi tetap), BUKAN router.back().
  // router.back() menumpuk pop history → tekan berkali-kali bisa lolos sampai
  // halaman login. Guard ref mencegah klik ganda saat navigasi belum selesai.
  const handleBack = () => {
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    if (sessionId) router.replace(`/exam/${sessionId}/exit`);
    else router.back();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionId) {
      setError("Sesi ujian tidak ditemukan. Kembali ke halaman selesai ujian lalu coba lagi.");
      return;
    }

    if (!code.trim()) {
      setError("Kode tidak boleh kosong.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/seb/verify-quit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code: code.trim().toUpperCase(), sessionId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal memverifikasi kode");
      }

      // Berhasil! Arahkan browser ke quitURL SEB
      // Kita gunakan window.location.href agar SEB menangkap navigasi ini
      window.location.href = "/api/seb/quit-trigger";
    } catch (err: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4 text-[var(--color-text)]">
      <SebEmergencyExit sessionId={sessionId} />
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-danger-bg)]">
            <svg
              className="h-8 w-8 text-[var(--color-danger-fg)]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold">Keluar dari Ujian</h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Minta Kode Keluar SEB kepada pengawas. Kode ini berlaku untuk ujian yang sedang Anda ikuti.
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-6">
          <div>
            <label className="mb-2 block text-sm font-medium">
              Kode Keluar SEB
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-3 text-center text-xl font-bold tracking-widest text-[var(--color-text)] outline-none transition-colors focus:border-[var(--color-info)]/40 focus:ring-1 focus:ring-[var(--color-info)]"
              placeholder="XXXXXXXX"
              maxLength={12}
              disabled={isLoading || !sessionId}
            />
            {!sessionId && (
              <p className="mt-2 text-sm text-[var(--color-warning-fg)]">
                Link keluar belum membawa sesi ujian. Buka dari tombol Tutup SEB Sekarang di halaman selesai.
              </p>
            )}
            {error && <p className="mt-2 text-sm text-[var(--color-danger-fg)]">{error}</p>}
          </div>

          <Button
            type="submit"
            className="w-full py-3"
            disabled={isLoading || !code.trim() || !sessionId}
            loading={isLoading}
          >
            Verifikasi & Keluar
          </Button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={handleBack}
            className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
          >
            &larr; Kembali
          </button>
        </div>
      </div>
    </div>
  );
}

function SebQuitFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4 text-[var(--color-text)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-2xl">
        <p className="text-sm text-[var(--color-text-muted)]">Memuat halaman keluar SEB...</p>
      </div>
    </div>
  );
}

export default function SebQuitPage() {
  return (
    <Suspense fallback={<SebQuitFallback />}>
      <SebQuitContent />
    </Suspense>
  );
}
