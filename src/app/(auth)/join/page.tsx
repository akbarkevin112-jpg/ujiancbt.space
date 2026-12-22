import type { Metadata } from "next";
import Link from "next/link";
import { createServiceClient } from "@/lib/supabase/server";
import AuthShell, { AuthDivider } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/error-state";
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
    <AuthShell title="Undangan guru" subtitle={schoolName ? `Bergabung ke ${schoolName}` : undefined}>
      {invalidReason ? (
        <>
          <Alert variant="error">{invalidReason}</Alert>
          <Link href="/" className="text-sm font-semibold text-[var(--color-primary-light)] hover:underline">
            Ke beranda
          </Link>
        </>
      ) : (
        <>
          <GoogleAuthButton label="Gabung dengan Google" inviteToken={token!} />
          <AuthDivider label="atau isi data manual" />
          <JoinForm token={token!} />
        </>
      )}
    </AuthShell>
  );
}
