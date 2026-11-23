"use client";

import { useCallback, useEffect, useState } from "react";

interface SebEmergencyExitProps {
  /** ID sesi siswa untuk verifikasi kode keluar SEB di server. */
  sessionId?: string;
  /**
   * Mode laman token (/exam): siswa belum punya sesi. Kode diverifikasi lewat
   * /api/seb/verify-quit-lobby (Kode Keluar SEB aktif dari ujian mana pun).
   */
  lobby?: boolean;
}

/** Penanda perangkat per tab untuk batas percobaan kode di laman token. */
function lobbyDeviceId(): string {
  try {
    const key = "seb-exit-device";
    const saved = window.sessionStorage.getItem(key);
    if (saved) return saved;
    const id = crypto.randomUUID();
    window.sessionStorage.setItem(key, id);
    return id;
  } catch {
    return "tanpa-id";
  }
}

/** Buka dialog keluar SEB dari tombol mana pun di halaman. */
export function openSebExitDialog() {
  window.dispatchEvent(new Event("proctor:open-seb-exit"));
}

/**
 * Jalan pintas darurat untuk keluar dari Safe Exam Browser bila tombol/link
 * "Tutup SEB" bermasalah. Dipicu oleh kombinasi rahasia (diketahui pengawas):
 *   Ctrl + Alt + Shift + . (titik) — cukup SEKALI tekan.
 *
 * Hotkey HANYA membuka modal input Kode Keluar SEB — bukan bypass. Kode tetap
 * diverifikasi ke server (/api/seb/verify-quit), jadi siswa tidak bisa keluar
 * sendiri tanpa kode pengawas. Modal ini berdiri sendiri (tidak bergantung pada
 * halaman /seb-quit), sehingga tetap berfungsi walau halaman keluar normal error.
 *
 * Catatan: kode verifikasi tetap perlu koneksi server, jadi saat internet mati
 * total exit ini belum bisa tuntas (lihat quit-password SEB untuk jalur offline).
 *
 * Catatan teknis: pakai `event.code === "Period"` (tombol fisik), bukan
 * `event.key`, karena Shift + titik pada banyak layout menghasilkan ">" sehingga
 * `key` tidak konsisten.
 */
export default function SebEmergencyExit({ sessionId = "", lobby = false }: SebEmergencyExitProps) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Listener kombinasi rahasia — cukup sekali tekan untuk membuka modal.
  // Juga bisa dibuka dari Panel Pengawas lewat event "proctor:open-seb-exit".
  useEffect(() => {
    const openModal = () => {
      setError("");
      setCode("");
      setOpen(true);
    };
    // KELUAR DARURAT SEB (non-Ctrl/Alt agar tidak ditelan SEB): Shift + Backquote
    // (~) 3x cepat. Berbeda dari panel pengawas (Backquote tanpa Shift).
    let taps: number[] = [];
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.shiftKey && e.code === "Backquote")) return;
      e.preventDefault();
      const now = Date.now();
      taps = [...taps.filter((t) => now - t < 1200), now];
      if (taps.length >= 3) {
        taps = [];
        openModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("proctor:open-seb-exit", openModal);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("proctor:open-seb-exit", openModal);
    };
  }, []);

  const handleVerify = useCallback(async () => {
    if (!lobby && !sessionId) {
      setError("Sesi ujian tidak ditemukan pada halaman ini.");
      return;
    }
    if (!code.trim()) {
      setError("Kode tidak boleh kosong.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const res = await fetch(lobby ? "/api/seb/verify-quit-lobby" : "/api/seb/verify-quit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          lobby
            ? { code: code.trim().toUpperCase(), deviceId: lobbyDeviceId() }
            : { code: code.trim().toUpperCase(), sessionId }
        ),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Gagal memverifikasi kode");
      }

      // Berhasil → navigasi ke quitURL agar SEB menutup aplikasi.
      window.location.href = "/api/seb/quit-trigger";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.");
      setIsLoading(false);
    }
  }, [code, sessionId, lobby]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101826] p-8 text-white shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/20 text-red-400">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-7 w-7">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </div>
          <h2 className="text-xl font-bold">{lobby ? "Keluar dari SEB" : "Keluar Darurat SEB"}</h2>
          <p className="mt-2 text-sm text-white/60">
            {lobby
              ? "Minta pengawas memasukkan Kode Keluar SEB untuk menutup aplikasi. Kode dibuat di menu Kode SEB."
              : "Jalan pintas darurat. Masukkan Kode Keluar SEB dari pengawas untuk menutup aplikasi."}
          </p>
        </div>

        <input
          type="text"
          autoFocus
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase().replace(/\s+/g, ""));
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleVerify();
          }}
          placeholder="XXXXXXXX"
          maxLength={12}
          disabled={isLoading}
          className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-center text-xl font-bold tracking-widest text-white outline-none transition-colors focus:border-red-500 focus:ring-1 focus:ring-red-500"
        />

        {error && (
          <p className="mt-3 rounded-md bg-red-500/10 px-3 py-2 text-center text-sm font-semibold text-red-400">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={isLoading}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white/60 transition-colors hover:text-white disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleVerify}
            disabled={isLoading || !code.trim()}
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? "Memverifikasi..." : "Verifikasi & Keluar"}
          </button>
        </div>
      </div>
    </div>
  );
}
