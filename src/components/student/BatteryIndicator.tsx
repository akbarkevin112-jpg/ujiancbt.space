"use client";

import { useEffect, useState } from "react";

/**
 * Indikator baterai laptop di header ujian siswa.
 *
 * Memakai Battery Status API (`navigator.getBattery()`) — didukung browser
 * berbasis Chromium (Chrome, Edge, dan Safe Exam Browser). Bila browser tidak
 * mendukung (mis. Firefox/Safari) atau gagal, komponen tidak menampilkan apa pun
 * (return null) sehingga aman.
 *
 * Warna berubah sesuai kondisi: hijau (aman/mengisi), kuning (≤20%), merah +
 * berkedip (≤10% & tidak mengisi) agar siswa/pengawas sigap mencolok daya.
 */

type BatteryManager = {
  level: number; // 0..1
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
};

interface BatteryState {
  level: number;
  charging: boolean;
}

export default function BatteryIndicator() {
  const [battery, setBattery] = useState<BatteryState | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager> };
    if (typeof nav.getBattery !== "function") return; // tidak didukung → sembunyikan

    let manager: BatteryManager | null = null;
    let cancelled = false;
    const update = () => {
      if (manager && !cancelled) {
        setBattery({ level: manager.level, charging: manager.charging });
      }
    };

    nav
      .getBattery()
      .then((bm) => {
        if (cancelled) return;
        manager = bm;
        update();
        bm.addEventListener("levelchange", update);
        bm.addEventListener("chargingchange", update);
      })
      .catch(() => {
        /* gagal baca baterai → biarkan tersembunyi */
      });

    // Cadangan: sebagian Chromium jarang memicu event → segarkan berkala.
    const interval = window.setInterval(update, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (manager) {
        manager.removeEventListener("levelchange", update);
        manager.removeEventListener("chargingchange", update);
      }
    };
  }, []);

  if (!battery) return null;

  const pct = Math.max(0, Math.min(100, Math.round(battery.level * 100)));
  const charging = battery.charging;
  const low = pct <= 20 && !charging;
  const critical = pct <= 10 && !charging;

  const fillColor = charging || pct > 20
    ? "var(--color-success-fg)"
    : pct > 10
      ? "var(--color-warning-fg)"
      : "var(--color-danger-fg)";

  const textColor = critical ? "var(--color-danger-fg)" : "var(--color-text-muted)";

  // Lebar isi baterai (area dalam ikon: x=3 sampai x=20 → maksimal 17).
  const innerMax = 17;
  const fillW = Math.max(pct > 0 ? 1.5 : 0, (innerMax * pct) / 100);

  const title = charging
    ? `Baterai ${pct}% (sedang mengisi daya)`
    : low
      ? `Baterai ${pct}% — segera colok daya!`
      : `Baterai ${pct}%`;

  return (
    <span
      title={title}
      aria-label={title}
      className={`hidden h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-2 text-xs font-semibold sm:inline-flex ${critical ? "animate-pulse" : ""}`}
      style={{ color: textColor }}
    >
      <span className="relative inline-flex items-center">
        <svg width="28" height="14" viewBox="0 0 28 14" fill="none" aria-hidden="true">
          {/* Badan baterai */}
          <rect x="1" y="2" width="21" height="10" rx="2.5" stroke="var(--color-text-muted)" strokeWidth="1.3" opacity="0.7" />
          {/* Terminal */}
          <rect x="23.4" y="5" width="2.4" height="4" rx="1" fill="var(--color-text-muted)" opacity="0.7" />
          {/* Isi */}
          <rect x="3" y="4" width={fillW} height="6" rx="1" fill={fillColor} />
        </svg>
        {charging && (
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            fill="var(--color-success-fg)"
            stroke="#ffffff"
            strokeWidth="1"
            aria-hidden="true"
          >
            <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
          </svg>
        )}
      </span>
      <span className="tabular-nums">{pct}%</span>
    </span>
  );
}
