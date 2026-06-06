"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

export interface InviteRow {
  id: string;
  token: string;
  email: string | null;
  /** null = permanen (tanpa kadaluarsa). */
  expires_at: string | null;
  used_at: string | null;
  /** true = link bisa dipakai berkali-kali sampai dicabut. */
  reusable: boolean;
  redeemed_count: number;
  created_at: string;
}

const INVITE_VALID_DAYS = 14;

/** Error karena kolom reusable belum dimigrasi / expires_at masih NOT NULL. */
function isMigrationNeeded(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" || // undefined column
    error.code === "PGRST204" || // PostgREST schema cache
    error.code === "23502" || // not-null violation (expires_at masih NOT NULL)
    /reusable|expires_at|schema cache|could not find/i.test(error.message ?? "")
  );
}

/**
 * Admin membuat undangan guru. `reusable: true` → link PERMANEN (tanpa kadaluarsa,
 * bisa dipakai banyak guru sampai dicabut). Default → sekali pakai, 14 hari.
 */
export async function createTeacherInvite(
  opts?: { email?: string; reusable?: boolean }
): Promise<{ token?: string; error?: string }> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "admin") return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const reusable = opts?.reusable === true;
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");

  const row: Record<string, unknown> = {
    institution_id: session.profile.institution_id,
    token,
    email: opts?.email?.trim() || null,
    created_by: session.user.id,
    expires_at: reusable ? null : new Date(Date.now() + INVITE_VALID_DAYS * 86400000).toISOString(),
  };
  if (reusable) row.reusable = true;

  const supabase = await createClient();
  const { error } = await supabase.from("teacher_invites").insert(row);
  if (error) {
    if (reusable && isMigrationNeeded(error)) {
      return { error: "Fitur link permanen belum aktif. Jalankan migration_invite_reusable.sql di Supabase." };
    }
    console.error("Gagal membuat undangan:", error);
    return { error: "Gagal membuat undangan guru." };
  }
  revalidatePath("/admin/teachers");
  return { token };
}

/** Daftar undangan untuk institusi admin (RLS memfilter per institusi). */
export async function listTeacherInvites(): Promise<InviteRow[]> {
  const supabase = await createClient();
  // select * agar aman bila kolom reusable/redeemed_count belum dimigrasi.
  const { data, error } = await supabase
    .from("teacher_invites")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Gagal mengambil undangan:", error);
    return [];
  }
  return (data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    token: r.token as string,
    email: (r.email as string | null) ?? null,
    expires_at: (r.expires_at as string | null) ?? null,
    used_at: (r.used_at as string | null) ?? null,
    reusable: r.reusable === true,
    redeemed_count: Number(r.redeemed_count ?? 0),
    created_at: r.created_at as string,
  }));
}

/** Cabut/hapus SATU undangan (aktif, permanen, terpakai, atau kedaluwarsa). */
export async function revokeTeacherInvite(id: string): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "admin") return { error: "Akses ditolak" };

  const supabase = await createClient();
  const { error } = await supabase.from("teacher_invites").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus undangan." };
  revalidatePath("/admin/teachers");
  return { success: true };
}

/** Hapus semua undangan yang sudah TERPAKAI atau KEDALUWARSA (link permanen tetap aman). */
export async function clearFinishedInvites(): Promise<{ success?: boolean; deleted?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "admin") return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const supabase = await createClient();
  const instId = session.profile.institution_id;
  const nowIso = new Date().toISOString();
  // Dua delete terpisah (hindari masalah parsing timestamp di .or). Permanen punya
  // used_at & expires_at null → tidak ikut terhapus.
  const usedRes = await supabase
    .from("teacher_invites")
    .delete({ count: "exact" })
    .eq("institution_id", instId)
    .not("used_at", "is", null);
  if (usedRes.error) {
    console.error("Gagal membersihkan undangan (terpakai):", usedRes.error);
    return { error: "Gagal membersihkan undangan." };
  }
  const expRes = await supabase
    .from("teacher_invites")
    .delete({ count: "exact" })
    .eq("institution_id", instId)
    .lt("expires_at", nowIso);
  if (expRes.error) {
    console.error("Gagal membersihkan undangan (kedaluwarsa):", expRes.error);
    return { error: "Gagal membersihkan undangan." };
  }
  revalidatePath("/admin/teachers");
  return { success: true, deleted: (usedRes.count ?? 0) + (expRes.count ?? 0) };
}
