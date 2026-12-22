"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import clsx from "clsx";
import { Card } from "@/components/ui/card";
import Icon from "@/components/ui/icon";

const OPTIONS = [
  { value: "light", label: "Terang", icon: "sun" as const },
  { value: "dark", label: "Gelap", icon: "moon" as const },
];

// Tema baru diketahui setelah halaman tampil di peramban; sebelum itu jangan tandai pilihan apa pun.
const subscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

/** Pilihan tampilan dasbor. Halaman ujian siswa punya pengaturan sendiri (tetap gelap). */
export default function AppearanceCard() {
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const current = hydrated ? resolvedTheme : undefined;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Tampilan</h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
            Berlaku untuk dasbor di perangkat ini. Halaman ujian siswa tetap gelap.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Tampilan dasbor"
          className="inline-flex rounded-[var(--radius-md)] border border-[var(--color-border-light)] p-0.5"
        >
          {OPTIONS.map((opt) => {
            const active = current === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(opt.value)}
                className={clsx(
                  "focus-ring inline-flex items-center gap-2 rounded-[6px] px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--color-accent)] text-white"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                )}
              >
                <Icon name={opt.icon} size={15} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
