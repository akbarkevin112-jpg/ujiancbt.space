"use server";

import { headers } from "next/headers";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { schoolRegistrationSchema, soloTeacherRegistrationSchema, teacherJoinSchema, completeSchoolSchema, completePhoneSchema } from "@/schemas";
import { createSoloTeacherTenant } from "@/lib/services/solo-tenant";
import { PLAN_LIMITS } from "@/lib/plan";
import { getAuthUser, getCurrentProfile, getDashboardPath } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { teacherQuotaError } from "@/lib/entitlements";
import { notifyAdminsTeacherWaiting } from "@/lib/services/teacher-quota";
import { getPlatformSettings } from "@/app/actions/platform-settings";
import type { AuthActionResult } from "./actions";

const WELCOME_TITLE = "Selamat datang di Ujian CBT 🎉";

const FREE_STUDENT_CAP = PLAN_LIMITS.gratis.maxConcurrentStudents;

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 6);
}

async function getOrigin(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

/** Daftar sekolah mandiri: admin baru membuat institusi (langsung paket Gratis, tanpa trial). */
export async function registerSchoolAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = schoolRegistrationSchema.safeParse({
    school_name: formData.get("school_name"),
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { school_name, full_name, phone, email, password } = parsed.data;

  const ip = getClientIpFromHeaders(await headers());
  const lim = await consumeRateLimit({ scope: "school_register_ip", identifier: ip, maxAttempts: 8, windowSeconds: 3600, blockSeconds: 3600 });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 3600} detik.` };

  const settings = await getPlatformSettings();
  if (!settings.selfRegistrationEnabled) {
    return { error: "Pendaftaran sekolah baru sedang ditutup sementara. Hubungi admin platform." };
  }

  const origin = await getOrigin();
  const supabase = await createClient();
  const { data: signUp, error: signErr } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/login`, data: { full_name } },
  });
  if (signErr || !signUp.user) {
    return { error: "Pendaftaran gagal. Pastikan email valid dan belum terdaftar." };
  }
  // Supabase mengembalikan user dgn identities kosong bila email sudah terdaftar
  if (signUp.user.identities && signUp.user.identities.length === 0) {
    return { error: "Email sudah terdaftar. Silakan login atau gunakan email lain." };
  }

  const svc = createServiceClient();
  const slug = `${slugify(school_name)}-${randomSuffix()}`;
  // Sejak 30 Nov 2026 tanpa trial: status "trial" + trial_ends_at null = akun Gratis
  // (sama persis dengan trial yang sudah habis; dipakai metrik konversi super admin).

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({ nama: school_name, slug, status: "trial", plan: "gratis", trial_ends_at: null, max_concurrent_students: FREE_STUDENT_CAP, founding: false })
    .select("id")
    .single();
  if (instErr || !inst) {
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: "Gagal membuat data sekolah. Coba lagi." };
  }

  const { error: profErr } = await svc.from("profiles").insert({
    id: signUp.user.id,
    role: "admin",
    status: "active",
    full_name,
    phone,
    institution_id: inst.id,
  });
  if (profErr) {
    await svc.from("institutions").delete().eq("id", inst.id);
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: "Gagal menyiapkan akun admin. Coba lagi." };
  }

  await recordAuditEvent({
    eventType: "school_registered",
    actorUserId: signUp.user.id,
    metadata: { institution_id: inst.id, slug },
  });

  await notify({
    userId: signUp.user.id,
    institutionId: inst.id,
    type: "account",
    title: WELCOME_TITLE,
    body: `Sekolah ${school_name} berhasil didaftarkan. Mulai kelola guru, ujian, dan roster dari dashboard.`,
    href: "/admin",
  });

  // Bila konfirmasi email OFF -> ada session -> langsung masuk. Bila ON -> verifikasi dulu.
  if (signUp.session) {
    return { redirectUrl: "/admin" };
  }
  return { success: "Sekolah berhasil didaftarkan! Cek email Anda untuk verifikasi, lalu login." };
}

/**
 * Daftar guru mandiri: guru individu membuat tenant-nya sendiri (institusi
 * institution_type='individual') + profil role 'teacher_solo'. Langsung paket Gratis (tanpa trial).
 */
