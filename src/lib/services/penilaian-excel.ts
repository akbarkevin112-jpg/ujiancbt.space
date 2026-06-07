// Pembuat workbook Excel untuk fitur Penilaian rapor: template (mempertahankan
// format asli + sheet Referensi) dan ekspor data terisi. Memakai exceljs.

import ExcelJS from "exceljs";
import {
  PENILAIAN_BY_KEY,
  ABSENSI_COLUMNS,
  KEPUTUSAN_COLUMNS,
  BULAN,
  type PenilaianKategori,
} from "@/lib/rapor/penilaian-config";
import type { PenilaianReferences } from "@/types";

/** Header kolom sheet "Template" sesuai kategori (mempertahankan format asli). */
export function templateHeaders(kategori: PenilaianKategori, refs: PenilaianReferences): string[] {
  const cfg = PENILAIAN_BY_KEY[kategori];
  if (cfg.shape === "wide") {
    const items = kategori === "akademik" ? refs.mapel : refs.nonakademik;
    const dyn: string[] = [];
    for (const it of items) dyn.push(`${it.id}_nilai`, `${it.id}_deskripsi`);
    return ["nisn", "nik", "nama_siswa", ...dyn];
  }
  if (cfg.shape === "rows") {
    const cols = ["nisn", "nik", "nama_siswa", cfg.idCol!];
    if (cfg.predikat) cols.push("id_predikat");
    if (cfg.tingkat) cols.push("id_tingkat");
    if (cfg.keterangan) cols.push("keterangan");
    return cols;
  }
  if (cfg.shape === "absensi") return [...ABSENSI_COLUMNS];
  return [...KEPUTUSAN_COLUMNS];
}

function addRefSheets(wb: ExcelJS.Workbook, kategori: PenilaianKategori, refs: PenilaianReferences) {
  const sheet = (name: string, header: string[], rows: (string | number)[][]) => {
    const ws = wb.addWorksheet(name);
    ws.addRow(header);
    ws.getRow(1).font = { bold: true };
    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((c) => (c.width = 24));
  };
  switch (kategori) {
    case "akademik":
      sheet("Referensi Penilaian", ["id_nilai", "nama_mapel"], refs.mapel.map((m) => [m.id, m.nama]));
      break;
    case "nonakademik":
      sheet("Referensi Penilaian", ["id_nilai", "indikator_penilaian", "detail_indikator"], refs.nonakademik.map((n) => [n.id, n.grup, n.detail]));
      break;
    case "kokuri":
      sheet("Jenis Kokurikuler", ["id_kokuri", "jenis_kokurikuler"], refs.kokuri.map((k) => [k.id, k.nama]));
      sheet("Predikat", ["id_predikat", "predikat"], refs.predikat.map((p) => [p.id, p.nama]));
      break;
    case "ekskul":
      sheet("Jenis Ekskul", ["id_ekskul", "jenis_ekskul"], refs.ekskul.map((k) => [k.id, k.nama]));
      sheet("Predikat", ["id_predikat", "predikat"], refs.predikat.map((p) => [p.id, p.nama]));
      break;
    case "prestasi":
      sheet("Jenis Prestasi", ["id_prestasi", "jenis_prestasi"], refs.prestasiJenis.map((p) => [p.id, p.nama]));
      sheet("Tingkat Prestasi", ["id_tingkat", "tingkat_prestasi"], refs.prestasiTingkat.map((p) => [p.id, p.nama]));
      break;
    case "absensi":
      sheet("Bulan", ["id_bulan", "nama_bulan"], BULAN.map((b, i) => [i + 1, b]));
      break;
  }
}

export async function buildPenilaianTemplate(
  kategori: PenilaianKategori,
  refs: PenilaianReferences
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template");
  const headers = templateHeaders(kategori, refs);
  ws.addRow(headers);
  ws.getRow(1).font = { bold: true };
  ws.columns.forEach((c) => (c.width = 18));
  addRefSheets(wb, kategori, refs);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export interface ExportStudent {
  roster_id: string;
  nama: string;
  nisn: string;
}

/** Bangun workbook data terisi (format Template + sheet Referensi). */
export async function buildPenilaianData(
  kategori: PenilaianKategori,
  refs: PenilaianReferences,
  students: ExportStudent[],
  data: Record<string, unknown>[]
): Promise<Buffer> {
  const cfg = PENILAIAN_BY_KEY[kategori];
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template");
  const headers = templateHeaders(kategori, refs);
  ws.addRow(headers);
  ws.getRow(1).font = { bold: true };

  const byRoster = new Map(students.map((s) => [s.roster_id, s]));

  if (cfg.shape === "wide") {
    // Pivot entri → kolom <id>_nilai/<id>_deskripsi per siswa.
    const perStudent = new Map<string, Map<number, { nilai: string; deskripsi: string }>>();
    for (const d of data) {
      const rid = d.roster_id as string;
      const refId = d.ref_id as number;
      if (refId == null) continue;
      const m = perStudent.get(rid) ?? new Map();
      m.set(refId, { nilai: String(d.nilai ?? ""), deskripsi: String(d.deskripsi ?? "") });
      perStudent.set(rid, m);
    }
    for (const s of students) {
      const m = perStudent.get(s.roster_id);
      if (!m) continue;
      const row: (string | number)[] = [s.nisn, "", s.nama];
      for (let i = 3; i < headers.length; i++) {
        const h = headers[i];
        const mm = h.match(/^(\d+)_(nilai|deskripsi)$/);
        if (!mm) { row.push(""); continue; }
        const e = m.get(Number(mm[1]));
        row.push(e ? (mm[2] === "nilai" ? e.nilai : e.deskripsi) : "");
      }
      ws.addRow(row);
    }
  } else if (cfg.shape === "rows") {
    for (const d of data) {
      const s = byRoster.get(d.roster_id as string);
      if (!s) continue;
      const row: (string | number)[] = [s.nisn, "", s.nama, (d.ref_id as number) ?? ""];
      if (cfg.predikat) row.push((d.predikat_id as number) ?? "");
      if (cfg.tingkat) row.push((d.tingkat_id as number) ?? "");
      if (cfg.keterangan) row.push(String(d.keterangan ?? ""));
      ws.addRow(row);
    }
  } else if (cfg.shape === "absensi") {
    for (const d of data) {
      const s = byRoster.get(d.roster_id as string);
      if (!s) continue;
      ws.addRow([
        s.nisn, "", s.nama, (d.bulan as number) ?? "",
        (d.hadir as number) ?? "", String(d.hadir_keterangan ?? ""),
        (d.ijin as number) ?? "", String(d.ijin_keterangan ?? ""),
        (d.sakit as number) ?? "", String(d.sakit_keterangan ?? ""),
        (d.alpa as number) ?? "", String(d.alpa_keterangan ?? ""),
      ]);
    }
  } else {
    for (const d of data) {
      const s = byRoster.get(d.roster_id as string);
      if (!s) continue;
      ws.addRow([
        s.nisn, "", s.nama, String(d.tgl_terbit ?? ""), String(d.catatan_wali_kelas ?? ""),
        String(d.catatan_tambahan ?? ""), String(d.nilai_rata_mapel ?? ""), String(d.nilai_indikator ?? ""),
        String(d.nilai_ekskul ?? ""), String(d.nilai_absensi ?? ""), String(d.total ?? ""), String(d.status_kenaikan ?? ""),
      ]);
    }
  }

  ws.columns.forEach((c) => (c.width = 18));
  addRefSheets(wb, kategori, refs);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
