"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { unlockProctorPanel } from "@/app/(student)/exam/[sessionId]/actions";
import type { ProctorSessionInfo } from "@/types";

/**
 * Panel Pengawas tersembunyi di layar siswa. Dibuka pengawas dengan kombinasi
 * rahasia: Ctrl + Alt + Shift + A. Aksi dikunci PIN Pengawas (diverifikasi di
 * server — PIN tak pernah dikirim ke klien). Isi: info sesi (nama, terjawab,
 * sisa waktu, koneksi), Muat ulang halaman, dan Keluar SEB.
 *
 * SEB darurat keluar: panel memancarkan event "proctor:open-seb-exit" yang
 * didengar oleh SebEmergencyExit untuk membuka kotak kode keluar SEB.
 */
function sessionIdFromPath(pathname: string): string | null {
  const m = pathname.match(/^\/exam\/([0-9a-fA-F-]{36})/);
  return m ? m[1] : null;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Waktu habis";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
}

export default function ProctorPanel() {
  const pathname = usePathname();
  const sessionId = sessionIdFromPath(pathname);

  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [info, setInfo] = useState<ProctorSessionInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  const close = useCallback(() => {
    setOpen(false);
    setPin("");
    setInfo(null);
    setError("");
    setLoading(false);
  }, []);

  // Hotkey rahasia PANEL PENGAWAS (non-Ctrl/Alt agar tidak ditelan SEB):
  // ketuk Backquote (`, tombol tilde pojok kiri-atas) 3x cepat (<1,2 dtk).
  // Tidak mengganggu pengetikan jawaban (di-preventDefault) & tidak memengaruhi ujian.
  useEffect(() => {
    let taps: number[] = [];
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Backquote" || e.shiftKey) return; // Shift+` = keluar darurat
      e.preventDefault();
      const now = Date.now();
      taps = [...taps.filter((t) => now - t < 1200), now];
      if (taps.length >= 3) {
        taps = [];
        setError("");
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Status koneksi + Esc untuk tutup.
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) close();
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open, close]);

  const handleVerify = useCallback(async () => {
    if (!sessionId) return;
    if (!pin.trim()) {
      setError("Masukkan PIN Pengawas.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await unlockProctorPanel(sessionId, pin.trim());
      if (res.error || !res.ok) {
        setError(res.error || "Gagal memverifikasi PIN.");
        setLoading(false);
        return;
      }
      setInfo(res.info ?? null);
      setLoading(false);
    } catch {
      setError("Tidak bisa memverifikasi (koneksi?). Coba lagi.");
      setLoading(false);
    }
  }, [sessionId, pin]);

  if (!open) return null;

  const remaining = info ? new Date(info.waktuSelesai).getTime() - new Date(info.serverTime).getTime() : 0;
  const fieldClass = "rounded-lg bg-black/40 px-3 py-2";

  return createPortal(
    <div
      className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Panel Pengawas"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101826] p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" /></svg>
            </span>
            <h2 className="text-lg font-bold">Panel Pengawas</h2>
          </div>
          <button type="button" onClick={close} aria-label="Tutup" className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>
          </button>
        </div>

        {/* Status koneksi (selalu tampil) */}
        <div className="mb-4 flex items-center gap-2 text-sm">
          <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? "bg-emerald-400" : "bg-red-400"}`} />
          <span className="text-white/70">{isOnline ? "Terhubung internet" : "Koneksi terputus"}</span>
        </div>

        {!sessionId ? (
          <div className="space-y-4">
            <p className="text-sm text-white/60">
              Fitur lengkap (info sesi & Keluar SEB) aktif saat siswa sedang mengerjakan ujian.
            </p>
            <button type="button" onClick={() => window.location.assign(window.location.href)} className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-semibold hover:bg-white/20">
              Muat Ulang Halaman
            </button>
          </div>
        ) : !info ? (
          <div className="space-y-3">
            <p className="text-sm text-white/60">Masukkan PIN Pengawas untuk membuka kontrol.</p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\s+/g, "").toUpperCase());
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleVerify();
              }}
              placeholder="PIN Pengawas"
              disabled={loading}
              className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-center text-xl font-bold tracking-widest outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            />
            {error && <p className="rounded-md bg-red-500/10 px-3 py-2 text-center text-sm font-semibold text-red-400">{error}</p>}
            <button
              type="button"
              onClick={handleVerify}
              disabled={loading || !pin.trim()}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Memverifikasi..." : "Buka Kontrol"}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Info sesi */}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className={fieldClass}>
                <p className="text-[11px] uppercase tracking-wider text-white/40">Nama</p>
                <p className="font-semibold">{info.nama}</p>
              </div>
              <div className={fieldClass}>
                <p className="text-[11px] uppercase tracking-wider text-white/40">Kelas</p>
                <p className="font-semibold">{info.kelas}</p>
              </div>
              <div className={fieldClass}>
                <p className="text-[11px] uppercase tracking-wider text-white/40">Terjawab</p>
                <p className="font-semibold">{info.answered} / {info.total}</p>
              </div>
              <div className={fieldClass}>
                <p className="text-[11px] uppercase tracking-wider text-white/40">Sisa waktu</p>
                <p className="font-semibold">{formatRemaining(remaining)}</p>
              </div>
              <div className={`${fieldClass} col-span-2`}>
                <p className="text-[11px] uppercase tracking-wider text-white/40">Mapel</p>
                <p className="font-semibold">{info.mapel}</p>
              </div>
            </div>

            {/* Aksi */}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => window.location.assign(window.location.href)} className="rounded-xl bg-white/10 py-2.5 text-sm font-semibold hover:bg-white/20">
                Muat Ulang
              </button>
              <button type="button" onClick={() => window.location.assign("/api/seb/quit-trigger")} className="rounded-xl bg-red-600 py-2.5 text-sm font-bold hover:bg-red-500">
                Keluar SEB
              </button>
            </div>
            <p className="text-center text-[11px] text-white/40">Khusus pengawas — jangan bagikan PIN ke siswa.</p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
