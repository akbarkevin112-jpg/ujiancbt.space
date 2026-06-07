import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth";
import { getLimitsFor } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";
import { RAPOR_IMPORT_COLUMNS, DEFAULT_SEMESTER } from "@/lib/rapor/constants";
import { buildRaporModel, type RaporReportType } from "@/lib/services/rapor-model";
import { PENILAIAN_BY_KEY, type PenilaianKategori } from "@/lib/rapor/penilaian-config";
import { getReferences } from "@/app/actions/penilaian";
import { buildPenilaianTemplate, buildPenilaianData, type ExportStudent } from "@/lib/services/penilaian-excel";
import type { RaporSchoolProfile, RaporStudentProfile, RaporEntry } from "@/types";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function sanitize(name: string) {
  return name.replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "").toLowerCase() || "rapor";
}

/**
 * Hanya izinkan gambar dari host Supabase project (tempat upload sah berada).
 * Mencegah SSRF: URL sembarang/internal yang tersimpan di foto_url/logo_url
 * tidak akan di-fetch server-side.
 */
function isAllowedImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const supa = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return !!supa.host && u.host === supa.host;
  } catch {
    return false;
  }
}

/** Unduh gambar foto → data URI base64; "" bila gagal (agar batch tak gagal total). */
async function inlineFoto(url: string): Promise<string> {
  if (!isAllowedImageUrl(url)) return "";
  try {
    // redirect:"error" → cegah bypass allowlist via 3xx ke host internal.
    const res = await fetch(url, { redirect: "error" });
    if (!res.ok) return "";
    const ct = res.headers.get("content-type") || "image/jpeg";
    if (!ct.startsWith("image/")) return "";
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 4 * 1024 * 1024) return "";
    return `data:${ct};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

/**
 * Endpoint unduh untuk fitur Rapor:
 * - `?template=identitas` → template Excel impor identitas siswa.
 * - `?type=akademik|keasramaan&semester=…&student=<roster_id>` → PDF 1 siswa.
 * - `?type=…&semester=…&kelas=<kelas>` → PDF gabungan satu kelas.
 */
export async function GET(request: Request) {
  const session = await getActiveUser();
  if (!session || !["admin", "teacher"].includes(session.profile.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);

  // ── Template Excel impor ──
  if (searchParams.get("template") === "identitas") {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Identitas Siswa");
    ws.columns = RAPOR_IMPORT_COLUMNS.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(16, c.header.length + 2),
    }));
    ws.getRow(1).font = { bold: true };
    ws.addRow({
      kelas: "X-1",
      nama: "Nama Contoh Siswa",
      nisn: "0000000000",
      tempat_lahir: "Bandung",
      tanggal_lahir: "2009-01-02",
      jenis_kelamin: "Laki-laki",
      agama: "Islam",
    });
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": 'attachment; filename="template-rapor-identitas.xlsx"',
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  }

  // ── Template penilaian (Excel) ──
  if (searchParams.get("template") === "penilaian") {
    const kategori = searchParams.get("kategori") as PenilaianKategori | null;
    if (!kategori || !PENILAIAN_BY_KEY[kategori]) {
      return NextResponse.json({ error: "Kategori tidak dikenali" }, { status: 400 });
    }
    const refs = await getReferences();
    const buf = await buildPenilaianTemplate(kategori, refs);
    return new NextResponse(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": `attachment; filename="template-penilaian-${kategori}.xlsx"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  }

  // ── Ekspor data penilaian (Excel) ──
  if (searchParams.get("data") === "penilaian") {
    const kategori = searchParams.get("kategori") as PenilaianKategori | null;
    const kelas = searchParams.get("kelas") || "";
    const semester = searchParams.get("semester") || DEFAULT_SEMESTER;
    const institutionId = session.profile.institution_id;
    if (!kategori || !PENILAIAN_BY_KEY[kategori]) {
      return NextResponse.json({ error: "Kategori tidak dikenali" }, { status: 400 });
    }
    if (!institutionId || !kelas) {
      return NextResponse.json({ error: "Pilih kelas terlebih dahulu." }, { status: 400 });
    }
    const supabase = await createClient();
    const { data: rosterRows } = await supabase
      .from("student_roster")
      .select("id, nama")
      .eq("institution_id", institutionId)
      .ilike("kelas", kelas)
      .order("nama", { ascending: true });
    const rosterIds = (rosterRows ?? []).map((r) => r.id);
    if (rosterIds.length === 0) {
      return NextResponse.json({ error: "Tidak ada siswa di kelas ini." }, { status: 404 });
    }
    const { data: profs } = await supabase
      .from("rapor_student_profile")
      .select("roster_id, nisn")
      .in("roster_id", rosterIds);
    const nisnByRoster = new Map((profs ?? []).map((p) => [p.roster_id, String(p.nisn ?? "")]));
    const students: ExportStudent[] = (rosterRows ?? []).map((r) => ({
      roster_id: r.id, nama: r.nama, nisn: nisnByRoster.get(r.id) ?? "",
    }));

    const cfg = PENILAIAN_BY_KEY[kategori];
    const table = cfg.shape === "absensi" ? "rapor_absensi" : cfg.shape === "keputusan" ? "rapor_keputusan" : "rapor_penilaian";
    let q = supabase.from(table).select("*").eq("semester", semester).in("roster_id", rosterIds);
    if (cfg.shape === "wide" || cfg.shape === "rows") q = q.eq("kategori", kategori);
    const { data: dataRows } = await q;

    const refs = await getReferences();
    const buf = await buildPenilaianData(kategori, refs, students, (dataRows ?? []) as Record<string, unknown>[]);
    const dateStr = new Date().toISOString().split("T")[0];
    return new NextResponse(buf as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": `attachment; filename="data-penilaian-${kategori}-${dateStr}.xlsx"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  }

  // ── PDF rapor ──
  const type = searchParams.get("type") as RaporReportType | null;
  if (type !== "akademik" && type !== "keasramaan") {
    return NextResponse.json({ error: "Parameter tidak dikenali" }, { status: 400 });
  }

  const institutionId = session.profile.institution_id;
  if (!institutionId) {
    return NextResponse.json({ error: "Akun belum terhubung ke sekolah." }, { status: 400 });
  }

  // Gating paket: ekspor PDF mulai paket Basic (konsisten dgn ekspor dokumen ujian).
  const limits = await getLimitsFor(institutionId);
  if (!limits.canExportDocs) {
    return NextResponse.json(
      { error: "Ekspor PDF rapor tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya." },
      { status: 403 }
    );
  }

  const semester = searchParams.get("semester") || DEFAULT_SEMESTER;
  const studentId = searchParams.get("student");
  const kelas = searchParams.get("kelas");

  const supabase = await createClient();

  // Identitas sekolah
  const [instRes, schoolRes] = await Promise.all([
    supabase.from("institutions").select("nama, logo_url").eq("id", institutionId).maybeSingle(),
    supabase.from("rapor_school_profile").select("*").eq("institution_id", institutionId).maybeSingle(),
  ]);
  const schoolName = (instRes.data?.nama as string) ?? "";
  const schoolProfile = (schoolRes.data as RaporSchoolProfile | null) ?? null;
  const schoolLogo = instRes.data?.logo_url ? await inlineFoto(instRes.data.logo_url as string) : "";

  // Daftar siswa target
  let rosterRows: { id: string; nama: string; kelas: string }[] = [];
  if (studentId) {
    const { data } = await supabase
      .from("student_roster")
      .select("id, nama, kelas, institution_id")
      .eq("id", studentId)
      .maybeSingle();
    if (!data || data.institution_id !== institutionId) {
      return NextResponse.json({ error: "Siswa tidak ditemukan." }, { status: 404 });
    }
    rosterRows = [{ id: data.id, nama: data.nama, kelas: data.kelas }];
  } else if (kelas) {
    const { data } = await supabase
      .from("student_roster")
      .select("id, nama, kelas")
      .eq("institution_id", institutionId)
      .ilike("kelas", kelas)
      .order("nama", { ascending: true });
    rosterRows = (data ?? []).map((r) => ({ id: r.id, nama: r.nama, kelas: r.kelas }));
  } else {
    return NextResponse.json({ error: "Pilih siswa atau kelas." }, { status: 400 });
  }

  if (rosterRows.length === 0) {
    return NextResponse.json({ error: "Tidak ada siswa untuk dicetak." }, { status: 404 });
  }

  const rosterIds = rosterRows.map((r) => r.id);
  const [profRes, entryRes] = await Promise.all([
    supabase.from("rapor_student_profile").select("*").in("roster_id", rosterIds),
    supabase.from("rapor_entry").select("*").eq("semester", semester).in("roster_id", rosterIds),
  ]);
  const profByRoster = new Map(
    (profRes.data ?? []).map((p) => [p.roster_id as string, p as RaporStudentProfile])
  );
  const entryByRoster = new Map(
    (entryRes.data ?? []).map((e) => [e.roster_id as string, e as RaporEntry])
  );

  const generatedAt = new Date().toISOString();
  const models = await Promise.all(
    rosterRows.map(async (r) => {
      const profile = profByRoster.get(r.id) ?? null;
      const fotoData = profile?.foto_url ? await inlineFoto(profile.foto_url) : "";
      const profileForModel = profile ? { ...profile, foto_url: fotoData } : null;
      return buildRaporModel({
        reportType: type,
        schoolName,
        schoolLogo,
        schoolProfile,
        roster: { nama: r.nama, kelas: r.kelas },
        profile: profileForModel,
        entry: entryByRoster.get(r.id) ?? null,
        semester,
        generatedAt,
      });
    })
  );

  try {
    const { generateRaporAkademikBuffer, generateRaporKeasramaanBuffer } = await import(
      "@/lib/services/rapor-pdf-service"
    );
    const compact = searchParams.get("padat") === "1";
    const buffer =
      type === "akademik"
        ? await generateRaporAkademikBuffer(models)
        : await generateRaporKeasramaanBuffer(models, { compact });

    const label = studentId ? rosterRows[0].nama : `kelas-${kelas}`;
    const filename = `rapor-${type}-${sanitize(label)}-${sanitize(semester)}.pdf`;
    const inline = searchParams.get("inline") === "1";

    return new NextResponse(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err) {
    console.error("Rapor PDF Error:", err);
    return NextResponse.json({ error: "Gagal membuat PDF rapor." }, { status: 500 });
  }
}
