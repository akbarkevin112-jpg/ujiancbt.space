/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import ResetForm from "./reset-form";

export const metadata: Metadata = {
  title: "Atur Password Baru — Ujian CBT",
};

export default async function ResetPasswordPage() {
  // Hanya bisa diakses dengan sesi recovery aktif (dari /auth/reset).
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?error=expired");

  return (
    <main className="surface-mesh flex flex-1 flex-col items-center justify-center px-4 py-12">
      <FloatingThemeToggle />
      <div className="w-full max-w-sm">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          <div className="bg-gradient-brand px-8 py-7 text-center text-white">
            <img src="/logo-mark.png" alt="Ujian CBT" className="mx-auto mb-3 h-14 w-auto object-contain brightness-0 invert" />
            <h1 className="text-xl font-bold tracking-tight">Atur Password Baru</h1>
            <p className="mt-1 text-sm text-white/85">{user.email}</p>
          </div>
          <div className="p-8">
            <ResetForm />
          </div>
        </div>
      </div>
    </main>
  );
}
