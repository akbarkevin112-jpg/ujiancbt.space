import type { Metadata } from "next";
import { redirect } from "next/navigation";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import LogoutButton from "@/components/ui/logout-button";
import {
  getActiveUser,
  getPostLoginPath,
  getProfileStatusDisplay,
  isProfileActive,
} from "@/lib/auth";

export const metadata: Metadata = {
  title: "Menunggu Approval - Portal Ujian CBT",
  description: "Status pengajuan akun guru Portal Ujian CBT.",
};

export default async function PendingApprovalPage() {
  const session = await getActiveUser();

  if (!session) redirect("/login");
  if (isProfileActive(session.profile)) {
    redirect(getPostLoginPath(session.profile));
  }

  const status = getProfileStatusDisplay(session.profile.status);

  return (
    <main className="min-h-screen px-4 py-8 sm:py-10">
      <FloatingThemeToggle />
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-3xl items-center">
        <section className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl shadow-black/10 sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-lg font-bold text-[var(--color-warning-fg)]">
              !
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold uppercase text-[var(--color-primary-light)]">
                {status.label}
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
                {status.title}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
                {status.description}
              </p>

              <div className="mt-6 grid gap-3 border-t border-[var(--color-border)] pt-5 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                    Nama
                  </p>
                  <p className="mt-1 font-semibold text-[var(--color-text)]">
                    {session.profile.full_name}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                    Email
                  </p>
                  <p className="mt-1 break-all font-semibold text-[var(--color-text)]">
                    {session.user.email}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                    Instansi
                  </p>
                  <p className="mt-1 font-semibold text-[var(--color-text)]">
                    {session.profile.institution ?? "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                    Mapel / Bidang
                  </p>
                  <p className="mt-1 font-semibold text-[var(--color-text)]">
                    {session.profile.subject ?? "-"}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <LogoutButton />
                <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                  Setelah admin mengaktifkan akun, silakan login ulang untuk
                  masuk ke dashboard guru.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
