/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile, getDashboardPath } from "@/lib/auth";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import PhoneForm from "./phone-form";

export const metadata: Metadata = { title: "Lengkapi Nomor HP — Ujian CBT" };

export default async function CompletePhonePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profile = await getCurrentProfile(user.id);
  if (!profile) redirect("/onboarding/complete-school");

  const { next } = await searchParams;
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : getDashboardPath(profile.role);
  if (profile.phone) redirect(target);

  return (
    <main className="surface-mesh flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <FloatingThemeToggle />
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          <div className="bg-gradient-brand px-8 py-7 text-center text-white">
            <img src="/logo.png" alt="" className="mx-auto mb-3 h-14 w-auto object-contain brightness-0 invert" />
            <h1 className="text-xl font-bold">Satu langkah lagi</h1>
            <p className="mt-1 text-sm text-white/85">Lengkapi nomor HP / WhatsApp Anda</p>
          </div>
          <div className="p-7">
            <p className="mb-5 text-sm text-[var(--color-text-muted)]">
              Nomor ini kami pakai untuk membantu Anda bila ada kendala dan mengirim info penting akun. Tidak ditampilkan ke publik.
            </p>
            <PhoneForm next={target} />
          </div>
        </div>
      </div>
    </main>
  );
}
