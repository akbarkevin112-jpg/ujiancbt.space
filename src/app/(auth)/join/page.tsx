/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";
import GoogleAuthButton from "@/components/auth/GoogleAuthButton";
import JoinForm from "./join-form";

export const metadata: Metadata = {
  title: "Gabung ke Sekolah — Ujian CBT",
};

async function resolveInvite(token?: string): Promise<{ schoolName: string | null; invalidReason: string | null }> {
  if (!token) {
    return { schoolName: null, invalidReason: "Link undangan tidak lengkap. Minta link baru ke admin sekolah Anda." };
  }
  const svc = createServiceClient();
  // select * agar aman bila kolom reusable belum dimigrasi.
  const { data: invite } = await svc
    .from("teacher_invites")
    .select("*")
    .eq("token", token)
    .maybeSingle();

  if (!invite) return { schoolName: null, invalidReason: "Undangan tidak ditemukan." };
  // Link permanen (reusable) boleh dipakai berkali-kali → jangan tolak walau used_at terisi.
  const reusable = invite.reusable === true;
  if (!reusable && invite.used_at) {
    return { schoolName: null, invalidReason: "Undangan ini sudah digunakan." };
  }
  // expires_at null = permanen (tanpa kedaluwarsa). Hanya cek bila ada tanggalnya.
  if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
    return { schoolName: null, invalidReason: "Undangan sudah kedaluwarsa. Minta link baru ke admin." };
  }
  const { data: inst } = await svc.from("institutions").select("nama").eq("id", invite.institution_id).single();
  return { schoolName: inst?.nama ?? "sekolah Anda", invalidReason: null };
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const { schoolName, invalidReason } = await resolveInvite(token);

  return (
    <main className="surface-mesh flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <FloatingThemeToggle />
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-lg">
          <div className="bg-gradient-brand px-8 py-7 text-center text-white">
            <img src="/logo.png" alt="" className="mx-auto mb-3 h-14 w-auto object-contain brightness-0 invert" />
            <h1 className="text-xl font-bold">Undangan Guru</h1>
            {schoolName && <p className="mt-1 text-sm text-white/85">Bergabung ke {schoolName}</p>}
          </div>
          <div className="p-7">
            {invalidReason ? (
              <div className="text-center">
                <p className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-fg)]">
                  {invalidReason}
                </p>
                <Link href="/" className="mt-5 inline-block text-sm font-semibold text-[var(--color-accent-fg)] hover:underline">
                  ← Ke beranda
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <GoogleAuthButton label="Gabung dengan Google" inviteToken={token!} />
                <div className="flex items-center gap-3 text-xs text-[var(--color-text-muted)]">
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                  atau isi data manual
                  <span className="h-px flex-1 bg-[var(--color-border)]" />
                </div>
                <JoinForm token={token!} />
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