export async function registerSoloTeacherAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = soloTeacherRegistrationSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    subject: formData.get("subject") ?? "",
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { full_name, phone, subject, email, password } = parsed.data;

  const ip = getClientIpFromHeaders(await headers());
  const lim = await consumeRateLimit({ scope: "solo_teacher_register_ip", identifier: ip, maxAttempts: 8, windowSeconds: 3600, blockSeconds: 3600 });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 3600} detik.` };

  const settings = await getPlatformSettings();
  if (!settings.selfRegistrationEnabled) {
    return { error: "Pendaftaran baru sedang ditutup sementara. Hubungi admin platform." };
  }

  const origin = await getOrigin();
  const supabase = await createClient();
  const { data: signUp, error: signErr } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/login`, data: { full_name } },
  });
  if (signErr || !signUp.user) {
    return { error: "Pendaftaran gagal. Pastikan email valid dan belum terdaftar." };
  }
  if (signUp.user.identities && signUp.user.identities.length === 0) {
    return { error: "Email sudah terdaftar. Silakan login atau gunakan email lain." };
  }

  const svc = createServiceClient();
  const res = await createSoloTeacherTenant(svc, {
    userId: signUp.user.id,
    fullName: full_name,
    subject,
    phone,
    via: "email",
  });
  if (!res.ok) {
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: res.error };
  }

  if (signUp.session) {
    return { redirectUrl: "/admin" };
  }
  return { success: "Akun guru mandiri berhasil dibuat! Cek email Anda untuk verifikasi, lalu login." };
}

/**
 * Lengkapi sekolah untuk user yang sudah login via Google tapi belum punya
 * profil (Google signup baru). Membuat institusi + profil admin.
 */
