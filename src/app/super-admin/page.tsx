/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getPlatformOverview, getPlatformAuditLog, getPlatformHealth, getSubscriptionRequests, type PlanDistribution } from "@/app/actions/platform";
import SubscriptionRequests from "@/components/superadmin/SubscriptionRequests";
import { StatCard, Card } from "@/components/ui/card";
import LogoutButton from "@/components/ui/logout-button";
import ThemeToggle from "@/components/ui/theme-toggle";
import ErrorState from "@/components/ui/error-state";
import PlatformTable from "@/components/superadmin/PlatformTable";
import PlatformExportButton from "@/components/superadmin/PlatformExportButton";
import AttentionPanel from "@/components/superadmin/AttentionPanel";
import PlatformCharts from "@/components/superadmin/PlatformCharts";
import AuditLogPanel from "@/components/superadmin/AuditLogPanel";
import CapacityCalculator from "@/components/superadmin/CapacityCalculator";
import TestimonialManager from "@/components/superadmin/TestimonialManager";
import { listTestimonials } from "@/app/actions/testimonials";
import NavProgress from "@/components/layout/NavProgress";
import ChatWidget from "@/components/chat/ChatWidget";
import AnnouncementManager from "@/components/superadmin/AnnouncementManager";
import { listAnnouncements } from "@/app/actions/announcements";
import PlatformSettingsPanel from "@/components/superadmin/PlatformSettings";
import { getPlatformSettings } from "@/app/actions/platform-settings";
import BusinessMetricsPanel from "@/components/superadmin/BusinessMetrics";
import PlatformHealthPanel from "@/components/superadmin/PlatformHealth";
import PlanConfigEditor from "@/components/superadmin/PlanConfigEditor";
import { getPricingConfig } from "@/app/actions/pricing";
import PaymentConfigEditor from "@/components/superadmin/PaymentConfigEditor";
import { getPaymentConfig } from "@/app/actions/payment-config";

export const metadata: Metadata = { title: "Super Admin — Ujian CBT" };

const PLAN_SEGMENTS: { key: keyof PlanDistribution; label: string; color: string }[] = [
  { key: "gratis", label: "Gratis", color: "var(--color-neutral-fg)" },
  { key: "basic", label: "Basic", color: "var(--color-info-fg)" },
  { key: "pro", label: "Pro", color: "var(--color-success-fg)" },
  { key: "institusi", label: "Institusi", color: "var(--color-accent-fg)" },
];

function PlanDistributionCard({ dist }: { dist: PlanDistribution }) {
  const total = Math.max(1, dist.gratis + dist.basic + dist.pro + dist.institusi);
  return (
    <Card padding="sm">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Distribusi Paket</p>
      <div className="mb-2 flex h-2.5 overflow-hidden rounded-full bg-[var(--color-surface)]">
        {PLAN_SEGMENTS.map((s) => (
          <div key={s.key} style={{ width: `${(dist[s.key] / total) * 100}%`, backgroundColor: s.color }} title={`${s.label}: ${dist[s.key]}`} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {PLAN_SEGMENTS.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5 text-xs">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="text-[var(--color-text-muted)]">{s.label}</span>
            <span className="font-semibold">{dist[s.key]}</span>
          </span>
        ))}
      </div>
    </Card>
  );
}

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
    <div className="min-h-screen">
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
          <div className="space-y-6">
            {/* KPI utama */}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard
                label="Total Sekolah"
                value={stats.totalInstitutions}
                sub={stats.newSchools7d > 0 ? `+${stats.newSchools7d} minggu ini` : `+${stats.newSchools30d} dalam 30 hari`}
              />
              <StatCard label="Trial" value={stats.trialing} trend="neutral" />
              <StatCard label="Aktif" value={stats.active} trend="up" />
              <StatCard label="Suspended" value={stats.suspended} trend={stats.suspended > 0 ? "down" : "neutral"} />
              <StatCard
                label="Total Guru"
                value={stats.totalTeachers}
                sub={stats.pendingTeachers > 0 ? `${stats.pendingTeachers} menunggu approval` : undefined}
              />
            </div>

            {/* KPI penggunaan */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Peserta Aktif Sekarang"
                value={stats.activeNow.toLocaleString("id-ID")}
                trend={stats.activeNow > 0 ? "up" : "neutral"}
                sub="login / sedang mengerjakan"
              />
              <StatCard label="Sesi Minggu Ini" value={stats.sessionsThisWeek.toLocaleString("id-ID")} sub="7 hari terakhir" />
              <StatCard label="Total Sesi Ujian" value={stats.totalStudentSessions.toLocaleString("id-ID")} sub="sepanjang waktu" />
              <PlanDistributionCard dist={stats.planDistribution} />
            </div>

            {/* Metrik bisnis */}
            <BusinessMetricsPanel metrics={stats.business} monthlyRevenue={stats.monthlyRevenue} />

            {/* Perlu perhatian */}
            <AttentionPanel alerts={alerts} />

            {/* Permintaan langganan (pembayaran manual) */}
            <SubscriptionRequests items={subReqs.items} pendingCount={subReqs.pendingCount} />

            {/* Tren */}
            <PlatformCharts trend={trend} />

            {/* Kalkulator kapasitas — kapan harus naik dari free tier */}
            <CapacityCalculator />

            {/* Kesehatan platform */}
            <PlatformHealthPanel health={health} />

            {/* Pengaturan platform */}
            <PlatformSettingsPanel initial={settings} />

            {/* Pengumuman platform */}
            <AnnouncementManager initial={announcements.items} />

            {/* Testimoni landing page */}
            <TestimonialManager initial={testimonials.items} />

            {/* Harga & paket landing page */}
            <PlanConfigEditor initial={pricing} />

            {/* Pembayaran manual + WhatsApp */}
            <PaymentConfigEditor initial={payment} />

            {/* Tabel sekolah */}
            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Semua Sekolah</h2>
                <PlatformExportButton institutions={institutions} />
              </div>
              <PlatformTable institutions={institutions} />
            </div>

            {/* Audit log */}
            <AuditLogPanel entries={audit.entries} />
          </div>
        )}
      </main>
    </div>
  );
}
