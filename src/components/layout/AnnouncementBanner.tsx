"use client";

import { useEffect, useState } from "react";
import { getActiveAnnouncement } from "@/app/actions/announcements";
import type { PlatformAnnouncement } from "@/types";

/** Banner pengumuman platform (dari super admin). Dismiss per-id via localStorage. */
export default function AnnouncementBanner() {
  const [a, setA] = useState<PlatformAnnouncement | null>(null);

  useEffect(() => {
    let active = true;
    getActiveAnnouncement().then((res) => {
      if (!active || !res) return;
      try {
        if (localStorage.getItem(`ann-dismissed-${res.id}`)) return;
      } catch {
        /* abaikan */
      }
      setA(res);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!a) return null;
  const warn = a.level === "warning";
  const dismiss = () => {
    try {
      localStorage.setItem(`ann-dismissed-${a.id}`, "1");
    } catch {
      /* abaikan */
    }
    setA(null);
  };

  return (
    <div
      className={`flex items-start gap-3 border-b px-4 py-2.5 text-sm lg:px-8 ${
        warn
          ? "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
          : "border-[var(--color-info)]/30 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]"
      }`}
    >
      <span className="mt-0.5 shrink-0">📣</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{a.judul}</p>
        <p className="text-[var(--color-text)]/80">{a.isi}</p>
      </div>
      <button type="button" onClick={dismiss} aria-label="Tutup pengumuman" className="shrink-0 rounded p-1 transition-opacity hover:opacity-70">
        ✕
      </button>
    </div>
  );
}
