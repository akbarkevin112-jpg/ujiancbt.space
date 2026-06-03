/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getDashboardPath } from "@/lib/auth";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import CompleteSchoolForm from "./complete-form";

export const metadata: Metadata = { title: "Lengkapi Sekolah — Portal Ujian CBT" };

export default async function CompleteSchoolPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Sudah punya profil? Arahkan ke dashboard.
  const profile = await getCurrentProfile(user.id);
  if (profile) redirect(getDashboardPath(profile.role));

  const defaultName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    "";

  return (
    <main className="surface-mesh flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <FloatingThemeToggle />
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          <div className="bg-gradient-brand px-8 py-7 text-center text-white">
            <img src="/logo.png" alt="" className="mx-auto mb-3 h-14 w-auto object-contain brightness-0 invert" />
            <h1 className="text-xl font-bold">Satu langkah lagi</h1>
            <p className="mt-1 text-sm text-white/85">Lengkapi data sekolah Anda</p>
          </div>
          <div className="p-7">
            <p className="mb-5 text-sm text-[var(--color-text-muted)]">
              Akun Google Anda ({user.email}) belum terhubung ke sekolah mana pun. Buat sekolah Anda untuk mulai — gratis, dengan trial Pro 3 hari.
            </p>
            <CompleteSchoolForm defaultName={defaultName} />
          </div>
        </div>
      </div>
    </main>
  );
}
