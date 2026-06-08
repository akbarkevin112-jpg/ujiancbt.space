"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { normalizeRosterName } from "@/lib/roster";
import { selectAllRows } from "@/lib/supabase/select-all";
import { resolveRefId } from "@/lib/rapor/resolve-ref";
import { PENILAIAN_BY_KEY, ALL_KELAS, type PenilaianKategori } from "@/lib/rapor/penilaian-config";
import type { PenilaianReferences } from "@/types";

const MISSING_TABLE_CODE = "42P01";
const PLAN_HINT = "Panel rapor tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.";

// ───────────────────────── Helpers ─────────────────────────

function cellStr(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.text === "string") return o.text.trim();
    if (Array.isArray(o.richText)) return (o.richText as Array<{ text?: string }>).map((x) => x.text ?? "").join("").trim();
    if ("result" in o) return String(o.result ?? "").trim();
  }
  return String(v).trim();
}
function toIntOrNull(v: unknown): number | null {
  const s = cellStr(v);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
function toIsoDate(v: unknown): string | null {
  if (v == null) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

// ───────────────────────── Referensi ─────────────────────────

export async function getReferences(): Promise<PenilaianReferences> {
  const empty: PenilaianReferences = {
    mapel: [], nonakademik: [], kokuri: [], ekskul: [], predikat: [], prestasiJenis: [], prestasiTingkat: [],
  };
  const supabase = await createClient();
  try {
    const [mapel, nonak, kokuri, ekskul, predikat, pj, pt] = await Promise.all([
      supabase.from("ref_mapel").select("id, nama").order("id"),
      supabase.from("ref_nonakademik").select("id, grup, detail").order("id"),
      supabase.from("ref_kokuri").select("id, nama").order("id"),
      supabase.from("ref_ekskul").select("id, nama").order("id"),
      supabase.from("ref_predikat").select("id, nama").order("id"),
      supabase.from("ref_prestasi_jenis").select("id, nama").order("id"),
      supabase.from("ref_prestasi_tingkat").select("id, nama").order("id"),
    ]);
    return {
      mapel: mapel.data ?? [],
      nonakademik: nonak.data ?? [],
      kokuri: kokuri.data ?? [],
      ekskul: ekskul.data ?? [],
      predikat: predikat.data ?? [],
      prestasiJenis: pj.data ?? [],
      prestasiTingkat: pt.data ?? [],
    };
  } catch {
    return empty;
  }
}

// ───────────────────────── Baca data per kategori ─────────────────────────

export interface PenilaianStudentRow {
  roster_id: string;
  nama: string;
  /** Kelas (ditampilkan saat mode "Semua kelas"). */
  kelas?: string;
  /** Jumlah entri / item terisi. */
  count: number;
  /** Ringkasan teks tiap entri (kategori "rows"). */
  items: string[];
  /** Info tambahan (mis. status kenaikan untuk keputusan). */
  extra?: string;
}

export interface PenilaianResult {
  classes: string[];
  students: PenilaianStudentRow[];
  supported: boolean;
}

export async function getPenilaian(
  kategori: PenilaianKategori,
  kelas: string,
  semester: string
): Promise<PenilaianResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return { classes: [], students: [], supported: true };
  const cfg = PENILAIAN_BY_KEY[kategori];
  const supabase = await createClient();

  const { data: rosterAll, error: rosterErr } = await selectAllRows<{ id: string; nama: string; kelas: string }>(
    (f, t) => supabase.from("student_roster").select("id, nama, kelas").order("id").range(f, t)
  );
  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE) return { classes: [], students: [], supported: false };
    return { classes: [], students: [], supported: true };
  }
  const classes = Array.from(new Set((rosterAll ?? []).map((r) => r.kelas))).sort((a, b) => a.localeCompare(b, "id"));
  if (!kelas) return { classes, students: [], supported: true };

  const allKelas = kelas === ALL_KELAS;
  const rosterInClass = (rosterAll ?? [])
    .filter((r) => allKelas || r.kelas.toLowerCase() === kelas.toLowerCase())
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id") || a.nama.localeCompare(b.nama, "id"));
  const rosterIds = rosterInClass.map((r) => r.id);
  if (rosterIds.length === 0) return { classes, students: [], supported: true };

  const byRoster = new Map<string, PenilaianStudentRow>();
  for (const r of rosterInClass) byRoster.set(r.id, { roster_id: r.id, nama: r.nama, kelas: r.kelas, count: 0, items: [] });

  if (cfg.shape === "wide" || cfg.shape === "rows") {
    const { data } = await selectAllRows<{ roster_id: string; ref_id: number | null; nilai: string | null; deskripsi: string | null; predikat_id: number | null; tingkat_id: number | null; keterangan: string | null }>(
      (f, t) =>
        supabase
          .from("rapor_penilaian")
          .select("roster_id, ref_id, nilai, deskripsi, predikat_id, tingkat_id, keterangan")
          .eq("kategori", kategori)
          .eq("semester", semester)
          .in("roster_id", rosterIds)
          .order("id")
          .range(f, t)
    );

    if (cfg.shape === "rows") {
      const refs = await getReferences();
      const mainMap = new Map(
        (cfg.refKind === "kokuri" ? refs.kokuri : cfg.refKind === "ekskul" ? refs.ekskul : refs.prestasiJenis).map((x) => [x.id, x.nama])
      );
      const predMap = new Map(refs.predikat.map((x) => [x.id, x.nama]));
      const tingkatMap = new Map(refs.prestasiTingkat.map((x) => [x.id, x.nama]));
      for (const row of data ?? []) {
        const s = byRoster.get(row.roster_id);
        if (!s) continue;
        const nama = (row.ref_id != null && mainMap.get(row.ref_id)) || "—";
        const parts = [nama];
        if (row.predikat_id != null && predMap.get(row.predikat_id)) parts.push(`(${predMap.get(row.predikat_id)})`);
        if (row.tingkat_id != null && tingkatMap.get(row.tingkat_id)) parts.push(`— ${tingkatMap.get(row.tingkat_id)}`);
        if (row.keterangan) parts.push(`· ${row.keterangan}`);
        s.items.push(parts.join(" "));
        s.count += 1;
      }
    } else {
      for (const row of data ?? []) {
        const s = byRoster.get(row.roster_id);
        if (s) s.count += 1;
      }
    }
  } else if (cfg.shape === "absensi") {
    const { data } = await selectAllRows<{ roster_id: string; bulan: number }>(
      (f, t) => supabase.from("rapor_absensi").select("roster_id, bulan").eq("semester", semester).in("roster_id", rosterIds).order("id").range(f, t)
    );
    for (const row of data ?? []) {
      const s = byRoster.get(row.roster_id);
      if (s) s.count += 1;
    }
  } else if (cfg.shape === "keputusan") {
    const { data } = await selectAllRows<{ roster_id: string; status_kenaikan: string | null }>(
      (f, t) => supabase.from("rapor_keputusan").select("roster_id, status_kenaikan").eq("semester", semester).in("roster_id", rosterIds).order("id").range(f, t)
    );
    for (const row of data ?? []) {
      const s = byRoster.get(row.roster_id);
      if (s) {
        s.count = 1;
        s.extra = row.status_kenaikan ?? "";
      }
    }
  }

  return { classes, students: Array.from(byRoster.values()), supported: true };
}

