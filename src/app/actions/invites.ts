"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";

export interface InviteRow {
  id: string;
  token: string;
  email: string | null;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

const INVITE_VALID_DAYS = 14;

/** Admin membuat undangan guru baru untuk institusinya. Mengembalikan token. */
export async function createTeacherInvite(email?: string): Promise<{ token?: string; error?: string }> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "admin") return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
  const expires = new Date(Date.now() + INVITE_VALID_DAYS * 86400000).toISOString();

  const supabase = await createClient();
  const { error } = await supabase.from("teacher_invites").insert({
    institution_id: session.profile.institution_id,
    token,
    email: email?.trim() || null,
    created_by: session.user.id,
    expires_at: expires,
  });
  if (error) {
    console.error("Gagal membuat undangan:", error);
    return { error: "Gagal membuat undangan guru." };
  }
  revalidatePath("/admin/teachers");
  return { token };
}

/** Daftar undangan aktif/terpakai untuk institusi admin (RLS memfilter per institusi). */
export async function listTeacherInvites(): Promise<InviteRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teacher_invites")
    .select("id, token, email, expires_at, used_at, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Gagal mengambil undangan:", error);
    return [];
  }
  return (data as InviteRow[]) ?? [];
}

/** Mencabut (menghapus) undangan yang belum dipakai. */
export async function revokeTeacherInvite(id: string): Promise<{ success?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session || session.profile.role !== "admin") return { error: "Akses ditolak" };

  const supabase = await createClient();
  const { error } = await supabase.from("teacher_invites").delete().eq("id", id);
  if (error) return { error: "Gagal mencabut undangan." };
  revalidatePath("/admin/teachers");
  return { success: true };
}
