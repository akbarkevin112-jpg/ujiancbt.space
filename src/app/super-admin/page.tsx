/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getPlatformOverview, getPlatformAuditLog, getPlatformHealth, getSubscriptionRequests } from "@/app/actions/platform";
import LogoutButton from "@/components/ui/logout-button";
import ThemeToggle from "@/components/ui/theme-toggle";
import ErrorState from "@/components/ui/error-state";
import NavProgress from "@/components/layout/NavProgress";
import ChatWidget from "@/components/chat/ChatWidget";
import SuperAdminConsole from "@/components/superadmin/SuperAdminConsole";
import { listTestimonials } from "@/app/actions/testimonials";
import { listAnnouncements } from "@/app/actions/announcements";
import { getPlatformSettings } from "@/app/actions/platform-settings";
import { getPricingConfig } from "@/app/actions/pricing";
import { getPaymentConfig } from "@/app/actions/payment-config";

export const metadata: Metadata = { title: "Super Admin — Ujian CBT" };

export default async function SuperAdminPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isSuperAdmin(session)) redirect("/unauthorized");

  const [{ institutions, stats, alerts, trend, error }, audit, testimonials, announcements, settings, health, pricing, payment, subReqs] = await Promise.all([
    getPlatformOverview(),
    getPlatformAuditLog(15),
    listTestimonials(),
    listAnnouncements(),
    getPlatformSettings(),
    getPlatformHealth(),
    getPricingConfig(),
    getPaymentConfig(),
    getSubscriptionRequests(),
  ]);

  return (
    <div className="app-shell min-h-screen">
      <Suspense fallback={null}>
        <NavProgress />
      </Suspense>
      <Suspense fallback={null}>
        <ChatWidget />
      </Suspense>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)]/85 px-4 backdrop-blur-sm lg:px-8">
        <div className="flex items-center gap-3">
          <img src="/logo-mark.png" alt="Ujian CBT" className="app-logo h-9 w-auto object-contain" />
          <div>
            <p className="text-sm font-bold leading-tight">Super Admin</p>
            <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-muted)]">Platform Console</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <div className="w-32"><LogoutButton /></div>
        </div>
      </header>

      <main className="surface-mesh mx-auto max-w-6xl px-4 py-8 lg:px-8">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Konsol Platform</p>
          <h1 className="mt-1 text-2xl font-bold">Ringkasan Platform</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Pantau pertumbuhan, penggunaan, dan kelola seluruh sekolah dari satu tempat.</p>
        </div>

        {error ? (
          <ErrorState message={error} />
        ) : (
          <SuperAdminConsole
            institutions={institutions}
            stats={stats}
            alerts={alerts}
            trend={trend}
            auditEntries={audit.entries}
            testimonials={testimonials.items}
            announcements={announcements.items}
            settings={settings}
            health={health}
            pricing={pricing}
            payment={payment}
            subReqs={subReqs}
          />
        )}
      </main>
    </div>
  );
}