// ───────────────────────── Ringkasan menyeluruh ─────────────────────────

export interface RaporOverviewRow {
  roster_id: string;
  nama: string;
  kelas: string;
  identitas: boolean;
  akademik: number;
  nonakademik: number;
  kokuri: number;
  ekskul: number;
  prestasi: number;
  absensi: number;
  keputusan: boolean;
}

export interface RaporOverviewResult {
  classes: string[];
  students: RaporOverviewRow[];
  supported: boolean;
}

/**
 * Ringkasan kelengkapan rapor lintas-kategori untuk SEMUA siswa (atau 1 kelas).
 * Dipakai tab "Ringkasan": matriks siswa × 8 kategori. kelas="" / "*" = semua.
 */
export async function getRaporOverview(semester: string, kelas: string): Promise<RaporOverviewResult> {
  const session = await getActiveUser();
  if (!session?.profile.institution_id) return { classes: [], students: [], supported: true };
  const supabase = await createClient();

  const { data: rosterAll, error: rosterErr } = await selectAllRows<{ id: string; nama: string; kelas: string }>(
    (f, t) => supabase.from("student_roster").select("id, nama, kelas").order("id").range(f, t)
  );
  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE) return { classes: [], students: [], supported: false };
    return { classes: [], students: [], supported: true };
  }
  const classes = Array.from(new Set((rosterAll ?? []).map((r) => r.kelas))).sort((a, b) => a.localeCompare(b, "id"));

  const all = !kelas || kelas === ALL_KELAS;
  const roster = (rosterAll ?? [])
    .filter((r) => all || r.kelas.toLowerCase() === kelas.toLowerCase())
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id") || a.nama.localeCompare(b.nama, "id"));
  const rosterIds = roster.map((r) => r.id);
  if (rosterIds.length === 0) return { classes, students: [], supported: true };

  const [profs, pen, abs, kep] = await Promise.all([
    selectAllRows<{ roster_id: string }>((f, t) => supabase.from("rapor_student_profile").select("roster_id").in("roster_id", rosterIds).order("roster_id").range(f, t)),
    selectAllRows<{ roster_id: string; kategori: string }>((f, t) => supabase.from("rapor_penilaian").select("roster_id, kategori").eq("semester", semester).in("roster_id", rosterIds).order("id").range(f, t)),
    selectAllRows<{ roster_id: string }>((f, t) => supabase.from("rapor_absensi").select("roster_id").eq("semester", semester).in("roster_id", rosterIds).order("id").range(f, t)),
    selectAllRows<{ roster_id: string }>((f, t) => supabase.from("rapor_keputusan").select("roster_id").eq("semester", semester).in("roster_id", rosterIds).order("id").range(f, t)),
  ]);

  const hasProfile = new Set((profs.data ?? []).map((p) => p.roster_id));
  const penCount = new Map<string, Record<string, number>>();
  for (const r of pen.data ?? []) {
    const m = penCount.get(r.roster_id) ?? {};
    m[r.kategori] = (m[r.kategori] ?? 0) + 1;
    penCount.set(r.roster_id, m);
  }
  const absCount = new Map<string, number>();
  for (const a of abs.data ?? []) absCount.set(a.roster_id, (absCount.get(a.roster_id) ?? 0) + 1);
  const hasKep = new Set((kep.data ?? []).map((k) => k.roster_id));

  const students: RaporOverviewRow[] = roster.map((r) => {
    const m = penCount.get(r.id) ?? {};
    return {
      roster_id: r.id,
      nama: r.nama,
      kelas: r.kelas,
      identitas: hasProfile.has(r.id),
      akademik: m.akademik ?? 0,
      nonakademik: m.nonakademik ?? 0,
      kokuri: m.kokuri ?? 0,
      ekskul: m.ekskul ?? 0,
      prestasi: m.prestasi ?? 0,
      absensi: absCount.get(r.id) ?? 0,
      keputusan: hasKep.has(r.id),
    };
  });
  return { classes, students, supported: true };
}

