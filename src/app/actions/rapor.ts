"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser, isTenantManager } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { normalizeRosterName, cleanRosterName } from "@/lib/roster";
import { selectAllRows } from "@/lib/supabase/select-all";
import { ALL_KELAS } from "@/lib/rapor/penilaian-config";
import {
  STUDENT_IDENTITY_FIELDS,
  RAPOR_IMPORT_COLUMNS,
  PREDIKAT_OPTIONS,
  type Predikat,
} from "@/lib/rapor/constants";
import type {
  RaporSchoolProfile,
  RaporStudentProfile,
  RaporStudentRow,
  RaporEntry,
  RaporIndikatorNilai,
  RaporNilai,
} from "@/types";

const MISSING_TABLE_CODE = "42P01"; // undefined_table (migrasi belum dijalankan)
const RAPOR_MIGRATION_HINT =
  "Fitur rapor belum aktif di database. Jalankan migrasi migration_rapor.sql di Supabase terlebih dahulu.";
const RAPOR_PLAN_HINT =
  "Panel rapor tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.";

const DATE_KEYS = new Set(
  STUDENT_IDENTITY_FIELDS.filter((f) => f.type === "date").map((f) => f.key)
);

/** Normalisasi nilai apa pun ke string YYYY-MM-DD, atau null bila tak valid. */
function toIsoDate(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Flatten nilai sel ExcelJS (string/number/Date/richText/hyperlink/formula) → string. */
function cellText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.text === "string") return o.text.trim();
    if (Array.isArray(o.richText))
      return (o.richText as Array<{ text?: string }>).map((x) => x.text ?? "").join("").trim();
    if ("result" in o) return String(o.result ?? "").trim();
  }
  return String(v).trim();
}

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
  if (!isTenantManager(session.profile.role))
    return { error: "Hanya admin sekolah atau guru mandiri yang dapat mengubah identitas." };
  if (!session.profile.institution_id)
    return { error: "Akun belum terhubung ke institusi." };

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
  const { data: rosterAll, error: rosterErr } = await selectAllRows<{ id: string; nama: string; kelas: string }>(
    (f, t) => supabase.from("student_roster").select("id, nama, kelas").order("id").range(f, t)
  );

  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE) return { classes: [], students: [], supported: false };
    console.error("Gagal memuat roster untuk rapor:", rosterErr);
    return { classes: [], students: [], supported: true };
  }

  const classes = Array.from(new Set((rosterAll ?? []).map((r) => r.kelas))).sort((a, b) =>
    a.localeCompare(b, "id")
  );

  if (!kelas) return { classes, students: [], supported: true };

  const allKelas = kelas === ALL_KELAS;
  const rosterInClass = (rosterAll ?? [])
    .filter((r) => allKelas || r.kelas.toLowerCase() === kelas.toLowerCase())
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id") || a.nama.localeCompare(b.nama, "id"));
  const rosterIds = rosterInClass.map((r) => r.id);
  if (rosterIds.length === 0) return { classes, students: [], supported: true };

  // Status profil & entry (jika tabel rapor belum ada, anggap kosong — panel
  // tetap render, semua berstatus "belum"). Paginasi: mode "Semua kelas" bisa
  // melebihi 1000 baris.
  const [profilesRes, entriesRes] = await Promise.all([
    selectAllRows<{ roster_id: string }>((f, t) => supabase.from("rapor_student_profile").select("roster_id").in("roster_id", rosterIds).order("roster_id").range(f, t)),
    selectAllRows<{ roster_id: string }>((f, t) => supabase.from("rapor_entry").select("roster_id").eq("semester", semester).in("roster_id", rosterIds).order("roster_id").range(f, t)),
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

// ───────────────────────── Identitas Siswa ─────────────────────────

export interface RaporStudentProfileResult {
  ok: boolean;
  error?: string;
  profile?: RaporStudentProfile | null;
  nama?: string;
  kelas?: string;
}

/** Ambil identitas satu siswa (untuk form edit). */
export async function getRaporStudentProfile(
  rosterId: string
): Promise<RaporStudentProfileResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return { ok: false, error: "Akses ditolak" };

  const supabase = await createClient();
  const { data: roster } = await supabase
    .from("student_roster")
    .select("id, nama, kelas, institution_id")
    .eq("id", rosterId)
    .maybeSingle();
  if (!roster || roster.institution_id !== session.profile.institution_id)
    return { ok: false, error: "Siswa tidak ditemukan." };

  const { data: profile, error } = await supabase
    .from("rapor_student_profile")
    .select("*")
    .eq("roster_id", rosterId)
    .maybeSingle();
  if (error && error.code !== MISSING_TABLE_CODE)
    console.error("Gagal memuat identitas siswa:", error);

  return {
    ok: true,
    profile: (profile as RaporStudentProfile) ?? null,
    nama: roster.nama,
    kelas: roster.kelas,
  };
}

/** Simpan/lengkapi identitas satu siswa. */
export async function upsertRaporStudentProfile(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const limits = await getLimitsFor(session.profile.institution_id);
  if (!limits.canRoster) return { error: RAPOR_PLAN_HINT };

  const rosterId = String(formData.get("roster_id") ?? "").trim();
  if (!rosterId) return { error: "Siswa tidak valid" };

  const supabase = await createClient();
  const { data: roster } = await supabase
    .from("student_roster")
    .select("id, institution_id")
    .eq("id", rosterId)
    .maybeSingle();
  if (!roster || roster.institution_id !== session.profile.institution_id)
    return { error: "Siswa tidak ditemukan di sekolah ini." };

  const row: Record<string, unknown> = {
    institution_id: session.profile.institution_id,
    roster_id: rosterId,
    updated_by: session.user.id,
    updated_at: new Date().toISOString(),
  };
  for (const f of STUDENT_IDENTITY_FIELDS) {
    const raw = String(formData.get(f.key) ?? "").trim();
    row[f.key] = f.type === "date" ? toIsoDate(raw) : raw || null;
  }
  const foto = String(formData.get("foto_url") ?? "").trim();
  row.foto_url = foto || null;

  const { error } = await supabase
    .from("rapor_student_profile")
    .upsert(row, { onConflict: "roster_id" });
  if (error) {
    if (error.code === MISSING_TABLE_CODE) return { error: RAPOR_MIGRATION_HINT };
    console.error("Gagal menyimpan identitas siswa:", error);
    return { error: "Gagal menyimpan identitas siswa" };
  }

  revalidatePath("/admin/rapor");
  revalidatePath("/teacher/rapor");
  return { ok: true };
}

/** Impor identitas siswa massal dari Excel (.xlsx) sesuai template. */
export async function importRaporExcel(
  formData: FormData
): Promise<{ ok?: boolean; added?: number; updated?: number; skipped?: number; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const limits = await getLimitsFor(session.profile.institution_id);
  if (!limits.canRoster) return { error: RAPOR_PLAN_HINT };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "File Excel tidak ditemukan" };
  if (file.size > 5 * 1024 * 1024) return { error: "Ukuran file maksimal 5MB" };

  const institutionId = session.profile.institution_id;

  // 1) Baca & parse Excel
  let rows: Record<string, string>[];
  try {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) return { error: "Sheet tidak ditemukan dalam file" };

    const colByKey = new Map<string, number>();
    ws.getRow(1).eachCell((cell, col) => {
      const h = cellText(cell.value).toLowerCase();
      const match = RAPOR_IMPORT_COLUMNS.find((c) => c.header.toLowerCase() === h);
      if (match) colByKey.set(match.key, col);
    });
    if (!colByKey.has("nama") || !colByKey.has("kelas"))
      return { error: "Header 'Kelas' dan 'Nama' wajib ada di baris pertama. Unduh templatenya." };

    rows = [];
    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const rec: Record<string, string> = {};
      for (const [key, col] of colByKey) {
        const val = row.getCell(col).value;
        rec[key] = DATE_KEYS.has(key) ? toIsoDate(val) ?? "" : cellText(val);
      }
      if ((rec.nama ?? "").trim() && (rec.kelas ?? "").trim()) rows.push(rec);
    }
  } catch (e) {
    console.error("Gagal membaca Excel rapor:", e);
    return { error: "Gagal membaca file. Pastikan format .xlsx sesuai template." };
  }

  if (rows.length === 0) return { error: "Tidak ada baris valid (Kelas & Nama wajib terisi)." };
  if (rows.length > 2000) return { error: "Maksimal 2000 baris per impor." };

  const supabase = await createClient();

  // 2) Peta roster yang sudah ada
  const { data: rosterAll, error: rosterErr } = await supabase
    .from("student_roster")
    .select("id, nama, kelas");
  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE)
      return { error: "Roster belum aktif. Jalankan migrasi roster terlebih dahulu." };
    console.error("Gagal membaca roster (impor rapor):", rosterErr);
    return { error: "Gagal membaca roster" };
  }
  const keyOf = (kelas: string, nama: string) =>
    `${kelas.trim().toLowerCase()}|||${normalizeRosterName(nama)}`;
  const rosterMap = new Map<string, string>();
  for (const r of rosterAll ?? []) rosterMap.set(keyOf(r.kelas, r.nama), r.id);

  // 3) Profil yang sudah ada (untuk bedakan tambah vs perbarui)
  const { data: existingProfiles } = await supabase
    .from("rapor_student_profile")
    .select("roster_id");
  const hadProfile = new Set((existingProfiles ?? []).map((p) => p.roster_id));

  // 4) Bangun baris upsert (buat roster bila nama belum ada)
  let added = 0;
  let updated = 0;
  let skipped = 0;
  const now = new Date().toISOString();
  const toUpsert: Record<string, unknown>[] = [];

  for (const rec of rows) {
    const kelas = cleanRosterName(rec.kelas);
    const nama = cleanRosterName(rec.nama);
    let rid = rosterMap.get(keyOf(kelas, nama));
    if (!rid) {
      const { data: ins, error: insErr } = await supabase
        .from("student_roster")
        .insert({ institution_id: institutionId, kelas, nama, created_by: session.user.id })
        .select("id")
        .single();
      if (insErr || !ins) {
        skipped++;
        continue;
      }
      rid = ins.id as string;
      rosterMap.set(keyOf(kelas, nama), rid);
    }

    const row: Record<string, unknown> = {
      institution_id: institutionId,
      roster_id: rid,
      updated_by: session.user.id,
      updated_at: now,
    };
    for (const f of STUDENT_IDENTITY_FIELDS) {
      const v = rec[f.key] ?? "";
      row[f.key] = f.type === "date" ? toIsoDate(v) : v.trim() || null;
    }
    toUpsert.push(row);
    if (hadProfile.has(rid)) updated++;
    else added++;
  }

  if (toUpsert.length > 0) {
    const { error: upErr } = await supabase
      .from("rapor_student_profile")
      .upsert(toUpsert, { onConflict: "roster_id" });
    if (upErr) {
      if (upErr.code === MISSING_TABLE_CODE) return { error: RAPOR_MIGRATION_HINT };
      console.error("Gagal menyimpan identitas (impor):", upErr);
      return { error: "Gagal menyimpan data hasil impor" };
    }
  }

  revalidatePath("/admin/rapor");
  revalidatePath("/teacher/rapor");
  return { ok: true, added, updated, skipped };
}

