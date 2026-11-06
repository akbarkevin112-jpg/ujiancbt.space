/* eslint-disable @next/next/no-img-element */
import React from "react";
import ThemeToggle from "@/components/ui/theme-toggle";
import BatteryIndicator from "@/components/student/BatteryIndicator";

interface CbtLayoutProps {
  subjectName: string;
  /** Logo sekolah; kosong = logo Ujian CBT. */
  logoUrl?: string | null;
  timer: React.ReactNode;
  submitButton: React.ReactNode;
  navigation: React.ReactNode;
  children: React.ReactNode;
  /** Kontrol tambahan di header (mis. tombol "Muat ulang halaman"). */
  refreshButton?: React.ReactNode;
}

export default function CbtLayout({
  subjectName,
  logoUrl,
  timer,
  submitButton,
  navigation,
  children,
  refreshButton,
}: CbtLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-background)]">
      {/* ── Sticky Header ── */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 backdrop-blur-sm lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo sekolah" className="h-8 w-8 shrink-0 object-contain sm:h-9 sm:w-9" />
          ) : (
            <img src="/logo-mark.png" alt="Ujian CBT" className="app-logo h-8 sm:h-9 w-auto object-contain drop-shadow-sm transition-all" />
          )}
          <h1 className="truncate text-sm font-bold">{subjectName}</h1>
        </div>

        <div className="flex items-center gap-3">
          {timer}
          <BatteryIndicator />
          {refreshButton}
          <ThemeToggle />
          {submitButton}
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 flex-col gap-3 p-3 lg:flex-row lg:gap-5 lg:p-5">
        {/* Question Panel (main content) */}
        <div className="order-2 flex-1 lg:order-1">{children}</div>

        {/* Navigation Sidebar */}
        <aside className="order-1 w-full lg:order-2 lg:w-56 lg:shrink-0">
          {navigation}
        </aside>
      </div>
    </div>
  );
}
