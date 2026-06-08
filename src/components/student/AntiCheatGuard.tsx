"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Button from "@/components/ui/button";
import { unlockSessionLock } from "@/app/(student)/exam/[sessionId]/actions";
import { isIntentionalReloadInFlight } from "@/lib/exam-reload";

type LockReason = "blur" | "fullscreen_exit" | "reload" | "locked" | null;

interface AntiCheatGuardProps {
  children: React.ReactNode;
  onInfraction?: () => void;
  examId?: string;
  sessionId?: string;
  /** Kunci awal dari server (sesi memang sedang terkunci / dibuka-ulang). */
  initialLocked?: boolean;
  initialLockReason?: string | null;
}

export default function AntiCheatGuard({
  children,
  onInfraction,
  examId,
  sessionId,
  initialLocked = false,
  initialLockReason = null,
}: AntiCheatGuardProps) {
  const [isLocked, setIsLocked] = useState(initialLocked);
  const isLockedRef = useRef(initialLocked);
  const onInfractionRef = useRef(onInfraction);
  const [lockReason, setLockReason] = useState<LockReason>(
    initialLocked ? ((initialLockReason as LockReason) ?? "locked") : null
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  useEffect(() => {
    onInfractionRef.current = onInfraction;
  }, [onInfraction]);

  // Fungsi untuk memaksa masuk ke mode Fullscreen
  const requestFullscreen = useCallback(async () => {
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      } else if ((elem as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).webkitRequestFullscreen) {
        await (elem as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).webkitRequestFullscreen();
      } else if ((elem as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).msRequestFullscreen) {
        await (elem as any /* eslint-disable-line @typescript-eslint/no-explicit-any */).msRequestFullscreen();
      }
      setIsLocked(false);
      isLockedRef.current = false;
      setLockReason(null);
    } catch (err) {
      console.warn("Fullscreen request failed:", err);
    }
  }, []);

  const handleUnlock = useCallback(async () => {
    if (!pin.trim()) {
      setPinError("KODE PENGAWAS TIDAK BOLEH KOSONG!");
      return;
    }

    setIsUnlocking(true);
    setPinError("");

    try {
      const isValid = examId && sessionId
        ? await unlockSessionLock(examId, sessionId, pin)
        : false;

      if (isValid) {
        setPinError("");
        setPin("");
        requestFullscreen();
      } else {
        setPinError("KODE PENGAWAS SALAH!");
      }
// eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      setPinError("GAGAL MEMVERIFIKASI KODE.");
    } finally {
      setIsUnlocking(false);
    }
  }, [pin, examId, sessionId, requestFullscreen]);

  // Event Listener: Tab Visibility / Window Blur
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (isIntentionalReloadInFlight()) return; // reload disengaja → bukan pelanggaran
      if (document.hidden || document.visibilityState === "hidden") {
        if (!isLockedRef.current) {
          setIsLocked(true);
          isLockedRef.current = true;
          setLockReason("blur");
          onInfractionRef.current?.();
        }
      }
    };

    const handleBlur = () => {
      if (isIntentionalReloadInFlight()) return; // reload disengaja → bukan pelanggaran
      if (isLockedRef.current) return;

      // Tunggu 1 tick agar browser sempat update document.activeElement.
      // Klik di dalam iframe (GForm, extension panel, dll.) menyebabkan
      // window.blur tapi fokus tetap di halaman — bukan pelanggaran.
      window.setTimeout(() => {
        if (isIntentionalReloadInFlight()) return;
        if (document.activeElement?.tagName === "IFRAME") {
          // Fokus pindah ke iframe di halaman ini → bukan pelanggaran.
          return;
        }
        if (isLockedRef.current) return;
        setIsLocked(true);
        isLockedRef.current = true;
        setLockReason("blur");
        onInfractionRef.current?.();
      }, 0);
    };

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Event Listener: Fullscreen Change
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (isIntentionalReloadInFlight()) return; // reload disengaja → bukan pelanggaran
      if (!document.fullscreenElement) {
        if (!isLockedRef.current) {
          setIsLocked(true);
          isLockedRef.current = true;
          setLockReason("fullscreen_exit");
          onInfractionRef.current?.();
        }
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange); // Safari
    document.addEventListener("mozfullscreenchange", handleFullscreenChange); // Firefox
    document.addEventListener("MSFullscreenChange", handleFullscreenChange); // IE/Edge

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  // Mencegah Copy, Cut, Paste, Context Menu
  useEffect(() => {
    const preventDefault = (e: Event) => e.preventDefault();
    
    document.addEventListener("contextmenu", preventDefault);
    document.addEventListener("copy", preventDefault);
    document.addEventListener("cut", preventDefault);
    document.addEventListener("paste", preventDefault);

    // Mencegah drag untuk select text
    document.addEventListener("dragstart", preventDefault);

    return () => {
      document.removeEventListener("contextmenu", preventDefault);
      document.removeEventListener("copy", preventDefault);
      document.removeEventListener("cut", preventDefault);
      document.removeEventListener("paste", preventDefault);
      document.removeEventListener("dragstart", preventDefault);
    };
  }, []);

  // Blokir SEMUA pintasan keyboard browser, KECUALI kombinasi admin:
  //   Ctrl+Alt+Shift+A  -> Panel Pengawas
  //   Ctrl+Alt+Shift+.  -> keluar SEB darurat
  // Pengetikan biasa (huruf/angka, Shift utk kapital, Tab, panah, Enter, Backspace)
  // tetap jalan agar siswa bisa menjawab.
  //
  // CATATAN: pintasan level OS (Ctrl+Alt+Del, Ctrl+Shift+Esc/Task Manager,
  // Alt+Tab, tombol Windows) TIDAK bisa diblokir dari web — itu hanya bisa
  // dicegah Safe Exam Browser (config SEB sudah menyetel semuanya false).
  useEffect(() => {
    const SYS_KEYS = new Set([
      "PrintScreen", "ContextMenu", "Help",
      "BrowserBack", "BrowserForward", "BrowserRefresh", "BrowserSearch", "BrowserHome", "BrowserFavorites",
    ]);
    const isAdminCombo = (e: KeyboardEvent) =>
      e.ctrlKey && e.altKey && e.shiftKey &&
      (e.code === "KeyA" || e.code === "Period" || e.code === "NumpadDecimal");

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAdminCombo(e)) return; // izinkan combo admin

      const isFnKey = /^F\d{1,2}$/.test(e.key); // F1..F12
      // Ctrl/Alt/Meta + tombol apa pun = pintasan (Shift sendiri utk kapital boleh).
      if (e.ctrlKey || e.altKey || e.metaKey || isFnKey || SYS_KEYS.has(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "PrintScreen") {
          navigator.clipboard?.writeText("").catch(() => {});
        }
      }
    };

    // capture: tangkap sebelum elemen lain (lebih andal mencegah default browser).
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none" // select-none mencegah text selection via Tailwind
      style={{ WebkitUserSelect: "none", msUserSelect: "none", userSelect: "none" }}
    >
      {/* Konten Utama */}
      <div className={isLocked ? "pointer-events-none opacity-0" : "h-full w-full opacity-100"}>
        {children}
      </div>

      {/* Layar Kunci (Opaque Blocker) */}
      {isLocked && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/95 backdrop-blur-3xl px-4 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-500/20 text-red-500 shadow-[0_0_50px_rgba(239,68,68,0.3)] mb-8">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10">
              <path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" />
            </svg>
          </div>
          
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white mb-4">
            UJIAN TERKUNCI
          </h1>
          
          <p className="text-lg text-red-200/80 max-w-2xl leading-relaxed mb-8">
            {lockReason === "blur"
              ? "Sistem mendeteksi Anda mencoba membuka aplikasi atau tab lain. Segala bentuk perpindahan fokus dari layar ujian tidak diperbolehkan."
              : lockReason === "fullscreen_exit"
                ? "Sistem mendeteksi Anda keluar dari mode Layar Penuh (Fullscreen). Anda wajib mengerjakan ujian dalam mode layar penuh."
                : lockReason === "reload"
                  ? "Sistem mendeteksi ujian dibuka ulang (kemungkinan setelah restart / menutup paksa / tombol power). Tindakan ini tercatat sebagai pelanggaran."
                  : "Ujian Anda dalam keadaan terkunci dan menunggu verifikasi Pengawas."}
            <span className="text-white font-semibold block mt-6">Silakan hubungi Pengawas Ujian untuk membuka kembali ujian Anda.</span>
          </p>

          <div className="flex flex-col items-center gap-4 bg-white/5 p-6 rounded-2xl border border-white/10 w-full max-w-sm backdrop-blur-md">
            <label className="text-sm font-bold text-white/70 uppercase tracking-widest">KODE PENGAWAS</label>
            <input 
              type="password" 
              className="w-full text-center tracking-[0.5em] font-mono text-2xl bg-black/50 border border-white/20 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-colors" 
              placeholder="••••••" 
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.toUpperCase());
                setPinError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleUnlock();
              }}
            />
            {pinError && <p className="text-red-400 text-xs font-bold bg-red-500/10 px-3 py-1 rounded-md">{pinError}</p>}
            <Button 
              variant="primary" 
              className="w-full !bg-red-600 hover:!bg-red-500 text-white font-bold py-4 rounded-xl mt-2 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              onClick={handleUnlock}
              disabled={isUnlocking}
            >
              {isUnlocking ? "MEMVERIFIKASI..." : "BUKA KUNCI"}
            </Button>
          </div>

          {/* Animasi grid background */}
          <div className="absolute inset-0 pointer-events-none opacity-[0.03] z-[-1]" style={{ backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        </div>
      )}
    </div>
  );
}
