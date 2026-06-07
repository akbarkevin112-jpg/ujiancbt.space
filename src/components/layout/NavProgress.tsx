"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Bar progres tipis di atas layar yang muncul setiap terjadi navigasi (klik
 * Link, item menu, atau router.push). Memberi umpan-balik "loading" saat menekan
 * tombol di seluruh dashboard. TIDAK dipasang di interface siswa.
 *
 * Cara kerja: menambal history.pushState/replaceState untuk mendeteksi MULAI
 * navigasi, lalu menyelesaikan bar saat pathname/searchParams berubah (navigasi
 * selesai). Ada jaring pengaman 10 dtk bila rute tak berubah.
 */
export default function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const trickle = useRef<ReturnType<typeof setInterval> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  const finishRef = useRef<() => void>(() => {});

  useEffect(() => {
    const clearTimers = () => {
      if (trickle.current) clearInterval(trickle.current);
      if (safety.current) clearTimeout(safety.current);
      trickle.current = null;
      safety.current = null;
    };
    const finish = () => {
      clearTimers();
      setProgress(100);
      if (hideT.current) clearTimeout(hideT.current);
      hideT.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    };
    const start = () => {
      if (hideT.current) {
        clearTimeout(hideT.current);
        hideT.current = null;
      }
      clearTimers();
      setVisible(true);
      setProgress(8);
      trickle.current = setInterval(() => {
        setProgress((p) => (p >= 90 ? p : p + Math.max(0.5, (90 - p) * 0.08)));
      }, 180);
      safety.current = setTimeout(finish, 10000);
    };

    finishRef.current = finish;

    const h = window.history;
    const origPush = h.pushState;
    const origReplace = h.replaceState;
    h.pushState = function (...args: Parameters<typeof origPush>) {
      start();
      return origPush.apply(this, args);
    };
    h.replaceState = function (...args: Parameters<typeof origReplace>) {
      start();
      return origReplace.apply(this, args);
    };
    const onPop = () => start();
    window.addEventListener("popstate", onPop);

    return () => {
      h.pushState = origPush;
      h.replaceState = origReplace;
      window.removeEventListener("popstate", onPop);
      clearTimers();
      if (hideT.current) clearTimeout(hideT.current);
    };
  }, []);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    finishRef.current();
  }, [pathname, searchParams]);

  if (!visible && progress === 0) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div
        className="h-full rounded-r-full bg-gradient-brand shadow-[0_0_8px_var(--color-primary)] transition-[width,opacity] duration-200 ease-out"
        style={{ width: `${progress}%`, opacity: visible ? 1 : 0 }}
      />
    </div>
  );
}
