"use server";

import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { testimonialSchema, type TestimonialInput } from "@/schemas";

export interface Testimonial {
  id: string;
  school_name: string;
  author_name: string | null;
  author_role: string | null;
  quote: string;
  logo_url: string | null;
  rating: number | null;
  published: boolean;
  sort_order: number;
  created_at: string;
}

type Svc = ReturnType<typeof createServiceClient>;

/** Tabel belum dimigrasi (migration_testimonials.sql belum dijalankan). */
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("testimonials");
}

async function requireSuperAdmin(): Promise<{ ok: boolean; userId?: string; error?: string }> {
  const session = await getActiveUser();
  if (!isSuperAdmin(session)) return { ok: false, error: "Akses ditolak (khusus super admin)." };
  return { ok: true, userId: session?.user.id };
}

function mapRow(r: Record<string, unknown>): Testimonial {
  return {
    id: r.id as string,
    school_name: (r.school_name as string) ?? "",
    author_name: (r.author_name as string | null) ?? null,
    author_role: (r.author_role as string | null) ?? null,
    quote: (r.quote as string) ?? "",
    logo_url: (r.logo_url as string | null) ?? null,
    rating: r.rating == null ? null : Number(r.rating),
    published: r.published === true,
    sort_order: Number(r.sort_order ?? 0),
    created_at: r.created_at as string,
  };
}

function revalidateSurfaces() {
  revalidatePath("/super-admin");
  revalidatePath("/"); // landing menampilkan testimoni published
}

/** Normalisasi input opsional ('' -> null, trim). */
function normalize(input: TestimonialInput) {
  return {
    school_name: input.school_name.trim(),
    quote: input.quote.trim(),
    author_name: input.author_name?.trim() ? input.author_name.trim() : null,
    author_role: input.author_role?.trim() ? input.author_role.trim() : null,
    logo_url: input.logo_url?.trim() ? input.logo_url.trim() : null,
    rating: input.rating ?? null,
    published: input.published ?? false,
  };
}

// ============================================================
// READ
// ============================================================

/** Semua testimoni (super admin). */
export async function listTestimonials(): Promise<{ items: Testimonial[]; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { items: [], error: guard.error };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("testimonials")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingTable(error)) return { items: [] }; // belum dimigrasi → kosong, bukan error
    console.error("Gagal memuat testimoni:", error);
    return { items: [], error: "Gagal memuat testimoni." };
  }
  return { items: (data ?? []).map((r) => mapRow(r as Record<string, unknown>)) };
}

/**
 * Testimoni published untuk LANDING PAGE (publik, tanpa auth).
 * Cookieless (service client) agar `/` tetap bisa ISR. Defensif: tabel belum
 * ada → kembalikan [] sehingga section disembunyikan, landing tak crash.
 */
export async function listPublishedTestimonials(): Promise<Testimonial[]> {
  const svc = createServiceClient();
  const { data, error } = await svc
    .from("testimonials")
    .select("*")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    if (!isMissingTable(error)) console.error("Gagal memuat testimoni publik:", error);
    return [];
  }
  return (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
}

// ============================================================
// WRITE (super admin)
// ============================================================

async function nextSortOrder(svc: Svc): Promise<number> {
  const { data } = await svc
    .from("testimonials")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (Number((data as { sort_order?: number } | null)?.sort_order ?? -1)) + 1;
}

export async function createTestimonial(
  input: TestimonialInput
): Promise<{ success?: boolean; id?: string; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const parsed = testimonialSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  const svc = createServiceClient();
  const sort_order = await nextSortOrder(svc);
  const { data, error } = await svc
    .from("testimonials")
    .insert({ ...normalize(parsed.data), sort_order, created_by: guard.userId })
    .select("id")
    .single();

  if (error) {
    if (isMissingTable(error)) {
      return { error: "Fitur testimoni belum aktif. Jalankan migration_testimonials.sql di Supabase." };
    }
    console.error("Gagal membuat testimoni:", error);
    return { error: "Gagal menyimpan testimoni." };
  }

  await recordAuditEvent({
    eventType: "testimonial_created",
    actorUserId: guard.userId,
    metadata: { testimonialId: data?.id, schoolName: parsed.data.school_name },
  });
  revalidateSurfaces();
  return { success: true, id: data?.id as string };
}

export async function updateTestimonial(
  id: string,
  input: TestimonialInput
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Testimoni tidak valid." };

  const parsed = testimonialSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Input tidak valid." };

  const svc = createServiceClient();
  const { error } = await svc
    .from("testimonials")
    .update({ ...normalize(parsed.data), updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("Gagal memperbarui testimoni:", error);
    return { error: "Gagal memperbarui testimoni." };
  }
  revalidateSurfaces();
  return { success: true };
}

export async function deleteTestimonial(id: string): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Testimoni tidak valid." };

  const svc = createServiceClient();
  const { error } = await svc.from("testimonials").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus testimoni." };

  await recordAuditEvent({ eventType: "testimonial_deleted", actorUserId: guard.userId, metadata: { testimonialId: id } });
  revalidateSurfaces();
  return { success: true };
}

export async function setTestimonialPublished(
  id: string,
  published: boolean
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Testimoni tidak valid." };

  const svc = createServiceClient();
  const { error } = await svc
    .from("testimonials")
    .update({ published, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: "Gagal mengubah status tampil." };

  revalidateSurfaces();
  return { success: true };
}

/**
 * Geser urutan satu testimoni. Memuat semua baris terurut, menukar posisi dgn
 * tetangga, lalu menulis ulang sort_order kontigu (0..n) — kebal terhadap nilai
 * sort_order duplikat/0 dari data lama.
 */
export async function moveTestimonial(
  id: string,
  direction: "up" | "down"
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("testimonials")
    .select("id, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) return { error: "Gagal memuat urutan testimoni." };

  const rows = (data ?? []) as { id: string; sort_order: number }[];
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return { error: "Testimoni tidak ditemukan." };
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= rows.length) return { success: true }; // sudah di ujung → no-op

  [rows[i], rows[j]] = [rows[j], rows[i]];

  // Tulis ulang sort_order kontigu, hanya baris yang berubah.
  await Promise.all(
    rows.map((r, idx) =>
      r.sort_order === idx
        ? null
        : svc.from("testimonials").update({ sort_order: idx }).eq("id", r.id)
    )
  );

  revalidateSurfaces();
  return { success: true };
}