// ───────────────────────── Impor Excel ─────────────────────────

export interface ImportPenilaianResult {
  ok?: boolean;
  matched?: number;
  rows?: number;
  skipped?: number;
  /** Nama siswa di file yang TIDAK cocok dengan roster (sampel, utk diagnosa). */
  skippedNames?: string[];
  error?: string;
}

export async function importPenilaianExcel(
  kategori: PenilaianKategori,
  formData: FormData
): Promise<ImportPenilaianResult> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!session.profile.institution_id) return { error: "Akun belum terhubung ke sekolah." };
  const limits = await getLimitsFor(session.profile.institution_id);
  if (!limits.canRoster) return { error: PLAN_HINT };

  const cfg = PENILAIAN_BY_KEY[kategori];
  const semester = String(formData.get("semester") ?? "").trim();
  if (!semester) return { error: "Semester wajib dipilih." };
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "File Excel tidak ditemukan" };
  if (file.size > 8 * 1024 * 1024) return { error: "Ukuran file maksimal 8MB" };

  const institutionId = session.profile.institution_id;
  const supabase = await createClient();

  // Peta pencocokan siswa: nisn → roster_id (via profil), nama → roster_id (fallback).
  // Paginasi: roster bisa > 1000 baris (multi-kelas) → tanpa ini sebagian siswa
  // tak masuk peta & dilewati walau ada di file.
  const { data: rosterAll, error: rosterErr } = await selectAllRows<{ id: string; nama: string }>(
    (f, t) => supabase.from("student_roster").select("id, nama").order("id").range(f, t)
  );
  if (rosterErr) {
    if (rosterErr.code === MISSING_TABLE_CODE) return { error: "Roster belum aktif. Jalankan migrasi roster dulu." };
    return { error: "Gagal membaca roster" };
  }
  const byNama = new Map<string, string>();
  for (const r of rosterAll ?? []) byNama.set(normalizeRosterName(r.nama), r.id);
  const byNisn = new Map<string, string>();
  const { data: profs } = await selectAllRows<{ roster_id: string; nisn: string | null }>(
    (f, t) => supabase.from("rapor_student_profile").select("roster_id, nisn").order("roster_id").range(f, t)
  );
  for (const p of profs ?? []) if (p.nisn) byNisn.set(String(p.nisn).trim(), p.roster_id);

  const resolveRoster = (nisn: string, nama: string): string | null =>
    (nisn && byNisn.get(nisn.trim())) || byNama.get(normalizeRosterName(nama)) || null;

  // Parse Excel
  let ws;
  try {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    // Terima beragam nama sheet data: "Penilaian" (template asli), "Template",
    // atau sheet pertama. Sheet "Referensi" dilewati bila bukan satu-satunya.
    ws =
      wb.getWorksheet("Penilaian") ??
      wb.getWorksheet("Template") ??
      wb.worksheets.find((w) => w.name.toLowerCase() !== "referensi") ??
      wb.worksheets[0];
    if (!ws) return { error: "Sheet data tidak ditemukan dalam file." };
  } catch (e) {
    console.error("Gagal baca Excel penilaian:", e);
    return { error: "Gagal membaca file. Pastikan .xlsx sesuai template." };
  }

  // Map header → kolom
  const colByName = new Map<string, number>();
  const wideCols: { col: number; id: number; field: "nilai" | "deskripsi" }[] = [];
  ws.getRow(1).eachCell((cell, col) => {
    const h = cellStr(cell.value).toLowerCase();
    const m = h.match(/^(\d+)_(nilai|deskripsi)$/);
    if (m) wideCols.push({ col, id: Number(m[1]), field: m[2] as "nilai" | "deskripsi" });
    else colByName.set(h, col);
  });
  const get = (row: ReturnType<typeof ws.getRow>, name: string) => {
    const c = colByName.get(name);
    return c ? cellStr(row.getCell(c).value) : "";
  };
  const getRaw = (row: ReturnType<typeof ws.getRow>, name: string) => {
    const c = colByName.get(name);
    return c ? row.getCell(c).value : null;
  };
  if (!colByName.has("nama_siswa")) return { error: "Kolom 'nama_siswa' wajib ada (unduh template)." };

  const matched = new Set<string>();
  let skipped = 0;
  const skippedNames: string[] = [];
  const now = new Date().toISOString();

  try {
    if (cfg.shape === "wide" || cfg.shape === "rows") {
      const entries: Record<string, unknown>[] = [];

      // Kategori "rows" (kokuri/ekskul/prestasi): muat referensi agar kolom id
      // utama/predikat/tingkat bisa dicocokkan lewat ID *atau* NAMA, dan terima
      // beragam nama kolom (alias) — toleran terhadap variasi template buatan sekolah.
      type Cell = ReturnType<typeof ws.getRow>;
      let resolveMain: (row: Cell) => number | null = () => null;
      let resolvePredikat: (row: Cell) => number | null = () => null;
      let resolveTingkat: (row: Cell) => number | null = () => null;
      if (cfg.shape === "rows") {
        const refs = await getReferences();
        const mainRef = cfg.refKind === "kokuri" ? refs.kokuri : cfg.refKind === "ekskul" ? refs.ekskul : refs.prestasiJenis;
        const mainMap = new Map(mainRef.map((x) => [x.nama.trim().toLowerCase(), x.id]));
        const predMap = new Map(refs.predikat.map((x) => [x.nama.trim().toLowerCase(), x.id]));
        const tingkatMap = new Map(refs.prestasiTingkat.map((x) => [x.nama.trim().toLowerCase(), x.id]));
        const resolveBy = (row: Cell, cols: string[], nameToId: Map<string, number>): number | null =>
          resolveRefId(cols.map((c) => get(row, c)), nameToId);
        const mainCols = [cfg.idCol as string, ...(cfg.idAliases ?? [])];
        resolveMain = (row) => resolveBy(row, mainCols, mainMap);
        resolvePredikat = (row) => resolveBy(row, ["id_predikat", "predikat"], predMap);
        resolveTingkat = (row) => resolveBy(row, ["id_tingkat", "tingkat"], tingkatMap);
      }

      for (let r = 2; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const nama = get(row, "nama_siswa");
        const nisn = get(row, "nisn");
        if (!nama && !nisn) continue;
        const rid = resolveRoster(nisn, nama);
        if (!rid) { skipped++; if (skippedNames.length < 20) skippedNames.push(nama || nisn); continue; }
        matched.add(rid);
        if (cfg.shape === "wide") {
          const acc = new Map<number, { nilai: string; deskripsi: string }>();
          for (const wc of wideCols) {
            const val = cellStr(row.getCell(wc.col).value);
            if (!val) continue;
            const e = acc.get(wc.id) ?? { nilai: "", deskripsi: "" };
            e[wc.field] = val;
            acc.set(wc.id, e);
          }
          for (const [id, e] of acc) {
            entries.push({ institution_id: institutionId, roster_id: rid, semester, kategori, ref_id: id, nilai: e.nilai || null, deskripsi: e.deskripsi || null, updated_by: session.user.id, updated_at: now });
          }
        } else {
          const mainId = resolveMain(row);
          if (mainId == null) continue;
          entries.push({
            institution_id: institutionId, roster_id: rid, semester, kategori, ref_id: mainId,
            predikat_id: cfg.predikat ? resolvePredikat(row) : null,
            tingkat_id: cfg.tingkat ? resolveTingkat(row) : null,
            keterangan: cfg.keterangan ? get(row, "keterangan") || null : null,
            updated_by: session.user.id, updated_at: now,
          });
        }
      }
      // Hapus-ganti HANYA siswa yang benar-benar punya data baru (jangan wipe
      // data lama bila barisnya tak terbaca / kosong).
      const touched = new Set(entries.map((e) => e.roster_id as string));
      if (touched.size > 0) {
        await supabase.from("rapor_penilaian").delete().eq("kategori", kategori).eq("semester", semester).in("roster_id", Array.from(touched));
      }
      if (entries.length > 0) {
        const { error } = await supabase.from("rapor_penilaian").insert(entries);
        if (error) throw error;
      }
      revalidatePath("/admin/rapor");
      revalidatePath("/teacher/rapor");
      return { ok: true, matched: matched.size, rows: entries.length, skipped, skippedNames };
    }

    if (cfg.shape === "absensi") {
      const rows: Record<string, unknown>[] = [];
      for (let r = 2; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const nama = get(row, "nama_siswa");
        const nisn = get(row, "nisn");
        if (!nama && !nisn) continue;
        const rid = resolveRoster(nisn, nama);
        if (!rid) { skipped++; if (skippedNames.length < 20) skippedNames.push(nama || nisn); continue; }
        const bulan = toIntOrNull(getRaw(row, "id_bulan"));
        if (bulan == null) continue;
        matched.add(rid);
        rows.push({
          institution_id: institutionId, roster_id: rid, semester, bulan,
          hadir: toIntOrNull(getRaw(row, "hadir")), hadir_keterangan: get(row, "hadir_keterangan") || null,
          ijin: toIntOrNull(getRaw(row, "ijin")), ijin_keterangan: get(row, "ijin_keterangan") || null,
          sakit: toIntOrNull(getRaw(row, "sakit")), sakit_keterangan: get(row, "sakit_keterangan") || null,
          alpa: toIntOrNull(getRaw(row, "alpa")), alpa_keterangan: get(row, "alpa_keterangan") || null,
          updated_by: session.user.id, updated_at: now,
        });
      }
      if (rows.length > 0) {
        const { error } = await supabase.from("rapor_absensi").upsert(rows, { onConflict: "roster_id,semester,bulan" });
        if (error) throw error;
      }
      revalidatePath("/admin/rapor");
      revalidatePath("/teacher/rapor");
      return { ok: true, matched: matched.size, rows: rows.length, skipped, skippedNames };
    }

    // keputusan
    const rows: Record<string, unknown>[] = [];
    for (let r = 2; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const nama = get(row, "nama_siswa");
      const nisn = get(row, "nisn");
      if (!nama && !nisn) continue;
      const rid = resolveRoster(nisn, nama);
      if (!rid) { skipped++; continue; }
      matched.add(rid);
      rows.push({
        institution_id: institutionId, roster_id: rid, semester,
        tgl_terbit: toIsoDate(getRaw(row, "tgl_terbit")),
        catatan_wali_kelas: get(row, "catatan_wali_kelas") || null,
        catatan_tambahan: get(row, "catatan_tambahan") || null,
        nilai_rata_mapel: get(row, "nilai_rata_mapel") || null,
        nilai_indikator: get(row, "nilai_indikator") || null,
        nilai_ekskul: get(row, "nilai_ekskul") || null,
        nilai_absensi: get(row, "nilai_absensi") || null,
        total: get(row, "total") || null,
        status_kenaikan: get(row, "status_kenaikan") || null,
        updated_by: session.user.id, updated_at: now,
      });
    }
    if (rows.length > 0) {
      const { error } = await supabase.from("rapor_keputusan").upsert(rows, { onConflict: "roster_id,semester" });
      if (error) throw error;
    }
    revalidatePath("/admin/rapor");
    revalidatePath("/teacher/rapor");
    return { ok: true, matched: matched.size, rows: rows.length, skipped };
  } catch (e) {
    const err = e as { code?: string };
    if (err?.code === MISSING_TABLE_CODE)
      return { error: "Tabel penilaian belum ada. Jalankan migration_penilaian.sql dulu." };
    console.error("Gagal simpan impor penilaian:", e);
    return { error: "Gagal menyimpan data hasil impor." };
  }
}
