import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AuthShell from "@/components/auth/AuthShell";
import ResetForm from "./reset-form";

export const metadata: Metadata = {
  title: "Atur Kata Sandi Baru — Ujian CBT",
};

export default async function ResetPasswordPage() {
  // Hanya bisa diakses dengan sesi recovery aktif (dari /auth/reset).
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/forgot-password?error=expired");

  return (
    <AuthShell title="Atur kata sandi baru" subtitle={user.email}>
      <ResetForm />
    </AuthShell>
  );
}
