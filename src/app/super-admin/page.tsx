/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getPlatformOverview } from "@/app/actions/platform";
import { StatCard } from "@/components/ui/card";
import LogoutButton from "@/components/ui/logout-button";
import ThemeToggle from "@/components/ui/theme-toggle";
import ErrorState from "@/components/ui/error-state";
import PlatformTable from "@/components/superadmin/PlatformTable";

export const metadata: Metadata = { title: "Super Admin — Ujian CBT" };

export default async function SuperAdminPage() {
  const session = await getActiveUser();
  if (!session) redirect("/login");
  if (!isSuperAdmin(session)) redirect("/unauthorized");

  const { institutions, stats, error } = await getPlatformOverview();

  return (
    <div className="min-h-screen">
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
          <h1 className="mt-1 text-2xl font-bold">Semua Sekolah</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Kelola langganan, status, dan trial seluruh sekolah yang terdaftar.</p>
        </div>

        {error ? (
          <ErrorState message={error} />
        ) : (
          <>
            <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard label="Total Sekolah" value={stats.totalInstitutions} />
              <StatCard label="Trial" value={stats.trialing} trend="neutral" />
              <StatCard label="Aktif" value={stats.active} trend="up" />
              <StatCard label="Suspended" value={stats.suspended} trend={stats.suspended > 0 ? "down" : "neutral"} />
              <StatCard label="Total Guru" value={stats.totalTeachers} />
            </div>
            <PlatformTable institutions={institutions} />
          </>
        )}
      </main>
    </div>
  );
}
