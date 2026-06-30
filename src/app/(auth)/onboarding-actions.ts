"use server";

import { headers } from "next/headers";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { schoolRegistrationSchema, soloTeacherRegistrationSchema, teacherJoinSchema, completeSchoolSchema } from "@/schemas";
import { PLAN_LIMITS } from "@/lib/plan";
import { getAuthUser, getCurrentProfile, getDashboardPath } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { getPlatformSettings } from "@/app/actions/platform-settings";
import type { AuthActionResult } from "./actions";

const WELCOME_TITLE = "Selamat datang di Ujian CBT 🎉";

const TRIAL_DAYS = 3;
const FREE_STUDENT_CAP = 50;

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

/** Daftar sekolah mandiri: admin baru membuat institusi (trial 3 hari Pro -> gratis). */
export async function registerSchoolAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = schoolRegistrationSchema.safeParse({
    school_name: formData.get("school_name"),
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { school_name, full_name, email, password } = parsed.data;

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
  const trialEnds = new Date(Date.now() + (settings.defaultTrialDays || TRIAL_DAYS) * 86400000).toISOString();
  const slug = `${slugify(school_name)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({ nama: school_name, slug, status: "trial", plan: "pro", trial_ends_at: trialEnds, max_concurrent_students: FREE_STUDENT_CAP, founding: false })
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
    body: `Sekolah ${school_name} berhasil didaftarkan. Mulai kelola guru, ujian, roster, dan rapor dari dashboard.`,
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
 * institution_type='individual') + profil role 'teacher_solo'. Trial paket Guru 3 hari.
 */
export async function registerSoloTeacherAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = soloTeacherRegistrationSchema.safeParse({
    full_name: formData.get("full_name"),
    subject: formData.get("subject") ?? "",
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { full_name, subject, email, password } = parsed.data;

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
  const trialEnds = new Date(Date.now() + (settings.defaultTrialDays || TRIAL_DAYS) * 86400000).toISOString();
  const nama = `Guru — ${full_name}`;
  const slug = `guru-${slugify(full_name)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({ nama, slug, status: "trial", plan: "guru", institution_type: "individual", trial_ends_at: trialEnds, max_concurrent_students: PLAN_LIMITS.guru.maxConcurrentStudents, founding: false })
    .select("id")
    .single();
  if (instErr || !inst) {
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: "Gagal membuat akun guru mandiri. Coba lagi." };
  }

  const { error: profErr } = await svc.from("profiles").insert({
    id: signUp.user.id,
    role: "teacher_solo",
    status: "active",
    full_name,
    subject: subject || null,
    institution_id: inst.id,
  });
  if (profErr) {
    await svc.from("institutions").delete().eq("id", inst.id);
    await svc.auth.admin.deleteUser(signUp.user.id);
    return { error: "Gagal menyiapkan akun guru. Coba lagi." };
  }

  await recordAuditEvent({
    eventType: "solo_teacher_registered",
    actorUserId: signUp.user.id,
    metadata: { institution_id: inst.id, slug },
  });

  await notify({
    userId: signUp.user.id,
    institutionId: inst.id,
    type: "account",
    title: WELCOME_TITLE,
    body: "Akun Guru Mandiri kamu siap (trial paket Guru 3 hari). Mulai buat ujian, roster peserta, dan rapor dari dashboard.",
    href: "/admin",
  });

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
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  const { school_name, full_name } = parsed.data;

  const settings = await getPlatformSettings();
  if (!settings.selfRegistrationEnabled) {
    return { error: "Pendaftaran sekolah baru sedang ditutup sementara. Hubungi admin platform." };
  }

  const svc = createServiceClient();
  const trialEnds = new Date(Date.now() + (settings.defaultTrialDays || TRIAL_DAYS) * 86400000).toISOString();
  const slug = `${slugify(school_name)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({ nama: school_name, slug, status: "trial", plan: "pro", trial_ends_at: trialEnds, max_concurrent_students: FREE_STUDENT_CAP, founding: false })
    .select("id")
    .single();
  if (instErr || !inst) return { error: "Gagal membuat data sekolah. Coba lagi." };

  const { error: profErr } = await svc.from("profiles").insert({
    id: user.id,
    role: "admin",
    status: "active",
    full_name,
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
    body: `Sekolah ${school_name} berhasil didaftarkan. Mulai kelola guru, ujian, roster, dan rapor dari dashboard.`,
    href: "/admin",
  });
  return { redirectUrl: "/admin" };
}

/** Guru bergabung ke sekolah lewat token undangan. */
export async function joinTeacherAction(
  _prev: AuthActionResult,
  formData: FormData
): Promise<AuthActionResult> {
  const parsed = teacherJoinSchema.safeParse({
    token: formData.get("token"),
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    subject: formData.get("subject") ?? "",
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password"),
    agreement: formData.get("agreement"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }
  const { token, full_name, email, subject, password } = parsed.data;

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
    status: "active",
    full_name,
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

  await notify({
    userId: signUp.user.id,
    institutionId: invite.institution_id,
    type: "account",
    title: WELCOME_TITLE,
    body: "Akun guru kamu siap. Mulai buat ujian, susun bank soal, dan isi rapor dari dashboard.",
    href: "/teacher",
  });

  if (signUp.session) {
    return { redirectUrl: "/teacher" };
  }
  return { success: "Berhasil bergabung! Cek email Anda untuk verifikasi, lalu login." };
}