export async function completeSchoolSetupAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const user = await getAuthUser();
  if (!user) return { error: "Sesi tidak ditemukan. Silakan login ulang." };

  // Jika sudah punya profil, jangan buat lagi.
  const existing = await getCurrentProfile(user.id);
  if (existing) return { redirectUrl: getDashboardPath(existing.role) };

  const parsed = completeSchoolSchema.safeParse({
    school_name: formData.get("school_name"),
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  const { school_name, full_name, phone } = parsed.data;

  const settings = await getPlatformSettings();
  if (!settings.selfRegistrationEnabled) {
    return { error: "Pendaftaran sekolah baru sedang ditutup sementara. Hubungi admin platform." };
  }

  const svc = createServiceClient();
  const slug = `${slugify(school_name)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({ nama: school_name, slug, status: "trial", plan: "gratis", trial_ends_at: null, max_concurrent_students: FREE_STUDENT_CAP, founding: false })
    .select("id")
    .single();
  if (instErr || !inst) return { error: "Gagal membuat data sekolah. Coba lagi." };

  const { error: profErr } = await svc.from("profiles").insert({
    id: user.id,
    role: "admin",
    status: "active",
    full_name,
    phone,
    institution_id: inst.id,
  });
  if (profErr) {
    await svc.from("institutions").delete().eq("id", inst.id);
    return { error: "Gagal menyiapkan akun admin. Coba lagi." };
  }

  await recordAuditEvent({ eventType: "school_registered_oauth", actorUserId: user.id, metadata: { institution_id: inst.id, slug } });
  await notify({
    userId: user.id,
    institutionId: inst.id,
    type: "account",
    title: WELCOME_TITLE,
    body: `Sekolah ${school_name} berhasil didaftarkan. Mulai kelola guru, ujian, dan roster dari dashboard.`,
    href: "/admin",
  });
  return { redirectUrl: "/admin" };
}

/** Hanya path internal (cegah open redirect lewat ?next=). */
function safeNextPath(raw: FormDataEntryValue | null, fallback: string): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : fallback;
}

/**
 * Lengkapi nomor HP/WA untuk akun yang dibuat lewat Google tanpa form
 * (guru mandiri / guru gabung undangan). Nomor wajib sejak 2 Des 2026.
 */
export async function completePhoneAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const user = await getAuthUser();
  if (!user) return { error: "Sesi tidak ditemukan. Silakan login ulang." };
  const profile = await getCurrentProfile(user.id);
  if (!profile) return { redirectUrl: "/onboarding/complete-school" };

  const parsed = completePhoneSchema.safeParse({ phone: formData.get("phone") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };

  const svc = createServiceClient();
  const { error } = await svc.from("profiles").update({ phone: parsed.data.phone }).eq("id", user.id);
  if (error) return { error: "Gagal menyimpan nomor. Coba lagi." };

  return { redirectUrl: safeNextPath(formData.get("next"), getDashboardPath(profile.role)) };
}

/** Guru bergabung ke sekolah lewat token undangan. */
export async function joinTeacherAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = teacherJoinSchema.safeParse({
    token: formData.get("token"),
    full_name: formData.get("full_name"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    subject: formData.get("subject") ?? "",
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { token, full_name, phone, email, subject, password } = parsed.data;

  const ip = getClientIpFromHeaders(await headers());
  const lim = await consumeRateLimit({ scope: "teacher_join_ip", identifier: ip, maxAttempts: 10, windowSeconds: 3600, blockSeconds: 3600 });
  if (!lim.allowed) return { error: `Terlalu banyak percobaan. Coba lagi ~${lim.retryAfterSeconds ?? 3600} detik.` };

  const svc = createServiceClient();
  const { data: invite } = await svc
    .from("teacher_invites")
    .select("*")
    .eq("token", token)
    .maybeSingle();

  if (!invite) return { error: "Undangan tidak ditemukan atau sudah tidak berlaku." };
  const reusable = invite.reusable === true;
  if (!reusable && invite.used_at) return { error: "Undangan ini sudah digunakan." };
  if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
    return { error: "Undangan sudah kedaluwarsa. Minta link baru ke admin." };
  }

  // Kuota akun guru paket penuh → akun tetap dibuat tapi menunggu admin.
  const quotaFull = (await teacherQuotaError(invite.institution_id)) !== null;

  const origin = await getOrigin();
  const supabase = await createClient();
  const { data: signUp, error: signErr } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/login`, data: { full_name } },
  });
  if (signErr || !signUp.user) {
    return { error: "Pendaftaran gagal. Pastikan email valid dan belum terdaftar." };
  }
  if (signUp.user.identities && signUp.user.identities.length === 0) {
    return { error: "Email sudah terdaftar. Silakan login atau gunakan email lain." };
  }

  const { error: profErr } = await svc.from("profiles").insert({
    id: signUp.user.id,
    role: "teacher",
    status: quotaFull ? "pending" : "active",
    full_name,
    phone,
    subject: subject || null,
    institution_id: invite.institution_id,
  });
  if (profErr) {
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: "Gagal menyiapkan akun guru. Coba lagi." };
  }

  if (reusable) {
    // Link permanen: JANGAN tandai terpakai — biarkan dipakai guru berikutnya.
    await svc
      .from("teacher_invites")
      .update({ redeemed_count: (Number(invite.redeemed_count) || 0) + 1 })
      .eq("id", invite.id);
  } else {
    await svc
      .from("teacher_invites")
      .update({ used_at: new Date().toISOString(), used_by: signUp.user.id })
      .eq("id", invite.id);
  }

  await recordAuditEvent({
    eventType: "teacher_joined_via_invite",
    actorUserId: signUp.user.id,
    metadata: { institution_id: invite.institution_id },
  });

  if (quotaFull) {
    await notifyAdminsTeacherWaiting(invite.institution_id, full_name);
    if (signUp.session) return { redirectUrl: "/pending-approval" };
    return {
      success:
        "Akun dibuat, tetapi kuota akun guru sekolah sedang penuh. Cek email untuk verifikasi; akun aktif setelah admin sekolah menyetujui.",
    };
  }

  await notify({
    userId: signUp.user.id,
    institutionId: invite.institution_id,
    type: "account",
    title: WELCOME_TITLE,
    body: "Akun guru kamu siap. Mulai buat ujian dan susun bank soal dari dashboard.",
    href: "/teacher",
  });

  if (signUp.session) {
    return { redirectUrl: "/teacher" };
  }
  return { success: "Berhasil bergabung! Cek email Anda untuk verifikasi, lalu login." };
}
