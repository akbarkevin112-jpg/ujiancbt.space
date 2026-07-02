// Pembuatan tenant "Guru Mandiri" (institution_type='individual' + profil teacher_solo).
// Modul biasa (BUKAN "use server") agar bisa dipakai server action (daftar via email)
// DAN route handler /auth/callback (daftar via Google). Asumsi: auth user sudah ada.

import { createServiceClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "@/lib/plan";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { notify } from "@/lib/notify";

type Svc = ReturnType<typeof createServiceClient>;

const DEFAULT_TRIAL_DAYS = 3;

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

/**
 * Buat institusi individual + profil teacher_solo untuk user yang SUDAH ada di auth.
 * Trial paket Guru. Tidak menghapus auth user pada gagal (pemanggil yang urus rollback).
 */
export async function createSoloTeacherTenant(
  svc: Svc,
  opts: { userId: string; fullName: string; subject?: string | null; trialDays?: number; via?: "email" | "google" }
): Promise<{ ok: true; institutionId: string } | { ok: false; error: string }> {
  const trialDays = opts.trialDays && opts.trialDays > 0 ? opts.trialDays : DEFAULT_TRIAL_DAYS;
  const trialEnds = new Date(Date.now() + trialDays * 86400000).toISOString();
  const fullName = opts.fullName?.trim() || "Guru";
  const nama = `Guru — ${fullName}`;
  const slug = `guru-${slugify(fullName)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({
      nama,
      slug,
      status: "trial",
      plan: "guru",
      institution_type: "individual",
      trial_ends_at: trialEnds,
      max_concurrent_students: PLAN_LIMITS.guru.maxConcurrentStudents,
      founding: false,
    })
    .select("id")
    .single();
  if (instErr || !inst) return { ok: false, error: "Gagal membuat akun guru mandiri." };

  const { error: profErr } = await svc.from("profiles").insert({
    id: opts.userId,
    role: "teacher_solo",
    status: "active",
    full_name: fullName,
    subject: opts.subject || null,
    institution_id: inst.id,
  });
  if (profErr) {
    await svc.from("institutions").delete().eq("id", inst.id);
    return { ok: false, error: "Gagal menyiapkan akun guru." };
  }

  await recordAuditEvent({
    eventType: "solo_teacher_registered",
    actorUserId: opts.userId,
    metadata: { institution_id: inst.id, slug, via: opts.via || "email" },
  });
  await notify({
    userId: opts.userId,
    institutionId: inst.id,
    type: "account",
    title: "Selamat datang di Ujian CBT 🎉",
    body: "Akun Guru Mandiri kamu siap (trial paket Guru 3 hari). Mulai buat ujian dan roster peserta dari dashboard.",
    href: "/admin",
  });

  return { ok: true, institutionId: inst.id };
}
