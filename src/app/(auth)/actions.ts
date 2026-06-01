"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { adminLoginSchema, teacherRegistrationSchema } from "@/schemas";

export interface AuthActionResult {
  error?: string;
  redirectUrl?: string;
  success?: string;
}

function getEmailDomain(email: string) {
  return email.split("@")[1] ?? "unknown";
}

function getProfileStatusMessage(status: string) {
  if (status === "pending") {
    return "Akun guru Anda masih menunggu persetujuan admin.";
  }

  if (status === "rejected") {
    return "Pengajuan akun guru Anda belum disetujui admin.";
  }

  if (status === "suspended") {
    return "Akun guru Anda sedang dinonaktifkan. Hubungi admin.";
  }

  return "Akun belum aktif. Hubungi admin.";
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
    return { error: "Email atau password salah" };
  }

  // Ambil role dari profile untuk menentukan redirect
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Gagal mengambil data user" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return { redirectUrl: "/unauthorized" };
  }

  if (profile.status !== "active") {
    await supabase.auth.signOut();
    return { error: getProfileStatusMessage(profile.status) };
  }

  // Redirect berdasarkan role
  if (profile.role === "admin") {
    return { redirectUrl: "/admin" };
  } else if (profile.role === "teacher") {
    return { redirectUrl: "/teacher" };
  } else {
    return { redirectUrl: "/unauthorized" };
  }
}

/**
 * Server Action: Logout admin/guru.
 */
export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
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

  const { error: profileError } = await serviceClient.from("profiles").insert({
    id: userId,
    role: "teacher",
    status: "pending",
    full_name: parsed.data.full_name,
    phone: parsed.data.phone,
    institution: parsed.data.institution,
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
