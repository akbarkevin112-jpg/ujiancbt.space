"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { normalizeRosterName, parseRosterNames } from "@/lib/roster";

const ROSTER_PLAN_HINT =
  "Fitur roster peserta tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.";

const MISSING_TABLE_CODE = "42P01"; // undefined_table (migrasi E2 belum dijalankan)
const ROSTER_MIGRATION_HINT =
  "Fitur roster belum aktif di database. Jalankan migrasi migration_e2_roster.sql di Supabase terlebih dahulu.";

export interface RosterStudent {
  id: string;
  nama: string;
}

export interface RosterClass {
  kelas: string;
  students: RosterStudent[];
}

export interface RosterData {
  classes: RosterClass[];
  total: number;
  /** false bila tabel belum ada (migrasi E2 belum dijalankan). */
  supported: boolean;
}

/** Roster milik institusi user (dikelompokkan per kelas). RLS membatasi ke institusi. */
export async function getRoster(): Promise<RosterData> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) {
    return { classes: [], total: 0, supported: true };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("student_roster")
    .select("id, nama, kelas")
    .order("kelas", { ascending: true })
    .order("nama", { ascending: true });

  if (error) {
    if (error.code === MISSING_TABLE_CODE) {
      return { classes: [], total: 0, supported: false };
    }
    console.error("Gagal memuat roster:", error);
    return { classes: [], total: 0, supported: true };
  }

  const byClass = new Map<string, RosterStudent[]>();
  for (const row of data ?? []) {
    const list = byClass.get(row.kelas) ?? [];
    list.push({ id: row.id, nama: row.nama });
    byClass.set(row.kelas, list);
  }

  const classes: RosterClass[] = Array.from(byClass.entries())
    .map(([kelas, students]) => ({ kelas, students }))
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id"));

  return { classes, total: data?.length ?? 0, supported: true };
}

/** Impor daftar nama ke sebuah kelas. Lewati duplikat (case-insensitive) yang sudah ada. */
export async function importRoster(
  formData: FormData
): Promise<{ ok?: boolean; added?: number; skipped?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) {
    return { error: "Akun belum terhubung ke sekolah. Hubungi admin." };
  }

  // Gating paket: roster peserta hanya untuk paket berbayar (Basic ke atas).
  const limits = await getLimitsFor(session.profile.institution_id);
  if (!limits.canRoster) return { error: ROSTER_PLAN_HINT };

  const kelas = String(formData.get("kelas") ?? "").trim().replace(/\s+/g, " ");
  const namesText = String(formData.get("names") ?? "");
  if (!kelas) return { error: "Nama kelas wajib diisi" };

  const names = parseRosterNames(namesText);
  if (names.length === 0) return { error: "Daftar nama masih kosong" };
  if (names.length > 1000) return { error: "Maksimal 1000 nama per impor" };

  const supabase = await createClient();

  // Ambil nama yang sudah ada di kelas ini (case-insensitive) agar tidak dobel.
  const { data: existing, error: existErr } = await supabase
    .from("student_roster")
    .select("nama")
    .ilike("kelas", kelas);

  if (existErr) {
    if (existErr.code === MISSING_TABLE_CODE) return { error: ROSTER_MIGRATION_HINT };
    console.error("Gagal cek roster lama:", existErr);
    return { error: "Gagal memeriksa roster yang sudah ada" };
  }

  const existingKeys = new Set((existing ?? []).map((r) => normalizeRosterName(r.nama)));
  const toInsert = names
    .filter((nama) => !existingKeys.has(normalizeRosterName(nama)))
    .map((nama) => ({
      institution_id: session.profile.institution_id,
      kelas,
      nama,
      created_by: session.user.id,
    }));

  const skipped = names.length - toInsert.length;
  if (toInsert.length === 0) {
    return { ok: true, added: 0, skipped };
  }

  const { error: insertErr } = await supabase.from("student_roster").insert(toInsert);
  if (insertErr) {
    if (insertErr.code === MISSING_TABLE_CODE) return { error: ROSTER_MIGRATION_HINT };
    console.error("Gagal menyimpan roster:", insertErr);
    return { error: "Gagal menyimpan roster" };
  }

  revalidatePath("/admin/roster");
  revalidatePath("/teacher/roster");
  return { ok: true, added: toInsert.length, skipped };
}

/** Hapus satu siswa dari roster. */
export async function deleteRosterStudent(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { error: "Data siswa tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase.from("student_roster").delete().eq("id", id);
  if (error) {
    console.error("Gagal menghapus siswa roster:", error);
    return { error: "Gagal menghapus siswa" };
  }

  revalidatePath("/admin/roster");
  revalidatePath("/teacher/roster");
  return { ok: true };
}

/** Hapus seluruh siswa pada satu kelas. */
export async function deleteRosterClass(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const kelas = String(formData.get("kelas") ?? "").trim();
  if (!kelas) return { error: "Kelas tidak valid" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("student_roster")
    .delete()
    .eq("institution_id", session.profile.institution_id)
    .ilike("kelas", kelas);

  if (error) {
    console.error("Gagal menghapus kelas roster:", error);
    return { error: "Gagal menghapus kelas" };
  }

  revalidatePath("/admin/roster");
  revalidatePath("/teacher/roster");
  return { ok: true };
}