// ───────────────────────── Isi Rapor (per semester) ─────────────────────────

const ENTRY_TEXT_FIELDS = [
  "akademik_keputusan",
  "akademik_catatan_tambahan",
  "akademik_catatan_wali_kelas",
  "wali_kelas_nama",
  "keasramaan_catatan",
  "wali_asuh_nama",
  "wali_asrama_nama",
] as const;

const VALID_PREDIKAT = new Set<string>(PREDIKAT_OPTIONS);

function parseIndikator(raw: string): RaporIndikatorNilai[] {
  let arr: unknown;
  try {
    arr = JSON.parse(raw || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((x) => x && typeof x === "object")
    .map((x) => {
      const o = x as Record<string, unknown>;
      const predikat = String(o.predikat ?? "").toUpperCase();
      return {
        indikator: String(o.indikator ?? "").slice(0, 200),
        predikat: VALID_PREDIKAT.has(predikat) ? (predikat as Predikat) : "",
        deskripsi: String(o.deskripsi ?? "").slice(0, 2000),
      };
    });
}

function parseNilai(raw: string): RaporNilai[] {
  let arr: unknown;
  try {
    arr = JSON.parse(raw || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((x) => x && typeof x === "object")
    .map((x) => {
      const o = x as Record<string, unknown>;
      return {
        mapel: String(o.mapel ?? "").slice(0, 200),
        nilai: String(o.nilai ?? "").slice(0, 50),
        deskripsi: String(o.deskripsi ?? "").slice(0, 2000),
      };
    })
    // Buang baris yang benar-benar kosong (tanpa mapel & nilai).
    .filter((r) => r.mapel.trim() || r.nilai.trim());
}

export interface RaporEntryResult {
  ok: boolean;
  error?: string;
  entry?: RaporEntry | null;
  nama?: string;
  kelas?: string;
}

/** Ambil isi rapor satu siswa untuk satu semester (untuk form edit). */
export async function getRaporEntry(
  rosterId: string,
  semester: string
): Promise<RaporEntryResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return { ok: false, error: "Akses ditolak" };

  const supabase = await createClient();
  const { data: roster } = await supabase
    .from("student_roster")
    .select("id, nama, kelas, institution_id")
    .eq("id", rosterId)
    .maybeSingle();
  if (!roster || roster.institution_id !== session.profile.institution_id)
    return { ok: false, error: "Siswa tidak ditemukan." };

  const { data: entry, error } = await supabase
    .from("rapor_entry")
    .select("*")
    .eq("roster_id", rosterId)
    .eq("semester", semester)
    .maybeSingle();
  if (error && error.code !== MISSING_TABLE_CODE)
    console.error("Gagal memuat isi rapor:", error);

  return {
    ok: true,
    entry: (entry as RaporEntry) ?? null,
    nama: roster.nama,
    kelas: roster.kelas,
  };
}

/** Simpan isi rapor (akademik + keasramaan) satu siswa untuk satu semester. */
export async function upsertRaporEntry(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };

  const limits = await getLimitsFor(session.profile.institution_id);
  if (!limits.canRoster) return { error: RAPOR_PLAN_HINT };

  const rosterId = String(formData.get("roster_id") ?? "").trim();
  const semester = String(formData.get("semester") ?? "").trim();
  if (!rosterId || !semester) return { error: "Siswa / semester tidak valid" };

  const supabase = await createClient();
  const { data: roster } = await supabase
    .from("student_roster")
    .select("id, institution_id")
    .eq("id", rosterId)
    .maybeSingle();
  if (!roster || roster.institution_id !== session.profile.institution_id)
    return { error: "Siswa tidak ditemukan di sekolah ini." };

  const row: Record<string, unknown> = {
    institution_id: session.profile.institution_id,
    roster_id: rosterId,
    semester,
    akademik_nilai: parseNilai(String(formData.get("akademik_nilai") ?? "")),
    keasramaan_indikator: parseIndikator(String(formData.get("keasramaan_indikator") ?? "")),
    updated_by: session.user.id,
    updated_at: new Date().toISOString(),
  };
  for (const key of ENTRY_TEXT_FIELDS) {
    const v = String(formData.get(key) ?? "").trim();
    row[key] = v || null;
  }

  const { error } = await supabase
    .from("rapor_entry")
    .upsert(row, { onConflict: "roster_id,semester" });
  if (error) {
    if (error.code === MISSING_TABLE_CODE) return { error: RAPOR_MIGRATION_HINT };
    console.error("Gagal menyimpan isi rapor:", error);
    return { error: "Gagal menyimpan isi rapor" };
  }

  revalidatePath("/admin/rapor");
  revalidatePath("/teacher/rapor");
  return { ok: true };
}
