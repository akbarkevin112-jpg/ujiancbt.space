"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { getPostLoginPath } from "@/lib/auth";
import { registerLoginSession } from "@/lib/services/login-devices";
import { adminLoginSchema, teacherRegistrationSchema } from "@/schemas";

export interface AuthActionResult {
  error?: string;
  redirectUrl?: string;
  success?: string;
}

function getEmailDomain(email: string) {
  return email.split("@")[1] ?? "unknown";
}

/**
 * Server Action: Login admin/guru via Supabase Auth.
 * Mengembalikan error message jika gagal, atau redirect jika berhasil.
 */
export async function loginAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  // Validasi input dengan Zod
  const parsed = adminLoginSchema.safeParse(raw);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)) {
      return { error: "Email belum dikonfirmasi. Buka email Anda dan klik link konfirmasi terlebih dahulu." };
    }
    return { error: "Email atau password salah" };
  }

  // Ambil role dari profile untuk menentukan redirect
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Gagal mengambil data user" };
  }

  // Catat perangkat ini; admin sekolah: perangkat lama di atas batas 5 keluar.
  await registerLoginSession(supabase, await headers());

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return { redirectUrl: "/unauthorized" };
  }

  return { redirectUrl: getPostLoginPath(profile) };
}

/**
 * Server Action: Logout admin/guru.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

async function getOrigin(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

/**
 * Server Action: Minta tautan reset password (lupa password).
 * Selalu membalas sukses agar tidak membocorkan apakah email terdaftar.
 */
export async function requestPasswordReset(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Format email tidak valid." };
  }

  const requestHeaders = await headers();
  const ip = getClientIpFromHeaders(requestHeaders);
  const ipLimit = await consumeRateLimit({ scope: "pwreset_ip", identifier: ip, maxAttempts: 6, windowSeconds: 3600, blockSeconds: 3600 });
  if (!ipLimit.allowed) {
    return { error: `Terlalu banyak permintaan reset. Coba lagi sekitar ${ipLimit.retryAfterSeconds ?? 3600} detik lagi.` };
  }
  const emailLimit = await consumeRateLimit({ scope: "pwreset_email", identifier: email, maxAttempts: 4, windowSeconds: 3600, blockSeconds: 3600 });
  if (!emailLimit.allowed) {
    return { success: "Jika email terdaftar, tautan reset sudah dikirim. Cek inbox & folder spam." };
  }

  const origin = await getOrigin();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/reset` });

  await recordAuditEvent({ eventType: "password_reset_requested", metadata: { email_domain: getEmailDomain(email) } });
  return { success: "Jika email terdaftar, tautan reset password sudah dikirim. Cek inbox & folder spam, lalu buka tautannya." };
}

/**
 * Server Action: Simpan password baru (dipanggil dari halaman reset setelah
 * sesi recovery aktif via /auth/reset).
 */
export async function updatePassword(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) return { error: "Password minimal 8 karakter." };
  if (password.length > 72) return { error: "Password maksimal 72 karakter." };
  if (password !== confirm) return { error: "Konfirmasi password tidak sama." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Sesi reset tidak valid atau sudah kedaluwarsa. Minta tautan reset baru." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: "Gagal memperbarui password. Minta tautan reset baru lalu coba lagi." };
  }

  await recordAuditEvent({ eventType: "password_reset_completed", actorUserId: user.id });
  await supabase.auth.signOut();
  return { redirectUrl: "/login?reset=success" };
}

/**
 * Server Action: Registrasi guru public.
 * Role dan status dipaksa di server: teacher + pending.
 */
export async function registerTeacherAction(
  _prevState: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const raw = {
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    institution: formData.get("institution"),
    subject: formData.get("subject"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  };

  const parsed = teacherRegistrationSchema.safeParse(raw);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  const emailDomain = getEmailDomain(parsed.data.email);

  const ipLimit = await consumeRateLimit({
    scope: "teacher_register_ip",
    identifier: clientIp,
    maxAttempts: 10,
    windowSeconds: 60 * 60,
    blockSeconds: 60 * 60,
  });

  if (!ipLimit.allowed) {
    return {
      error: `Terlalu banyak percobaan registrasi. Coba lagi sekitar ${ipLimit.retryAfterSeconds ?? 60} detik lagi.`,
    };
  }

  const emailLimit = await consumeRateLimit({
    scope: "teacher_register_email",
    identifier: parsed.data.email,
    maxAttempts: 3,
    windowSeconds: 24 * 60 * 60,
    blockSeconds: 24 * 60 * 60,
  });

  if (!emailLimit.allowed) {
    return {
      error: `Email ini terlalu sering mengajukan registrasi. Coba lagi sekitar ${emailLimit.retryAfterSeconds ?? 60} detik lagi.`,
    };
  }

  const serviceClient = createServiceClient();

  const { data: createdUser, error: createUserError } =
    await serviceClient.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.full_name,
      },
    });

  if (createUserError || !createdUser.user) {
    await recordAuditEvent({
      eventType: "teacher_registration_failed",
      metadata: {
        reason: "auth_create_failed",
        email_domain: emailDomain,
        institution: parsed.data.institution,
      },
    });

    return {
      error: "Registrasi belum bisa diproses. Pastikan email belum pernah terdaftar.",
    };
  }

  const userId = createdUser.user.id;

  // F1 (multi-tenant): semua registrasi baru default ke institusi SRMA 14.
  // F2 (self-serve signup) akan menggantikan ini dengan pemilihan/pembuatan
  // institusi sendiri saat daftar.
  const { data: defaultInstitution } = await serviceClient
    .from("institutions")
    .select("id")
    .eq("slug", "srma14")
    .single();

  const { error: profileError } = await serviceClient.from("profiles").insert({
    id: userId,
    role: "teacher",
    status: "pending",
    full_name: parsed.data.full_name,
    phone: parsed.data.phone,
    institution: parsed.data.institution,
    institution_id: defaultInstitution?.id ?? null,
    subject: parsed.data.subject,
  });

  if (profileError) {
    await serviceClient.auth.admin.deleteUser(userId);
    await recordAuditEvent({
      eventType: "teacher_registration_failed",
      actorUserId: userId,
      metadata: {
        reason: "profile_insert_failed",
        email_domain: emailDomain,
        institution: parsed.data.institution,
      },
    });

    return {
      error: "Registrasi belum bisa disimpan. Pastikan migration registrasi guru sudah dijalankan.",
    };
  }

  await recordAuditEvent({
    eventType: "teacher_registration_submitted",
    actorUserId: userId,
    metadata: {
      email_domain: emailDomain,
      institution: parsed.data.institution,
      subject: parsed.data.subject,
      status: "pending",
    },
  });

  return {
    success: "Pengajuan akun guru berhasil dikirim. Tunggu approval admin sebelum login.",
  };
}
