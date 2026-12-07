"use server";

import { headers } from "next/headers";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { getActiveUser } from "@/lib/auth";
import { detectImageType } from "@/lib/image-type";
import { isUuid, type LoginDevice } from "@/lib/login-devices";
import {
  AVATAR_ALLOWED_TYPES,
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  avatarFileName,
  ownAvatarPath,
} from "@/lib/profile-avatar";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { checkRateLimit, clearRateLimit, consumeRateLimit } from "@/lib/security/rate-limit";
import { isMissingFunctionError, listMyDevices, registerLoginSession } from "@/lib/services/login-devices";
import { createClient, createServiceClient } from "@/lib/supabase/server";

const DASHBOARD_ROLES = ["admin", "teacher", "teacher_solo", "super_admin"];

function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column|column .* does not exist/i.test(error.message ?? "")
  );
}

async function requireDashboardUser() {
  const session = await getActiveUser();
  if (!session || !DASHBOARD_ROLES.includes(session.profile.role)) return null;
  return session;
}

// ============================================================
// FOTO PROFIL
// ============================================================

export interface AvatarResult {
  avatarUrl?: string | null;
  error?: string;
}

/** Hapus file foto lama milik pengguna (bila memang foto profilnya sendiri). */
async function removeOldAvatar(url: string | null | undefined, userId: string) {
  const path = ownAvatarPath(url, userId, process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!path) return;
  const { error } = await createServiceClient().storage.from(AVATAR_BUCKET).remove([path]);
  if (error) console.error("Hapus foto profil lama gagal:", error.message);
}

/**
 * Simpan foto profil. Foto sudah diperkecil & dipotong persegi di browser;
 * server tetap memeriksa ukuran dan isi file (magic bytes, tanpa SVG).
 */
export async function updateProfilePhoto(formData: FormData): Promise<AvatarResult> {
  const session = await requireDashboardUser();
  if (!session) return { error: "Akses ditolak." };

  const file = formData.get("foto");
  if (!(file instanceof Blob) || file.size === 0) return { error: "Pilih foto terlebih dahulu." };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Ukuran foto terlalu besar. Coba foto lain." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected || !(AVATAR_ALLOWED_TYPES as readonly string[]).includes(detected)) {
    return { error: "File harus berupa foto JPG, PNG, atau WEBP." };
  }

  const svc = createServiceClient();
  const path = avatarFileName(session.user.id, detected);
  const { error: upErr } = await svc.storage.from(AVATAR_BUCKET).upload(path, bytes, {
    contentType: detected,
    // Nama file unik per unggahan → aman di-cache lama (hemat egress).
    cacheControl: "31536000",
    upsert: false,
  });
  if (upErr) {
    console.error("Upload foto profil gagal:", upErr.message);
    return { error: "Gagal mengunggah foto. Coba lagi." };
  }
  const avatarUrl = svc.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

  const { error: dbErr } = await svc.from("profiles").update({ avatar_url: avatarUrl }).eq("id", session.user.id);
  if (dbErr) {
    await svc.storage.from(AVATAR_BUCKET).remove([path]);
    if (isMissingColumn(dbErr)) {
      console.error("Kolom profiles.avatar_url belum ada — jalankan migration_foto_profil.sql");
      return { error: "Fitur foto profil belum aktif. Hubungi admin Ujian CBT." };
    }
    console.error("Simpan foto profil gagal:", dbErr.message);
    return { error: "Gagal menyimpan foto. Coba lagi." };
  }

  await removeOldAvatar(session.profile.avatar_url, session.user.id);
  return { avatarUrl };
}

/** Hapus foto profil (kembali ke inisial nama). */
export async function removeProfilePhoto(): Promise<AvatarResult> {
  const session = await requireDashboardUser();
  if (!session) return { error: "Akses ditolak." };

  const svc = createServiceClient();
  const { error } = await svc.from("profiles").update({ avatar_url: null }).eq("id", session.user.id);
  if (error) {
    if (isMissingColumn(error)) return { avatarUrl: null };
    console.error("Hapus foto profil gagal:", error.message);
    return { error: "Gagal menghapus foto. Coba lagi." };
  }
  await removeOldAvatar(session.profile.avatar_url, session.user.id);
  return { avatarUrl: null };
}

// ============================================================
// KATA SANDI
// ============================================================

export interface ChangePasswordState {
  error?: string;
  success?: string;
}

function passwordProviders(appMetadata: Record<string, unknown> | undefined): string[] {
  const list = appMetadata?.providers;
  if (Array.isArray(list)) return list.filter((p): p is string => typeof p === "string");
  return typeof appMetadata?.provider === "string" ? [appMetadata.provider] : [];
}

function updatePasswordErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === "same_password") return "Kata sandi baru tidak boleh sama dengan yang lama.";
  if (error.code === "weak_password") return "Kata sandi terlalu lemah. Pakai kombinasi huruf dan angka yang lebih panjang.";
  if (error.code === "reauthentication_needed") {
    return "Demi keamanan, keluar lalu masuk lagi, kemudian ulangi ganti kata sandi.";
  }
  return "Gagal mengganti kata sandi. Coba lagi.";
}

