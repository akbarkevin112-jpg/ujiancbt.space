"use client";

import { useState, type ComponentProps } from "react";
import { useSearchParams } from "next/navigation";
import { StatCard, Card } from "@/components/ui/card";
import PlatformTable from "@/components/superadmin/PlatformTable";
import PlatformExportButton from "@/components/superadmin/PlatformExportButton";
import AttentionPanel from "@/components/superadmin/AttentionPanel";
import PlatformCharts from "@/components/superadmin/PlatformCharts";
import AuditLogPanel from "@/components/superadmin/AuditLogPanel";
import CapacityCalculator from "@/components/superadmin/CapacityCalculator";
import TestimonialManager from "@/components/superadmin/TestimonialManager";
import AnnouncementManager from "@/components/superadmin/AnnouncementManager";
import PlatformSettingsPanel from "@/components/superadmin/PlatformSettings";
import BusinessMetricsPanel from "@/components/superadmin/BusinessMetrics";
import PlatformHealthPanel from "@/components/superadmin/PlatformHealth";
import PlanConfigEditor from "@/components/superadmin/PlanConfigEditor";
import PaymentConfigEditor from "@/components/superadmin/PaymentConfigEditor";
import SubscriptionRequests from "@/components/superadmin/SubscriptionRequests";
import type {
  PlatformInstitution,
  PlatformStats,
  PlatformAlerts,
  TrendPoint,
  PlatformHealth,
  AuditLogEntry,
  PlanDistribution,
  SubscriptionRequestItem,
} from "@/app/actions/platform";
import type { PlatformSettings } from "@/app/actions/platform-settings";
import type { PricingConfig } from "@/lib/marketing";
import type { PaymentConfig } from "@/lib/payment-config";

const PLAN_SEGMENTS: { key: keyof PlanDistribution; label: string; color: string }[] = [
  { key: "gratis", label: "Gratis", color: "var(--color-neutral-fg)" },
  { key: "guru", label: "Guru", color: "var(--color-warning-fg)" },
  { key: "basic", label: "Basic", color: "var(--color-info-fg)" },
  { key: "pro", label: "Pro", color: "var(--color-success-fg)" },
  { key: "institusi", label: "Institusi", color: "var(--color-accent-fg)" },
];

function PlanDistributionCard({ dist }: { dist: PlanDistribution }) {
  const total = Math.max(1, dist.gratis + dist.guru + dist.basic + dist.pro + dist.institusi);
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

type TabKey = "ringkasan" | "sekolah" | "keuangan" | "konten" | "sistem";
const TAB_KEYS: TabKey[] = ["ringkasan", "sekolah", "keuangan", "konten", "sistem"];

interface SuperAdminConsoleProps {
  institutions: PlatformInstitution[];
  stats: PlatformStats;
  alerts: PlatformAlerts;
  trend: TrendPoint[];
  auditEntries: AuditLogEntry[];
  testimonials: ComponentProps<typeof TestimonialManager>["initial"];
  announcements: ComponentProps<typeof AnnouncementManager>["initial"];
  settings: PlatformSettings;
  health: PlatformHealth;
  pricing: PricingConfig;
  payment: PaymentConfig;
  subReqs: { items: SubscriptionRequestItem[]; pendingCount: number };
}

export default function SuperAdminConsole(props: SuperAdminConsoleProps) {
  const { institutions, stats, alerts, trend, auditEntries, testimonials, announcements, settings, health, pricing, payment, subReqs } = props;

  const searchParams = useSearchParams();
  const initialTab = (TAB_KEYS as string[]).includes(searchParams.get("tab") ?? "")
    ? (searchParams.get("tab") as TabKey)
    : "ringkasan";
  const [tab, setTab] = useState<TabKey>(initialTab);

  const attentionCount = alerts.trialsExpiring.length + alerts.nearQuota.length + alerts.pendingTeachers;

  const TABS: { key: TabKey; label: string; badge?: number }[] = [
    { key: "ringkasan", label: "Ringkasan", badge: attentionCount },
    { key: "sekolah", label: "Sekolah" },
    { key: "keuangan", label: "Keuangan", badge: subReqs.pendingCount },
    { key: "konten", label: "Konten" },
    { key: "sistem", label: "Sistem" },
  ];

  return (
    <div className="space-y-6">
      {/* Tab bar */}
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-[var(--color-border)]">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-[var(--color-accent)] text-[var(--color-accent-fg)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              {t.label}
              {t.badge != null && t.badge > 0 && (
                <span className="rounded-full bg-[var(--color-warning-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-warning-fg)]">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Ringkasan */}
      {tab === "ringkasan" && (
        <div className="space-y-6">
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

          <AttentionPanel alerts={alerts} />
          <PlatformCharts trend={trend} />
          <CapacityCalculator />
        </div>
      )}

      {/* Sekolah */}
      {tab === "sekolah" && (
        <div className="space-y-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Semua Sekolah</h2>
            <PlatformExportButton institutions={institutions} />
          </div>
          <PlatformTable institutions={institutions} />
        </div>
      )}

      {/* Keuangan */}
      {tab === "keuangan" && (
        <div className="space-y-6">
          <BusinessMetricsPanel metrics={stats.business} monthlyRevenue={stats.monthlyRevenue} />
          <SubscriptionRequests items={subReqs.items} pendingCount={subReqs.pendingCount} />
          <PlanConfigEditor initial={pricing} />
          <PaymentConfigEditor initial={payment} />
        </div>
      )}

      {/* Konten */}
      {tab === "konten" && (
        <div className="space-y-6">
          <AnnouncementManager initial={announcements} />
          <TestimonialManager initial={testimonials} />
        </div>
      )}

      {/* Sistem */}
      {tab === "sistem" && (
        <div className="space-y-6">
          <PlatformSettingsPanel initial={settings} />
          <PlatformHealthPanel health={health} />
          <AuditLogPanel entries={auditEntries} />
        </div>
      )}
    </div>
  );
}
