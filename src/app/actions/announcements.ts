"use server";

import { revalidatePath } from "next/cache";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { recordAuditEvent } from "@/lib/security/audit-log";
import type { PlatformAnnouncement } from "@/types";

const MISSING = "42P01";

/** Pengumuman aktif yang relevan untuk user yang login (untuk banner). */
export async function getActiveAnnouncement(): Promise<PlatformAnnouncement | null> {
  const session = await getActiveUser();
  if (!session) return null;
  const role = session.profile.role;
  const supabase = await createClient();
  try {
    const { data, error } = await supabase
      .from("platform_announcements")
      .select("id, judul, isi, level, target, aktif, expires_at, created_at")
      .eq("aktif", true)
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) return null;
    const now = Date.now();
    const match = ((data || []) as PlatformAnnouncement[]).find(
      (a) => (a.target === "all" || a.target === role) && (!a.expires_at || new Date(a.expires_at).getTime() > now)
    );
    return match ?? null;
  } catch {
    return null;
  }
}

async function guardSA(): Promise<{ ok: boolean; userId?: string; error?: string }> {
  const s = await getActiveUser();
  if (!isSuperAdmin(s)) return { ok: false, error: "Akses ditolak (khusus super admin)." };
  return { ok: true, userId: s?.user.id };
}

export async function listAnnouncements(): Promise<{ items: PlatformAnnouncement[]; error?: string }> {
  const g = await guardSA();
  if (!g.ok) return { items: [], error: g.error };
  const svc = createServiceClient();
  const { data, error } = await svc.from("platform_announcements").select("*").order("created_at", { ascending: false });
  if (error) {
    if (error.code === MISSING) return { items: [] };
    return { items: [], error: "Gagal memuat pengumuman." };
  }
  return { items: (data || []) as PlatformAnnouncement[] };
}

export async function createAnnouncement(input: {
  judul: string;
  isi: string;
  level: string;
  target: string;
  expiresAt?: string | null;
}): Promise<{ success?: boolean; error?: string }> {
  const g = await guardSA();
  if (!g.ok) return { error: g.error };
  const judul = (input.judul ?? "").trim();
  const isi = (input.isi ?? "").trim();
  if (!judul || !isi) return { error: "Judul & isi wajib diisi." };
  const level = input.level === "warning" ? "warning" : "info";
  const target = ["admin", "teacher", "all"].includes(input.target) ? input.target : "all";

  const svc = createServiceClient();
  const { error } = await svc.from("platform_announcements").insert({
    judul,
    isi,
    level,
    target,
    expires_at: input.expiresAt || null,
    created_by: g.userId,
  });
  if (error) {
    if (error.code === MISSING) return { error: "Tabel pengumuman belum ada. Jalankan migration_platform_announcements.sql." };
    return { error: "Gagal menyimpan pengumuman." };
  }
  await recordAuditEvent({ eventType: "announcement_created", actorUserId: g.userId, metadata: { judul, target } });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function setAnnouncementActive(id: string, aktif: boolean): Promise<{ success?: boolean; error?: string }> {
  const g = await guardSA();
  if (!g.ok) return { error: g.error };
  const svc = createServiceClient();
  const { error } = await svc.from("platform_announcements").update({ aktif }).eq("id", id);
  if (error) return { error: "Gagal mengubah status pengumuman." };
  revalidatePath("/super-admin");
  return { success: true };
}

export async function deleteAnnouncement(id: string): Promise<{ success?: boolean; error?: string }> {
  const g = await guardSA();
  if (!g.ok) return { error: g.error };
  const svc = createServiceClient();
  const { error } = await svc.from("platform_announcements").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus pengumuman." };
  await recordAuditEvent({ eventType: "announcement_deleted", actorUserId: g.userId, metadata: { id } });
  revalidatePath("/super-admin");
  return { success: true };
}
