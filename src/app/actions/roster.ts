"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { normalizeRosterName, parseRosterEntries, planRosterNumbers } from "@/lib/roster";

const ROSTER_PLAN_HINT =
  "Fitur roster peserta tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.";

const MISSING_TABLE_CODE = "42P01"; // undefined_table (migrasi E2 belum dijalankan)
const ROSTER_MIGRATION_HINT =
  "Fitur roster belum aktif di database. Jalankan migrasi migration_e2_roster.sql di Supabase terlebih dahulu.";

export interface RosterStudent {
  id: string;
  nama: string;
  /** Nomor absen (null bila belum ada / kolom belum dimigrasi). */
  no_absen?: number | null;
}

function isMissingColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column|column .* does not exist/i.test(error.message ?? "")
  );
}

const byAbsenThenName = (a: RosterStudent, b: RosterStudent) =>
  (a.no_absen ?? Number.POSITIVE_INFINITY) - (b.no_absen ?? Number.POSITIVE_INFINITY) ||
  a.nama.localeCompare(b.nama, "id");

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

/** Roster milik institusi user (dikelompokkan per kelas, urut nomor absen). RLS membatasi ke institusi. */
export async function getRoster(): Promise<RosterData> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) {
    return { classes: [], total: 0, supported: true };
  }

  const supabase = await createClient();
  const first = await supabase
    .from("student_roster")
    .select("id, nama, kelas, no_absen")
    .order("kelas", { ascending: true })
    .order("nama", { ascending: true });
  let data: { id: string; nama: string; kelas: string; no_absen?: number | null }[] | null = first.data;
  let error = first.error;

  // Kolom no_absen belum dimigrasi → baca tanpa nomor (urut A–Z seperti dulu).
  if (error && isMissingColumn(error)) {
    const fallback = await supabase
      .from("student_roster")
      .select("id, nama, kelas")
      .order("kelas", { ascending: true })
      .order("nama", { ascending: true });
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    if (error.code === MISSING_TABLE_CODE) {
      return { classes: [], total: 0, supported: false };
    }
    console.error("Gagal memuat roster:", error);
    return { classes: [], total: 0, supported: true };
  }

  const byClass = new Map<string, RosterStudent[]>();
  for (const row of (data ?? []) as { id: string; nama: string; kelas: string; no_absen?: number | null }[]) {
    const list = byClass.get(row.kelas) ?? [];
    list.push({ id: row.id, nama: row.nama, no_absen: row.no_absen ?? null });
    byClass.set(row.kelas, list);
  }

  const classes: RosterClass[] = Array.from(byClass.entries())
    .map(([kelas, students]) => ({ kelas, students: students.sort(byAbsenThenName) }))
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id"));

  return { classes, total: data?.length ?? 0, supported: true };
}

/**
 * Impor daftar nama ke sebuah kelas. Urutan daftar = nomor absen; nomor yang
 * ditulis di depan nama ("1. Andi") dipakai apa adanya. Duplikat (case-insensitive)
 * tidak ditambah lagi.
 *
 * - Biasa: nama baru diberi nomor setelah nomor terbesar di kelas; nama lama
 *   hanya berubah nomornya bila ditulis dengan nomor.
 * - `urutUlang = "1"`: daftar ini menjadi urutan absen kelas (nama lama ikut
 *   dinomori ulang). Nama lama yang tidak ada di daftar ditaruh di belakang.
 */
export async function importRoster(
  formData: FormData
): Promise<{ ok?: boolean; added?: number; skipped?: number; renumbered?: number; error?: string }> {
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
  const urutUlang = String(formData.get("urutUlang") ?? "") === "1";
  if (!kelas) return { error: "Nama kelas wajib diisi" };

  const entries = parseRosterEntries(namesText);
  if (entries.length === 0) return { error: "Daftar nama masih kosong" };
  if (entries.length > 1000) return { error: "Maksimal 1000 nama per impor" };

  const supabase = await createClient();

  // Siswa yang sudah ada di kelas ini (case-insensitive) agar tidak dobel.
  type ExistingRow = { id: string; nama: string; kelas: string; institution_id: string; no_absen?: number | null };
  let hasNoAbsen = true;
  const firstExisting = await supabase
    .from("student_roster")
    .select("id, nama, kelas, institution_id, no_absen")
    .ilike("kelas", kelas);
  let existing: ExistingRow[] | null = firstExisting.data;
  let existErr = firstExisting.error;
  if (existErr && isMissingColumn(existErr)) {
    hasNoAbsen = false;
    const fallback = await supabase
      .from("student_roster")
      .select("id, nama, kelas, institution_id")
      .ilike("kelas", kelas);
    existing = fallback.data;
    existErr = fallback.error;
  }

  if (existErr) {
    if (existErr.code === MISSING_TABLE_CODE) return { error: ROSTER_MIGRATION_HINT };
    console.error("Gagal cek roster lama:", existErr);
    return { error: "Gagal memeriksa roster yang sudah ada" };
  }

  const existingRows = (existing ?? []) as ExistingRow[];
  const existingByKey = new Map(existingRows.map((r) => [normalizeRosterName(r.nama), r]));
  const newEntries = entries.filter((e) => !existingByKey.has(normalizeRosterName(e.nama)));
  const skipped = entries.length - newEntries.length;

  // Nomor absen per nama (kunci = nama ternormalisasi).
  const numberFor = hasNoAbsen ? planRosterNumbers(existingRows, entries, urutUlang) : new Map<string, number>();

  const toInsert = newEntries.map((e) => ({
    institution_id: session.profile.institution_id,
    kelas,
    nama: e.nama,
    created_by: session.user.id,
    ...(hasNoAbsen ? { no_absen: numberFor.get(normalizeRosterName(e.nama)) ?? null } : {}),
  }));

  const toRenumber = hasNoAbsen
    ? existingRows
        .filter((r) => {
          const target = numberFor.get(normalizeRosterName(r.nama));
          return target !== undefined && target !== (r.no_absen ?? null);
        })
        .map((r) => ({
          id: r.id,
          institution_id: r.institution_id,
          kelas: r.kelas,
          nama: r.nama,
          no_absen: numberFor.get(normalizeRosterName(r.nama)) as number,
        }))
    : [];

  if (toInsert.length === 0 && toRenumber.length === 0) {
    return { ok: true, added: 0, skipped, renumbered: 0 };
  }

  if (toInsert.length > 0) {
    const { error: insertErr } = await supabase.from("student_roster").insert(toInsert);
    if (insertErr) {
      if (insertErr.code === MISSING_TABLE_CODE) return { error: ROSTER_MIGRATION_HINT };
      console.error("Gagal menyimpan roster:", insertErr);
      return { error: "Gagal menyimpan roster" };
    }
  }

  for (let i = 0; i < toRenumber.length; i += 500) {
    const { error: upErr } = await supabase
      .from("student_roster")
      .upsert(toRenumber.slice(i, i + 500), { onConflict: "id" });
    if (upErr) {
      console.error("Gagal memperbarui nomor absen:", upErr);
      return { error: "Nama tersimpan, tetapi nomor absen gagal diperbarui. Coba ulangi." };
    }
  }

  revalidatePath("/admin/roster");
  revalidatePath("/teacher/roster");
  return { ok: true, added: toInsert.length, skipped, renumbered: toRenumber.length };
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
