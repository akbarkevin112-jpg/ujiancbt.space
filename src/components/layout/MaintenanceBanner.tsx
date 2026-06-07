"use client";

import { useEffect, useState } from "react";
import { getPlatformSettings } from "@/app/actions/platform-settings";

/** Banner mode pemeliharaan (non-destruktif) dari pengaturan platform. */
export default function MaintenanceBanner() {
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPlatformSettings().then((s) => {
      if (active && s.maintenance.on) setMsg(s.maintenance.message || "");
    });
    return () => {
      active = false;
    };
  }, []);

  if (msg === null) return null;
  return (
    <div className="flex items-start gap-3 border-b border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] px-4 py-2.5 text-sm text-[var(--color-warning-fg)] lg:px-8">
      <span className="mt-0.5 shrink-0">🛠️</span>
      <p className="font-medium">
        {msg || "Sedang ada pemeliharaan sistem. Sebagian fitur mungkin terganggu sementara."}
      </p>
    </div>
  );
}
