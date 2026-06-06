"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import type { RaporSchoolProfile, RaporStudentRow } from "@/types";

const MISSING_TABLE_CODE = "42P01"; // undefined_table (migrasi belum dijalankan)
const RAPOR_MIGRATION_HINT =
  "Fitur rapor belum aktif di database. Jalankan migrasi migration_rapor.sql di Supabase terlebih dahulu.";

const SCHOOL_FIELDS = [
  "npsn",
  "alamat",
  "kode_pos",
  "desa_kelurahan",
  "kecamatan",
  "kabupaten_kota",
  "provinsi",
  "website",
  "email",
  "kepala_sekolah_nama",
  "kepala_sekolah_nip",
] as const;

// ───────────────────────── Identitas Sekolah ─────────────────────────

export interface RaporSchoolResult {
  profile: RaporSchoolProfile | null;
  /** Nama resmi sekolah (institutions.nama) — dipakai pada kop rapor. */
  schoolName: string;
  /** false bila tabel belum ada (migrasi rapor belum dijalankan). */
  supported: boolean;
}

/** Identitas Satuan Pendidikan milik institusi user. */
export async function getRaporSchoolProfile(): Promise<RaporSchoolResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id)
    return { profile: null, schoolName: "", supported: true };

  const supabase = await createClient();
  const [profileRes, instRes] = await Promise.all([
    supabase
      .from("rapor_school_profile")
      .select("*")
      .eq("institution_id", session.profile.institution_id)
      .maybeSingle(),
    supabase
      .from("institutions")
      .select("nama")
      .eq("id", session.profile.institution_id)
      .maybeSingle(),
  ]);

  const schoolName = (instRes.data?.nama as string) ?? session.profile.institution ?? "";

  if (profileRes.error) {
    if (profileRes.error.code === MISSING_TABLE_CODE)
      return { profile: null, schoolName, supported: false };
    console.error("Gagal memuat profil sekolah rapor:", profileRes.error);
    return { profile: null, schoolName, supported: true };
  }
  return { profile: (profileRes.data as RaporSchoolProfile) ?? null, schoolName, supported: true };
}

/** Simpan/identitas sekolah (admin saja). */
export async function upsertRaporSchoolProfile(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (session.profile.role !== "admin")
    return { error: "Hanya admin yang dapat mengubah identitas sekolah." };
  if (!session.profile.institution_id)
    return { error: "Akun belum terhubung ke sekolah." };

  const row: Record<string, unknown> = {
    institution_id: session.profile.institution_id,
    updated_by: session.user.id,
    updated_at: new Date().toISOString(),
  };
  for (const key of SCHOOL_FIELDS) {
    const v = String(formData.get(key) ?? "").trim();
    row[key] = v || null;
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("rapor_school_profile")
    .upsert(row, { onConflict: "institution_id" });

  if (error) {
    if (error.code === MISSING_TABLE_CODE) return { error: RAPOR_MIGRATION_HINT };
    console.error("Gagal menyimpan identitas sekolah:", error);
    return { error: "Gagal menyimpan identitas sekolah" };
  }

  revalidatePath("/admin/rapor");
  revalidatePath("/teacher/rapor");
  return { ok: true };
}

// ───────────────────────── Daftar Siswa ─────────────────────────

export interface RaporStudentsResult {
  /** Semua kelas pada roster institusi (untuk selector). */
  classes: string[];
  /** Siswa pada kelas terpilih beserta status kelengkapan data. */
  students: RaporStudentRow[];
  /** false bila tabel roster belum ada. */
  supported: boolean;
}

/**
 * Daftar siswa (dari roster) pada satu kelas + status kelengkapan identitas dan
 * isi rapor untuk semester yang dipilih.
 */
export async function getRaporStudents(
  kelas: string,
  semester: string
): Promise<RaporStudentsResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return { classes: [], students: [], supported: true };

  const supabase = await createClient();
  const { data: rosterAll, error: rosterErr } = await supabase
    .from("student_roster")
    .select("id, nama, kelas")
    .order("kelas", { ascending: true })
    .order("nama", { ascending: true });

  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE) return { classes: [], students: [], supported: false };
    console.error("Gagal memuat roster untuk rapor:", rosterErr);
    return { classes: [], students: [], supported: true };
  }

  const classes = Array.from(new Set((rosterAll ?? []).map((r) => r.kelas))).sort((a, b) =>
    a.localeCompare(b, "id")
  );

  if (!kelas) return { classes, students: [], supported: true };

  const rosterInClass = (rosterAll ?? []).filter(
    (r) => r.kelas.toLowerCase() === kelas.toLowerCase()
  );
  const rosterIds = rosterInClass.map((r) => r.id);
  if (rosterIds.length === 0) return { classes, students: [], supported: true };

  // Status profil & entry (jika tabel rapor belum ada, anggap kosong — panel
  // tetap render, semua berstatus "belum").
  const [profilesRes, entriesRes] = await Promise.all([
    supabase.from("rapor_student_profile").select("roster_id").in("roster_id", rosterIds),
    supabase
      .from("rapor_entry")
      .select("roster_id")
      .eq("semester", semester)
      .in("roster_id", rosterIds),
  ]);

  const hasProfile = new Set((profilesRes.data ?? []).map((p) => p.roster_id));
  const hasEntry = new Set((entriesRes.data ?? []).map((e) => e.roster_id));

  const students: RaporStudentRow[] = rosterInClass.map((r) => ({
    roster_id: r.id,
    nama: r.nama,
    kelas: r.kelas,
    hasProfile: hasProfile.has(r.id),
    hasEntry: hasEntry.has(r.id),
  }));

  return { classes, students, supported: true };
}