/**
 * Ganti kata sandi dari halaman Akun.
 * - Akun email: wajib kata sandi saat ini. Diverifikasi dengan login di klien
 *   sementara (tanpa cookie), lalu kata sandi diganti dari sesi segar itu.
 *   Supabase otomatis mengeluarkan SEMUA sesi lain saat kata sandi diganti —
 *   termasuk sesi browser ini — jadi sesi segar itu dipindahkan ke cookie agar
 *   pengguna tetap masuk di perangkat ini. Perangkat lain keluar.
 * - Akun yang hanya masuk lewat Google: boleh MEMBUAT kata sandi (sesudahnya
 *   bisa masuk dengan email + kata sandi juga). Perangkat lain juga keluar.
 * Kata sandi tidak pernah dicatat atau dikembalikan ke klien.
 */
export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const session = await requireDashboardUser();
  if (!session) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const current = String(formData.get("current_password") ?? "");
  const password = String(formData.get("new_password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) return { error: "Kata sandi baru minimal 8 karakter." };
  if (password.length > 72) return { error: "Kata sandi baru maksimal 72 karakter." };
  if (password !== confirm) return { error: "Konfirmasi kata sandi tidak sama." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== session.user.id || !user.email) {
    return { error: "Sesi berakhir. Silakan masuk lagi." };
  }

  const hasPassword = passwordProviders(user.app_metadata).includes("email");

  if (hasPassword) {
    if (!current) return { error: "Masukkan kata sandi saat ini." };
    if (current === password) return { error: "Kata sandi baru tidak boleh sama dengan yang lama." };

    const limit = await checkRateLimit("change_password", user.id);
    if (!limit.allowed) {
      return { error: `Terlalu banyak percobaan. Coba lagi sekitar ${Math.ceil((limit.retryAfterSeconds ?? 900) / 60)} menit lagi.` };
    }

    const temp = createSupabaseJsClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    );
    const { data: signData, error: signErr } = await temp.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (signErr || !signData.session) {
      await consumeRateLimit({
        scope: "change_password",
        identifier: user.id,
        maxAttempts: 5,
        windowSeconds: 900,
        blockSeconds: 900,
      });
      return { error: "Kata sandi saat ini salah." };
    }
    await clearRateLimit("change_password", user.id);

    const { error: updErr } = await temp.auth.updateUser({ password });
    if (updErr) {
      await temp.auth.signOut({ scope: "local" }).catch(() => undefined);
      return { error: updatePasswordErrorMessage(updErr) };
    }

    // Sesi browser lama ikut dikeluarkan Supabase → pakai sesi segar ini.
    const fresh = signData.session;
    const { error: setErr } = await supabase.auth.setSession({
      access_token: fresh.access_token,
      refresh_token: fresh.refresh_token,
    });
    if (setErr) {
      console.error("Pindah ke sesi baru setelah ganti kata sandi gagal:", setErr.message);
      await temp.auth.signOut({ scope: "local" }).catch(() => undefined);
      await recordAuditEvent({ eventType: "password_changed", actorUserId: user.id });
      return { success: "Kata sandi berhasil diganti. Silakan masuk lagi dengan kata sandi baru." };
    }
    await registerLoginSession(supabase, await headers());
  } else {
    const { error: updErr } = await supabase.auth.updateUser({ password });
    if (updErr) return { error: updatePasswordErrorMessage(updErr) };
  }

  await recordAuditEvent({ eventType: "password_changed", actorUserId: user.id });
  return {
    success: hasPassword
      ? "Kata sandi berhasil diganti. Perangkat lain yang memakai akun ini otomatis keluar."
      : "Kata sandi berhasil dibuat. Sekarang Anda juga bisa masuk dengan email dan kata sandi ini.",
  };
}

// ============================================================
// PERANGKAT YANG SEDANG MASUK
// ============================================================

export interface DevicesResult {
  devices?: LoginDevice[];
  error?: string;
  success?: string;
}

/** Keluarkan satu perangkat lain (perangkat yang sedang dipakai tidak bisa). */
export async function revokeDevice(sessionId: string): Promise<DevicesResult> {
  const session = await requireDashboardUser();
  if (!session) return { error: "Sesi berakhir. Silakan masuk lagi." };
  if (!isUuid(sessionId)) return { error: "Perangkat tidak ditemukan." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("revoke_my_session", { p_session_id: sessionId });
  if (error) {
    if (isMissingFunctionError(error)) return { error: "Fitur daftar perangkat belum aktif." };
    console.error("revoke_my_session gagal:", error.message);
    return { error: "Gagal mengeluarkan perangkat. Coba lagi." };
  }

  const { devices } = await listMyDevices(supabase);
  if (data !== true) return { devices, error: "Perangkat itu sudah keluar." };
  await recordAuditEvent({ eventType: "device_signed_out", actorUserId: session.user.id });
  return { devices, success: "Perangkat berhasil dikeluarkan." };
}

/** Keluarkan semua perangkat lain; perangkat ini tetap masuk. */
export async function revokeOtherDevices(): Promise<DevicesResult> {
  const session = await requireDashboardUser();
  if (!session) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("revoke_my_other_sessions");
  if (error) {
    if (isMissingFunctionError(error)) return { error: "Fitur daftar perangkat belum aktif." };
    console.error("revoke_my_other_sessions gagal:", error.message);
    return { error: "Gagal mengeluarkan perangkat. Coba lagi." };
  }

  const removed = Number(data) || 0;
  const { devices } = await listMyDevices(supabase);
  if (removed > 0) {
    await recordAuditEvent({
      eventType: "device_signed_out",
      actorUserId: session.user.id,
      metadata: { all_others: true, count: removed },
    });
  }
  return {
    devices,
    success: removed > 0 ? `${removed} perangkat lain berhasil dikeluarkan.` : "Tidak ada perangkat lain yang masuk.",
  };
}
