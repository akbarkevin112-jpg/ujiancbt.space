// Pembuatan tenant "Guru Mandiri" (institution_type='individual' + profil teacher_solo).
// Modul biasa (BUKAN "use server") agar bisa dipakai server action (daftar via email)
// DAN route handler /auth/callback (daftar via Google). Asumsi: auth user sudah ada.

import { createServiceClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "@/lib/plan";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { notify } from "@/lib/notify";

type Svc = ReturnType<typeof createServiceClient>;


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
 * Langsung paket Gratis (tanpa trial; status "trial" + trial_ends_at null = Gratis). Tidak menghapus auth user pada gagal (pemanggil yang urus rollback).
 */
export async function createSoloTeacherTenant(
  svc: Svc,
  opts: { userId: string; fullName: string; subject?: string | null; phone?: string | null; via?: "email" | "google" }
): Promise<{ ok: true; institutionId: string } | { ok: false; error: string }> {
  const fullName = opts.fullName?.trim() || "Guru";
  const nama = `Guru — ${fullName}`;
  const slug = `guru-${slugify(fullName)}-${randomSuffix()}`;

  const { data: inst, error: instErr } = await svc
    .from("institutions")
    .insert({
      nama,
      slug,
      status: "trial",
      plan: "gratis",
      institution_type: "individual",
      trial_ends_at: null,
      max_concurrent_students: PLAN_LIMITS.gratis.maxConcurrentStudents,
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
    phone: opts.phone || null,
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
    body: "Akun Guru Mandiri kamu siap di paket Gratis (20 peserta bersamaan). Mulai buat ujian dari dashboard, upgrade ke paket Guru kapan saja.",
    href: "/admin",
  });

  return { ok: true, institutionId: inst.id };
}
