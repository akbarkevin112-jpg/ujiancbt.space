"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser, isSoloTeacher } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { updateProfileSchema, changePasswordSchema } from "@/schemas";

export interface AccountActionResult {
  error?: string;
  success?: string;
}

export interface MyAccount {
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  /** true bila peran ini punya field "Mata Pelajaran" (guru sekolah / guru mandiri). */
  showSubject: boolean;
}

/** Data akun milik pengguna yang sedang login, untuk pra-isi form pengaturan akun. */
export async function getMyAccount(): Promise<MyAccount | null> {
  const session = await getActiveUser();
  if (!session) return null;
  const { profile } = session;
  return {
    fullName: profile.full_name ?? "",
    email: session.user.email,
    phone: profile.phone ?? "",
    subject: profile.subject ?? "",
    showSubject: profile.role === "teacher" || isSoloTeacher(profile.role),
  };
}

/** Perbarui nama & kontak profil sendiri. Tidak mengubah role/institusi/status. */
export async function updateMyProfile(
  _prev: AccountActionResult,
  formData: FormData
): Promise<AccountActionResult> {
  const session = await getActiveUser();
  if (!session) return { error: "Sesi tidak valid. Silakan login ulang." };

  const parsed = updateProfileSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    subject: formData.get("subject"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  const canEditSubject = session.profile.role === "teacher" || isSoloTeacher(session.profile.role);
  const patch: Record<string, unknown> = {
    full_name: parsed.data.full_name,
    phone: parsed.data.phone || null,
  };
  if (canEditSubject) patch.subject = parsed.data.subject || null;

  const svc = createServiceClient();
  const { error } = await svc.from("profiles").update(patch).eq("id", session.user.id);
  if (error) return { error: "Gagal menyimpan profil." };

  await recordAuditEvent({ eventType: "profile_updated", actorUserId: session.user.id });
  revalidatePath("/admin/akun");
  revalidatePath("/teacher/akun");
  return { success: "Profil berhasil diperbarui." };
}

/**
 * Ganti password akun sendiri. Password saat ini WAJIB diverifikasi ulang (re-auth)
 * sebelum diganti -- sesi aktif saja tidak cukup, mencegah penyalahgunaan lewat sesi
 * yang bocor/tertinggal di perangkat bersama.
 */
export async function changeMyPassword(
  _prev: AccountActionResult,
  formData: FormData
): Promise<AccountActionResult> {
  const session = await getActiveUser();
  if (!session) return { error: "Sesi tidak valid. Silakan login ulang." };

  const limit = await consumeRateLimit({
    scope: "change_password",
    identifier: session.user.id,
    maxAttempts: 5,
    windowSeconds: 3600,
    blockSeconds: 1800,
  });
  if (!limit.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${limit.retryAfterSeconds ?? 1800} detik.` };

  const parsed = changePasswordSchema.safeParse({
    current_password: formData.get("current_password"),
    new_password: formData.get("new_password"),
    confirm_password: formData.get("confirm_password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  const supabase = await createClient();
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: session.user.email,
    password: parsed.data.current_password,
  });
  if (verifyErr) return { error: "Password saat ini salah." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.new_password });
  if (error) return { error: "Gagal memperbarui password." };

  await recordAuditEvent({ eventType: "password_changed", actorUserId: session.user.id });

  // Putuskan sesi lain (perangkat/browser lain) -- sesi yang sedang dipakai (access
  // token saat ini) tetap aktif. admin.signOut butuh access token, bukan user id.
  try {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (accessToken) {
      const svc = createServiceClient();
      await svc.auth.admin.signOut(accessToken, "others");
    }
  } catch {
    /* opsional -- jangan gagalkan alur utama bila tak berhasil */
  }

  return { success: "Password berhasil diperbarui." };
}
