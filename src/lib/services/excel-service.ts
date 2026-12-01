import ExcelJS from "exceljs";
import { createServiceClient } from "@/lib/supabase/server";
import { LOGO_MARK_BASE64 } from "./logo-base64";
import {
  orderStudents,
  STUDENT_ORDER_LABELS,
  type OrderedStudent,
  type RosterEntry,
  type StudentOrderMode,
} from "@/lib/student-order";

/** Urutan siswa di ekspor: mode + roster sekolah (untuk nomor absen & siswa tidak ikut). */
export type StudentOrderOptions = { mode?: StudentOrderMode; roster?: RosterEntry[] };

export type ExportExam = {
  id: string;
  mapel: string;
  tipe_ujian: string;
  waktu_mulai?: string | null;
  waktu_selesai?: string | null;
  kkm?: number;
};

const DEFAULT_KKM = 75;

type ExportDetail = {
  question_id: string;
  question_order: number;
  is_correct: boolean;
  is_answered?: boolean;
  earned_bobot?: number;
  max_bobot?: number;
  student_option_id: string | null;
  /** Esai dijawab tetapi belum dinilai guru. */
  pending_grade?: boolean;
  /** Teks jawaban esai/isian (hanya terisi saat ekspor Excel). */
  jawaban_teks?: string | null;
  /** Jawaban terstruktur (menjodohkan/matriks/ganda kompleks), hanya saat ekspor Excel. */
  jawaban_json?: unknown;
};

export type ExportResult = {
  session_id: string;
  nama: string;
  kelas: string;
  status: string;
  waktu_login: string | null;
  waktu_selesai: string | null;
  durasi_menit: number | null;
  score: number | null;
  benar: number;
  salah: number;
  kosong: number;
  has_pending_essay: boolean;
  infraction_count: number;
  details: ExportDetail[];
};

export type QuestionRow = {
  id: string;
  teks_soal: string | null;
  order_num: number;
  bobot: number;
  jenis_soal: string | null;
};

export type OptionRow = {
  id?: string;
  question_id: string;
  teks_pilihan: string | null;
  is_correct: boolean;
  created_at?: string | null;
};

const THEME = {
  navy: "FF1E293B", // slate-800 — bar judul (lebih lembut dari hitam pekat)
  navy2: "FF334155", // slate-700 — baris header
  blue: "FF2563EB",
  cyan: "FF0891B2",
  green: "FF047857", // emerald-700
  greenBg: "FFE8F6EF", // hijau pastel kalem
  red: "FFB91C1C", // red-700 (tidak menyala)
  redBg: "FFFCECEC", // merah muda kalem
  amber: "FFB45309",
  amberBg: "FFFBF1DD", // amber kalem
  slateText: "FF334155",
  muted: "FF64748B",
  border: "FFE2E8F0", // slate-200 — garis tipis
  lightBlue: "FFEFF4FF",
  lightSlate: "FFF8FAFC", // zebra
  white: "FFFFFFFF",
};

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: THEME.border } },
  left: { style: "thin", color: { argb: THEME.border } },
  bottom: { style: "thin", color: { argb: THEME.border } },
  right: { style: "thin", color: { argb: THEME.border } },
};

function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max = 90) {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

function getScore(result: ExportResult) {
  return typeof result.score === "number" ? result.score : null;
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    login: "Login",
    in_progress: "Mengerjakan",
    submitted: "Dikumpulkan",
    time_expired: "Waktu Habis",
    // Keluar SEB (selesai lalu keluar) diperlakukan sebagai "Dikumpulkan".
    exit_verified: "Dikumpulkan",
  };
  return labels[status] ?? status;
}

function isFinalStatus(status: string) {
  return ["submitted", "time_expired", "exit_verified"].includes(status);
}

function getClassGroup(kelas: string) {
  return kelas?.trim() || "Tanpa Kelas";
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function scoreTone(score: number | null, kkm: number) {
  if (score === null) return { fg: THEME.amber, bg: THEME.amberBg };
  if (score >= kkm) return { fg: THEME.green, bg: THEME.greenBg };
  return { fg: THEME.red, bg: THEME.redBg };
}

/** Tuntas bila skor >= KKM. null (belum dinilai) bukan tuntas maupun remedial. */
function isTuntas(score: number | null, kkm: number) {
  return score !== null && score >= kkm;
}

function getReviewReasons(result: ExportResult, kkm: number) {
  const reasons: string[] = [];
  if (!isFinalStatus(result.status)) reasons.push("Belum final");
  if (result.has_pending_essay) reasons.push("Essay belum dikoreksi");
  if ((result.infraction_count || 0) > 0) reasons.push(`${result.infraction_count} pelanggaran`);
  const score = getScore(result);
  if (score !== null && score < kkm) reasons.push(`Skor di bawah KKM (${kkm})`);
  return reasons;
}

function csvSafe(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  const trimmed = text.trimStart();
  const protectedText = /^[=+\-@]/.test(trimmed) ? `'${text}` : text;
  return `"${protectedText.replace(/"/g, '""')}"`;
}

function ketuntasanLabel(score: number | null, kkm: number) {
  if (score === null) return "Belum dinilai";
  return score >= kkm ? "Tuntas" : "Remedial";
}

function toCsv(rows: OrderedStudent<ExportResult>[], kkm: number) {
  const headers = [
    "No",
    "No Absen",
    "Nama",
    "Kelas",
    "Status",
    "Waktu Login",
    "Waktu Selesai",
    "Durasi Menit",
    "Benar",
    "Salah",
    "Kosong",
    "Pelanggaran",
    "Skor",
    "Keterangan",
    "Catatan",
  ];

  const body = rows.map((row, index) => {
    const result = row.result;
    if (!result) {
      return [index + 1, row.noAbsen ?? "", row.nama, row.kelas, "Tidak ikut", "", "", "", "", "", "", "", "", "Tidak ikut", ""];
    }
    return [
      index + 1,
      row.noAbsen ?? "",
      result.nama,
      result.kelas,
      getStatusLabel(result.status),
      result.waktu_login ? new Date(result.waktu_login).toLocaleString("id-ID") : "",
      result.waktu_selesai ? new Date(result.waktu_selesai).toLocaleString("id-ID") : "",
      result.durasi_menit ?? "",
      result.benar,
      result.salah,
      result.kosong,
      result.infraction_count || 0,
      result.score ?? "",
      ketuntasanLabel(result.score, kkm),
      getReviewReasons(result, kkm).join("; "),
    ];
  });

  return [
    headers.map(csvSafe).join(","),
    ...body.map((row) => row.map(csvSafe).join(",")),
  ].join("\r\n");
}

function styleTitle(cell: ExcelJS.Cell, title: string) {
  cell.value = title;
  cell.font = { name: "Arial", size: 18, bold: true, color: { argb: THEME.white } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.navy } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
}

function styleSectionHeader(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.navy2 } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = thinBorder;
  });
}

function styleBodyRow(row: ExcelJS.Row, even: boolean) {
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Arial", size: 10, color: { argb: THEME.slateText } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: even ? THEME.lightSlate : THEME.white },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = thinBorder;
  });
}

function styleScoreCell(cell: ExcelJS.Cell, score: number | null, kkm: number) {
  const tone = scoreTone(score, kkm);
  cell.font = { name: "Arial", size: 10, bold: true, color: { argb: tone.fg } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: tone.bg } };
  cell.numFmt = "General"; // skor 2 desimal (82.5) tanpa dibulatkan
}

function addKpiCard(
  sheet: ExcelJS.Worksheet,
  range: string,
  label: string,
  value: string | number,
  color: string
) {
  sheet.mergeCells(range);
  const cell = sheet.getCell(range.split(":")[0]);
  cell.value = `${label}\n${value}`;
  cell.font = { name: "Arial", size: 12, bold: true, color: { argb: color } };
  cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.lightSlate } };
  cell.border = {
    top: { style: "medium", color: { argb: color } },
    left: { style: "thin", color: { argb: THEME.border } },
    bottom: { style: "thin", color: { argb: THEME.border } },
    right: { style: "thin", color: { argb: THEME.border } },
  };
}

function setWorkbookDefaults(workbook: ExcelJS.Workbook) {
  workbook.creator = "Ujian CBT";
  workbook.subject = "Rekap hasil ujian";
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;
}

function buildClassSummaries(results: ExportResult[], kkm: number) {
  const groups = new Map<string, ExportResult[]>();
  for (const result of results) {
    const key = getClassGroup(result.kelas);
    const list = groups.get(key) ?? [];
    list.push(result);
    groups.set(key, list);
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b, "id-ID", { numeric: true }))
    .map(([kelas, rows]) => {
      const scores = rows.map(getScore).filter((score): score is number => score !== null);
      const finalCount = rows.filter((row) => isFinalStatus(row.status)).length;
      const passCount = scores.filter((score) => score >= kkm).length;
      return {
        kelas,
        peserta: rows.length,
        selesai: finalCount,
        rataRata: average(scores),
        tertinggi: scores.length ? Math.max(...scores) : null,
        terendah: scores.length ? Math.min(...scores) : null,
        lulus: scores.length ? passCount / scores.length : null,
        remedial: scores.filter((score) => score < kkm).length,
        perluTinjau: rows.filter((row) => getReviewReasons(row, kkm).length > 0).length,
      };
    });
}

function rankResults(results: ExportResult[]) {
  const byClass = new Map<string, ExportResult[]>();
  for (const result of results) {
    const key = getClassGroup(result.kelas);
    const list = byClass.get(key) ?? [];
    list.push(result);
    byClass.set(key, list);
  }

  const rankBySession = new Map<string, number>();
  for (const rows of byClass.values()) {
    const sorted = [...rows].sort((a, b) => {
      const scoreDiff = (getScore(b) ?? -1) - (getScore(a) ?? -1);
      if (scoreDiff !== 0) return scoreDiff;
      return a.nama.localeCompare(b.nama, "id-ID");
    });

    let rank = 0;
    let previousScore: number | null | undefined = undefined;
    let itemsAtRank = 0;
    for (const row of sorted) {
      const score = getScore(row);
      if (score !== previousScore) {
        rank += itemsAtRank + 1;
        itemsAtRank = 0;
        previousScore = score;
      } else {
        itemsAtRank++;
      }
      rankBySession.set(row.session_id, rank);
    }
  }

  return [...results].sort((a, b) => {
    const classDiff = getClassGroup(a.kelas).localeCompare(getClassGroup(b.kelas), "id-ID", { numeric: true });
    if (classDiff !== 0) return classDiff;
    return (rankBySession.get(a.session_id) ?? 9999) - (rankBySession.get(b.session_id) ?? 9999);
  }).map((result) => ({
    ...result,
    rank: rankBySession.get(result.session_id) ?? null,
  }));
}

/** Peringkat KESELURUHAN berdasar skor (tertinggi dulu). Ties berbagi rank. */
function rankOverall(results: ExportResult[]) {
  const sorted = [...results].sort((a, b) => {
    const diff = (getScore(b) ?? -1) - (getScore(a) ?? -1);
    if (diff !== 0) return diff;
    return a.nama.localeCompare(b.nama, "id-ID");
  });
  let rank = 0;
  let count = 0;
  let prev: number | null | undefined = undefined;
  return sorted.map((result) => {
    const score = getScore(result);
    count += 1;
    if (score !== prev) {
      rank = count;
      prev = score;
    }
    return { ...result, rank };
  });
}

function buildSummarySheet(
  workbook: ExcelJS.Workbook,
  exam: ExportExam,
  results: ExportResult[],
  exportedBy?: string
) {
  const sheet = workbook.addWorksheet("Ringkasan", {
    views: [{ showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  sheet.columns = [
    { width: 4 },
    { width: 24 },
    { width: 20 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
  ];

  // Logo brand di pojok kiri atas (sheet Ringkasan saja).
  try {
    const logoId = workbook.addImage({ base64: LOGO_MARK_BASE64, extension: "png" });
    sheet.getRow(1).height = 50;
    sheet.addImage(logoId, { tl: { col: 0.3, row: 0.15 }, ext: { width: 46, height: 46 } });
  } catch (e) {
    console.error("Gagal menambah logo ke export:", e);
  }

  sheet.mergeCells("B2:K3");
  styleTitle(sheet.getCell("B2"), `Laporan Hasil Ujian - ${exam.mapel}`);
  sheet.getRow(2).height = 28;
  sheet.getRow(3).height = 28;

  // Subtitle: dicetak oleh + waktu (WIB).
  sheet.mergeCells("B4:K4");
  const subtitle = sheet.getCell("B4");
  subtitle.value = `Dicetak oleh ${exportedBy?.trim() || "-"}  ·  ${new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  })} WIB`;
  subtitle.font = { name: "Arial", size: 9, italic: true, color: { argb: THEME.muted } };
  subtitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  const kkm = exam.kkm ?? DEFAULT_KKM;
  const scores = results.map(getScore).filter((score): score is number => score !== null);
  const avgScore = average(scores);
  const finalCount = results.filter((result) => isFinalStatus(result.status)).length;
  const reviewCount = results.filter((result) => getReviewReasons(result, kkm).length > 0).length;
  const passRate = scores.length ? scores.filter((score) => score >= kkm).length / scores.length : null;

  addKpiCard(sheet, "B5:C7", "Peserta", results.length, THEME.blue);
  addKpiCard(sheet, "D5:E7", "Selesai", finalCount, THEME.green);
  addKpiCard(sheet, "F5:G7", "Rata-rata", avgScore === null ? "-" : avgScore.toFixed(1), THEME.cyan);
  addKpiCard(sheet, "H5:I7", `Tuntas (>=${kkm})`, passRate === null ? "-" : `${Math.round(passRate * 100)}%`, THEME.green);

  const infoStart = 9;
  sheet.getRow(infoStart).values = ["", "Informasi Ujian", "Nilai", "", "Distribusi", "Jumlah", "", "Kinerja", "Nilai"];
  styleSectionHeader(sheet.getRow(infoStart));
  sheet.mergeCells(`B${infoStart}:C${infoStart}`);
  sheet.mergeCells(`E${infoStart}:F${infoStart}`);
  sheet.mergeCells(`H${infoStart}:I${infoStart}`);

  const infoRows: Array<{
    label: string;
    value: string | number | Date;
    statusLabel: string;
    statusValue: string | number;
    metricLabel: string;
    metricValue: string | number;
    valueFormat?: string;
    metricFormat?: string;
  }> = [
    {
      label: "Mata Pelajaran",
      value: exam.mapel,
      // "Dikumpulkan" mencakup yang keluar SEB (selesai lalu keluar).
      statusLabel: "Dikumpulkan",
      statusValue: results.filter((r) => r.status === "submitted" || r.status === "exit_verified").length,
      metricLabel: "Tertinggi",
      metricValue: scores.length ? Math.max(...scores) : "-",
    },
    {
      label: "Tipe Ujian",
      value: exam.tipe_ujian,
      statusLabel: "Waktu Habis",
      statusValue: results.filter((r) => r.status === "time_expired").length,
      metricLabel: "Terendah",
      metricValue: scores.length ? Math.min(...scores) : "-",
    },
    {
      label: "Waktu Mulai",
      value: exam.waktu_mulai ? new Date(exam.waktu_mulai) : "-",
      statusLabel: "Pelanggaran",
      statusValue: results.reduce((sum, r) => sum + (r.infraction_count || 0), 0),
      metricLabel: `Tuntas (>=${kkm})`,
      metricValue: passRate === null ? "-" : passRate,
      valueFormat: "dd mmm yyyy hh:mm",
      metricFormat: "0%",
    },
    {
      label: "Waktu Selesai",
      value: exam.waktu_selesai ? new Date(exam.waktu_selesai) : "-",
      statusLabel: "Belum Final",
      statusValue: results.filter((r) => !isFinalStatus(r.status)).length,
      metricLabel: "Belum Dinilai",
      metricValue: results.filter((r) => r.score === null).length,
      valueFormat: "dd mmm yyyy hh:mm",
    },
    {
      label: "Dicetak",
      value: new Date(),
      statusLabel: "",
      statusValue: "",
      metricLabel: "Perlu Tinjau",
      metricValue: reviewCount,
      valueFormat: "dd mmm yyyy hh:mm",
    },
  ];

  infoRows.forEach((rowValues, index) => {
    const row = sheet.getRow(infoStart + 1 + index);
    row.values = [
      "",
      rowValues.label,
      rowValues.value,
      "",
      rowValues.statusLabel,
      rowValues.statusValue,
      "",
      rowValues.metricLabel,
      rowValues.metricValue,
    ];
    styleBodyRow(row, index % 2 === 0);
    row.getCell(2).font = { bold: true, color: { argb: THEME.slateText } };
    row.getCell(5).font = { bold: true, color: { argb: THEME.slateText } };
    row.getCell(8).font = { bold: true, color: { argb: THEME.slateText } };
    row.getCell(3).numFmt = rowValues.valueFormat ?? "General";
    row.getCell(9).numFmt = rowValues.metricFormat ?? "General";
  });

  const classStart = 17;
  sheet.getRow(classStart).values = ["", "Kelas", "Peserta", "Selesai", "Rata-rata", "Tertinggi", "Terendah", "Lulus", "Perlu Tinjau"];
  styleSectionHeader(sheet.getRow(classStart));

  buildClassSummaries(results, kkm).forEach((summary, index) => {
    const row = sheet.getRow(classStart + 1 + index);
    row.values = [
      "",
      summary.kelas,
      summary.peserta,
      summary.selesai,
      summary.rataRata,
      summary.tertinggi,
      summary.terendah,
      summary.lulus,
      summary.perluTinjau,
    ];
    styleBodyRow(row, index % 2 === 0);
    row.getCell(2).font = { bold: true, color: { argb: THEME.slateText } };
    row.getCell(5).numFmt = "0.00";
    row.getCell(6).numFmt = "General";
    row.getCell(7).numFmt = "General";
    row.getCell(8).numFmt = "0%";
  });

  const noteRow = classStart + buildClassSummaries(results, kkm).length + 3;
  sheet.mergeCells(`B${noteRow}:I${noteRow + 1}`);
  const noteCell = sheet.getCell(`B${noteRow}`);
  noteCell.value = `Catatan: KKM ujian ini = ${kkm}. 'Tuntas' = skor >= KKM, 'Remedial' = di bawahnya. 'Perlu Tinjau' mencakup peserta dengan pelanggaran, essay belum dikoreksi, status belum final, atau skor di bawah KKM.`;
  noteCell.font = { italic: true, color: { argb: THEME.muted } };
  noteCell.alignment = { wrapText: true, vertical: "top" };
  noteCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.lightBlue } };
  noteCell.border = thinBorder;
}

// Kolom sheet penilaian (fokus nilai): tanpa status/login/selesai/durasi/pelanggaran.
const RECAP_COLUMNS = [
  { key: "no", width: 6 },
  { key: "rank", width: 9 },
  { key: "nama", width: 30 },
  { key: "kelas", width: 14 },
  { key: "benar", width: 9 },
  { key: "salah", width: 9 },
  { key: "kosong", width: 9 },
  { key: "skor", width: 11 },
  { key: "keterangan", width: 14 },
  { key: "catatan", width: 32 },
];

/** Tulis satu baris penilaian + warnai (skor = teks tebal berwarna, ket = badge). */
function styleRecapRow(
  sheet: ExcelJS.Worksheet,
  result: ExportResult,
  no: number,
  rank: number | null,
  kkm: number,
  even: boolean
) {
  const tuntas = isTuntas(result.score, kkm);
  const row = sheet.addRow({
    no,
    rank,
    nama: result.nama,
    kelas: result.kelas,
    benar: result.benar,
    salah: result.salah,
    kosong: result.kosong,
    skor: result.score,
    keterangan: ketuntasanLabel(result.score, kkm),
    catatan: getReviewReasons(result, kkm).join("; "),
  });
  styleBodyRow(row, even);
  row.getCell("nama").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  row.getCell("catatan").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  // Skor: teks tebal berwarna tanpa fill berat (biar data bar yang menonjol).
  const skorCell = row.getCell("skor");
  skorCell.numFmt = "General";
  skorCell.font = { name: "Arial", size: 11, bold: true, color: { argb: scoreTone(result.score, kkm).fg } };
  // Keterangan: badge lembut.
  const ketCell = row.getCell("keterangan");
  const ketTone = result.score === null ? { fg: THEME.amber, bg: THEME.amberBg } : tuntas ? { fg: THEME.green, bg: THEME.greenBg } : { fg: THEME.red, bg: THEME.redBg };
  ketCell.font = { name: "Arial", size: 10, bold: true, color: { argb: ketTone.fg } };
  ketCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ketTone.bg } };
}

/**
 * SHEET "Daftar Nilai": per kelas, urut sesuai pilihan guru (nomor absen /
 * nama / nilai). Siswa roster yang tidak ikut ujian ikut dicantumkan agar
 * daftar per kelas lengkap seperti leger.
 */
function buildDaftarNilaiSheet(
  workbook: ExcelJS.Workbook,
  rows: OrderedStudent<ExportResult>[],
  mode: StudentOrderMode,
  kkm: number,
  hasRoster: boolean
) {
  const sheet = workbook.addWorksheet("Daftar Nilai", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  sheet.columns = [
    { key: "no", width: 6 },
    { key: "absen", width: 9 },
    { key: "nama", width: 32 },
    { key: "kelas", width: 14 },
    { key: "skor", width: 10 },
    { key: "keterangan", width: 15 },
    { key: "status", width: 15 },
    { key: "benar", width: 8 },
    { key: "salah", width: 8 },
    { key: "kosong", width: 8 },
    { key: "catatan", width: 30 },
  ];

  sheet.mergeCells("A1:K2");
  styleTitle(sheet.getCell("A1"), `Daftar Nilai — Urutan: ${STUDENT_ORDER_LABELS[mode]}  (KKM ${kkm})`);
  sheet.getRow(1).height = 26;
  sheet.getRow(2).height = 26;

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "No Absen", "Nama Lengkap", "Kelas", "Nilai", "Keterangan", "Status", "Benar", "Salah", "Kosong", "Catatan"];
  styleSectionHeader(headerRow);

  // Hitung ringkasan per kelas untuk baris pembatas.
  const classCounts = new Map<string, { ikut: number; tidak: number }>();
  for (const row of rows) {
    const cls = getClassGroup(row.kelas).toLowerCase();
    const c = classCounts.get(cls) ?? { ikut: 0, tidak: 0 };
    if (row.result) c.ikut += 1;
    else c.tidak += 1;
    classCounts.set(cls, c);
  }

  let currentClass: string | null = null;
  let noInClass = 0;
  for (const row of rows) {
    const cls = getClassGroup(row.kelas);
    if (cls.toLowerCase() !== currentClass) {
      currentClass = cls.toLowerCase();
      noInClass = 0;
      const counts = classCounts.get(currentClass) ?? { ikut: 0, tidak: 0 };
      const dividerRow = sheet.addRow([]);
      sheet.mergeCells(`A${dividerRow.number}:K${dividerRow.number}`);
      const dCell = dividerRow.getCell(1);
      dCell.value = `KELAS ${cls}  ·  ${counts.ikut} ikut ujian${counts.tidak > 0 ? `  ·  ${counts.tidak} tidak ikut` : ""}`;
      dCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.navy } };
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.lightBlue } };
      dCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      dividerRow.height = 20;
    }
    noInClass += 1;

    const result = row.result;
    const excelRow = sheet.addRow({
      no: noInClass,
      absen: row.noAbsen ?? "-",
      nama: row.nama,
      kelas: row.kelas,
      skor: result ? result.score : null,
      keterangan: result ? ketuntasanLabel(result.score, kkm) : "Tidak ikut",
      status: result ? getStatusLabel(result.status) : "Tidak ikut",
      benar: result ? result.benar : null,
      salah: result ? result.salah : null,
      kosong: result ? result.kosong : null,
      catatan: result ? getReviewReasons(result, kkm).join("; ") : "Belum mengikuti ujian",
    });
    styleBodyRow(excelRow, noInClass % 2 === 0);
    excelRow.getCell("nama").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    excelRow.getCell("catatan").alignment = { vertical: "middle", horizontal: "left", wrapText: true };

    const ketCell = excelRow.getCell("keterangan");
    if (!result) {
      for (const key of ["nama", "kelas", "status", "catatan"]) {
        excelRow.getCell(key).font = { name: "Arial", size: 10, italic: true, color: { argb: THEME.muted } };
      }
      ketCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.muted } };
      ketCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.border } };
    } else {
      const skorCell = excelRow.getCell("skor");
      skorCell.numFmt = "General";
      skorCell.font = { name: "Arial", size: 11, bold: true, color: { argb: scoreTone(result.score, kkm).fg } };
      const ketTone =
        result.score === null
          ? { fg: THEME.amber, bg: THEME.amberBg }
          : isTuntas(result.score, kkm)
            ? { fg: THEME.green, bg: THEME.greenBg }
            : { fg: THEME.red, bg: THEME.redBg };
      ketCell.font = { name: "Arial", size: 10, bold: true, color: { argb: ketTone.fg } };
      ketCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ketTone.bg } };
    }
  }

  if (rows.length === 0) {
    const empty = sheet.addRow(["", "", "Belum ada peserta."]);
    styleBodyRow(empty, true);
    return;
  }

  sheet.addRow([]);
  const note = sheet.addRow([]);
  sheet.mergeCells(`A${note.number}:K${note.number}`);
  const noteCell = note.getCell(1);
  noteCell.value = hasRoster
    ? "Nomor absen diambil dari menu Roster. Nama yang tidak ada di roster bernomor '-' dan ditaruh di akhir kelasnya. Siswa roster yang tidak ikut ujian ditandai 'Tidak ikut'."
    : "Belum ada roster untuk sekolah ini, jadi nomor absen kosong dan siswa diurutkan per nama. Isi menu Roster agar urut absen dan siswa yang tidak ikut ujian ikut tercantum.";
  noteCell.font = { name: "Arial", size: 9, italic: true, color: { argb: THEME.muted } };
  noteCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  note.height = 30;
}

/** SHEET UTAMA: peringkat keseluruhan (skor tertinggi dulu). */
function buildRecapSheet(workbook: ExcelJS.Workbook, results: ExportResult[], kkm: number) {
  const sheet = workbook.addWorksheet("Rekap Nilai", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1 },
  });
  sheet.columns = RECAP_COLUMNS.map((c) => ({ ...c }));

  sheet.mergeCells("A1:J2");
  styleTitle(sheet.getCell("A1"), `Rekap Nilai — Peringkat Keseluruhan  (KKM ${kkm})`);
  sheet.getRow(1).height = 26;
  sheet.getRow(2).height = 26;

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Rank", "Nama Lengkap", "Kelas", "Benar", "Salah", "Kosong", "Skor", "Keterangan", "Catatan"];
  styleSectionHeader(headerRow);

  rankOverall(results).forEach((result, index) => {
    styleRecapRow(sheet, result, index + 1, result.rank, kkm, index % 2 === 0);
  });

  const lastRow = results.length + 4;
  sheet.autoFilter = `A4:J${Math.max(lastRow, 4)}`;
  // Data bar pada kolom Skor (H) — magnitudo nilai sekilas.
  sheet.addConditionalFormatting({
    ref: `H5:H${Math.max(lastRow, 5)}`,
    rules: [
      {
        type: "dataBar",
        priority: 1,
        gradient: true,
        showValue: true,
        cfvo: [
          { type: "num", value: 0 },
          { type: "num", value: 100 },
        ],
      },
    ],
  });
}

/** SHEET TAMBAHAN: dikelompokkan per kelas (rank per kelas), dengan pembatas. */
function buildRecapByClassSheet(workbook: ExcelJS.Workbook, results: ExportResult[], kkm: number) {
  const sheet = workbook.addWorksheet("Rekap per Kelas", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1 },
  });
  sheet.columns = RECAP_COLUMNS.map((c) => ({ ...c }));

  sheet.mergeCells("A1:J2");
  styleTitle(sheet.getCell("A1"), `Rekap Nilai per Kelas  (KKM ${kkm})`);
  sheet.getRow(1).height = 26;
  sheet.getRow(2).height = 26;

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Rank Kelas", "Nama Lengkap", "Kelas", "Benar", "Salah", "Kosong", "Skor", "Keterangan", "Catatan"];
  styleSectionHeader(headerRow);

  let currentClass: string | null = null;
  let noInClass = 0;
  for (const result of rankResults(results)) {
    const cls = getClassGroup(result.kelas);
    if (cls !== currentClass) {
      currentClass = cls;
      noInClass = 0;
      const dividerRow = sheet.addRow([]);
      sheet.mergeCells(`A${dividerRow.number}:J${dividerRow.number}`);
      const dCell = dividerRow.getCell(1);
      dCell.value = `KELAS ${cls}`;
      dCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.navy } };
      dCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.lightBlue } };
      dCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      dividerRow.height = 20;
    }
    noInClass += 1;
    styleRecapRow(sheet, result, noInClass, result.rank, kkm, noInClass % 2 === 0);
  }
}

function buildQuestionAnalysisSheet(
  workbook: ExcelJS.Workbook,
  questions: QuestionRow[],
  results: ExportResult[]
) {
  const sheet = workbook.addWorksheet("Analisis Soal", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  sheet.columns = [
    { key: "no", width: 8 },
    { key: "tipe", width: 18 },
    { key: "bobot", width: 10 },
    { key: "soal", width: 72 },
    { key: "benar", width: 10 },
    { key: "parsial", width: 10 },
    { key: "salah", width: 10 },
    { key: "kosong", width: 10 },
    { key: "persen", width: 12 },
    { key: "rataBobot", width: 12 },
    { key: "kategori", width: 16 },
    { key: "rekomendasi", width: 34 },
  ];

  sheet.mergeCells("A1:L2");
  styleTitle(sheet.getCell("A1"), "Analisis Butir Soal");

  const headerRow = sheet.getRow(4);
  headerRow.values = [
    "No",
    "Tipe",
    "Bobot",
    "Ringkasan Soal",
    "Benar",
    "Parsial",
    "Salah",
    "Kosong",
    "% Benar",
    "Rata Bobot",
    "Kategori",
    "Rekomendasi",
  ];
  styleSectionHeader(headerRow);

  const detailByQuestion = new Map<string, ExportDetail[]>();
  for (const result of results) {
    for (const detail of result.details || []) {
      const list = detailByQuestion.get(detail.question_id) ?? [];
      list.push(detail);
      detailByQuestion.set(detail.question_id, list);
    }
  }

  questions.forEach((question, index) => {
    const details = detailByQuestion.get(question.id) ?? [];
    const benar = details.filter((detail) => detail.is_correct).length;
    const parsial = details.filter(
      (detail) =>
        detail.is_answered !== false &&
        !detail.is_correct &&
        (detail.earned_bobot ?? 0) > 0 &&
        (detail.earned_bobot ?? 0) < (detail.max_bobot ?? question.bobot)
    ).length;
    const missingDetails = Math.max(0, results.length - details.length);
    const kosong = details.filter((detail) => detail.is_answered === false).length + missingDetails;
    // Esai yang belum dinilai bukan "salah" — dicatat di kolom Rekomendasi.
    const belumDinilai = details.filter((detail) => detail.pending_grade).length;
    const salah = Math.max(0, results.length - benar - parsial - kosong - belumDinilai);
    const pct = results.length > 0 ? benar / results.length : null;
    const rataBobot =
      results.length > 0
        ? details.reduce((sum, detail) => sum + (detail.earned_bobot ?? 0), 0) / results.length
        : null;
    const kategori = pct === null ? "-" : pct >= 0.75 ? "Mudah" : pct >= 0.4 ? "Sedang" : "Sulit";
    const rekomendasi =
      belumDinilai > 0
        ? `${belumDinilai} jawaban esai belum dinilai`
        : pct === null
        ? "-"
        : pct < 0.4
          ? "Tinjau materi, distraktor, atau redaksi soal"
          : pct < 0.75
            ? "Cek pola salah peserta"
            : "Pertahankan";

    const row = sheet.addRow({
      no: index + 1,
      tipe: question.jenis_soal ?? "pilihan_ganda",
      bobot: question.bobot,
      soal: truncate(stripHtml(question.teks_soal ?? ""), 160),
      benar,
      parsial,
      salah,
      kosong,
      persen: pct,
      rataBobot,
      kategori,
      rekomendasi,
    });

    styleBodyRow(row, index % 2 === 0);
    row.getCell("soal").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    row.getCell("bobot").numFmt = "General";
    row.getCell("persen").numFmt = "0%";
    row.getCell("rataBobot").numFmt = "0.00";
    if (kategori === "Sulit") {
      row.getCell("kategori").font = { bold: true, color: { argb: THEME.red } };
      row.getCell("kategori").fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.redBg } };
    } else if (kategori === "Sedang") {
      row.getCell("kategori").font = { bold: true, color: { argb: THEME.amber } };
      row.getCell("kategori").fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.amberBg } };
    } else {
      row.getCell("kategori").font = { bold: true, color: { argb: THEME.green } };
      row.getCell("kategori").fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.greenBg } };
    }
  });

  const lastRow = questions.length + 4;
  sheet.autoFilter = `A4:L${Math.max(lastRow, 4)}`;
}

function letterFromIndex(i: number) {
  return String.fromCharCode(65 + i);
}

/**
 * Urutan opsi = urutan dari database (sama dengan editor & halaman ujian).
 * Array.prototype.sort stabil, jadi opsi yang dibuat sekaligus tetap urut asli.
 */
function sortOptions(opts: OptionRow[]): OptionRow[] {
  return [...opts].sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
}

/** Ringkas kunci/jawaban benar sebuah soal untuk sheet Kunci Jawaban. */
function formatKunci(jenis: string | null, opts: OptionRow[]): string {
  const t = jenis || "pilihan_ganda";
  if (t === "essay") return "Dinilai manual";

  const sorted = sortOptions(opts);

  if (t === "isian_singkat") {
    const answers = sorted.map((o) => o.teks_pilihan?.trim()).filter(Boolean);
    return answers.length ? answers.join("  /  ") : "Belum ada kunci";
  }

  if (t === "menjodohkan") {
    const pairs = sorted
      .map((o) => {
        const [left, right] = (o.teks_pilihan || "").split("|||");
        return left || right ? `${(left || "").trim()} -> ${(right || "").trim()}` : "";
      })
      .filter(Boolean);
    return pairs.length ? pairs.join("\n") : "Belum ada kunci";
  }

  // pilihan_ganda, benar_salah, ganda_kompleks
  const correct = sorted
    .map((o, i) => ({ ...o, letter: t === "benar_salah" ? (i === 0 ? "B" : "S") : letterFromIndex(i) }))
    .filter((o) => o.is_correct);
  if (correct.length === 0) return "Belum ada kunci";
  return correct.map((o) => `${o.letter}. ${o.teks_pilihan?.trim() || "(gambar)"}`).join("\n");
}

function buildKunciSheet(
  workbook: ExcelJS.Workbook,
  questions: QuestionRow[],
  optionsByQuestion: Map<string, OptionRow[]>
) {
  const sheet = workbook.addWorksheet("Kunci Jawaban", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  sheet.columns = [
    { key: "no", width: 8 },
    { key: "tipe", width: 18 },
    { key: "bobot", width: 10 },
    { key: "soal", width: 70 },
    { key: "kunci", width: 44 },
  ];

  sheet.mergeCells("A1:E2");
  styleTitle(sheet.getCell("A1"), "Kunci Jawaban");

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Tipe", "Bobot", "Ringkasan Soal", "Jawaban Benar"];
  styleSectionHeader(headerRow);

  questions.forEach((question, index) => {
    const opts = optionsByQuestion.get(question.id) ?? [];
    const row = sheet.addRow({
      no: index + 1,
      tipe: question.jenis_soal ?? "pilihan_ganda",
      bobot: question.bobot,
      soal: truncate(stripHtml(question.teks_soal ?? ""), 160),
      kunci: formatKunci(question.jenis_soal, opts),
    });
    styleBodyRow(row, index % 2 === 0);
    row.getCell("bobot").numFmt = "General";
    row.getCell("soal").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    const kunciCell = row.getCell("kunci");
    kunciCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    kunciCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.green } };
  });

  const lastRow = questions.length + 4;
  sheet.autoFilter = `A4:E${Math.max(lastRow, 4)}`;
}

function isEssay(question: QuestionRow) {
  return question.jenis_soal === "essay";
}

/** Angka poin rapi: 8 → "8", 2.5 → "2.5", 3.3333 → "3.33". */
function formatPoints(value: number) {
  if (!Number.isFinite(value)) return "0";
  return String(parseFloat(value.toFixed(2)));
}

type MatrixTone = "full" | "partial" | "wrong" | "pending" | "empty";

/** Isi sel matriks: PG dkk. → B/P/S; esai → nilai "8/10" atau "Belum dinilai". */
function matrixCell(question: QuestionRow, detail: ExportDetail | undefined): { value: string; tone: MatrixTone } {
  if (!detail || detail.is_answered === false) return { value: "-", tone: "empty" };
  const earned = detail.earned_bobot ?? 0;
  const max = detail.max_bobot ?? question.bobot;
  const tone: MatrixTone = detail.is_correct ? "full" : earned > 0 && earned < max ? "partial" : "wrong";

  if (isEssay(question)) {
    if (detail.pending_grade) return { value: "Belum dinilai", tone: "pending" };
    return { value: `${formatPoints(earned)}/${formatPoints(max)}`, tone };
  }
  return { value: tone === "full" ? "B" : tone === "partial" ? "P" : "S", tone };
}

function buildAnswerMatrixSheet(
  workbook: ExcelJS.Workbook,
  questions: QuestionRow[],
  results: ExportResult[],
  kkm: number
) {
  const sheet = workbook.addWorksheet("Detail Jawaban", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  const baseColumns: Partial<ExcelJS.Column>[] = [
    { key: "no", width: 6 },
    { key: "nama", width: 30 },
    { key: "kelas", width: 14 },
    { key: "skor", width: 10 },
  ];
  questions.forEach((question) => {
    baseColumns.push({ key: `q_${question.id}`, width: isEssay(question) ? 13 : 9 });
  });
  sheet.columns = baseColumns;

  const lastCol = Math.max(4 + questions.length, 4);
  sheet.mergeCells(1, 1, 2, lastCol);
  styleTitle(sheet.getCell(1, 1), "Matriks Detail Jawaban");

  const headerRow = sheet.getRow(4);
  headerRow.values = [
    "No",
    "Nama",
    "Kelas",
    "Skor",
    ...questions.map((question, i) => (isEssay(question) ? `Q${i + 1} (Esai)` : `Q${i + 1}`)),
  ];
  styleSectionHeader(headerRow);

  const toneStyle: Record<MatrixTone, { fill: string; font: Partial<ExcelJS.Font> }> = {
    full: { fill: THEME.greenBg, font: { bold: true, color: { argb: THEME.green } } },
    partial: { fill: THEME.amberBg, font: { bold: true, color: { argb: THEME.amber } } },
    wrong: { fill: THEME.redBg, font: { bold: true, color: { argb: THEME.red } } },
    pending: { fill: THEME.lightBlue, font: { italic: true, color: { argb: THEME.blue } } },
    // kosong / tidak terjawab — netral (abu-abu), dibedakan dari parsial.
    empty: { fill: THEME.lightSlate, font: { color: { argb: THEME.muted } } },
  };

  results.forEach((result, index) => {
    const detailByQuestion = new Map((result.details || []).map((detail) => [detail.question_id, detail]));
    const values: Record<string, string | number | null> = {
      no: index + 1,
      nama: result.nama,
      kelas: result.kelas,
      skor: result.score,
    };
    const tones: MatrixTone[] = [];

    for (const question of questions) {
      const cell = matrixCell(question, detailByQuestion.get(question.id));
      values[`q_${question.id}`] = cell.value;
      tones.push(cell.tone);
    }

    const row = sheet.addRow(values);
    styleBodyRow(row, index % 2 === 0);
    row.getCell("nama").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    styleScoreCell(row.getCell("skor"), result.score, kkm);

    tones.forEach((tone, i) => {
      const cell = row.getCell(5 + i);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: toneStyle[tone].fill } };
      cell.font = toneStyle[tone].font;
    });
  });

  const hasEssay = questions.some(isEssay);
  const legendRow = results.length + 7;
  sheet.mergeCells(legendRow, 1, legendRow, Math.max(Math.min(lastCol, 12), 8));
  const legend = sheet.getCell(legendRow, 1);
  const hasIsian = questions.some((q) => ISIAN_TYPES.has(q.jenis_soal || ""));
  legend.value =
    "Legenda: B = benar penuh, P = parsial, S = salah, - = kosong/tidak terjawab." +
    (hasEssay ? " Kolom Esai berisi nilai yang diperoleh / bobot maksimal; teks jawabannya ada di sheet Jawaban Esai." : "") +
    (hasIsian ? " Jawaban isian singkat & menjodohkan yang diketik siswa ada di sheet Jawaban Isian." : "");
  legend.font = { italic: true, color: { argb: THEME.muted } };
  legend.fill = { type: "pattern", pattern: "solid", fgColor: { argb: THEME.lightBlue } };
  legend.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  legend.border = thinBorder;
  if (hasEssay || hasIsian) sheet.getRow(legendRow).height = hasEssay && hasIsian ? 42 : 30;
}

/** Batas aman isi sel Excel (maks 32.767 karakter). */
const MAX_CELL_TEXT = 32000;

function essayAnswerText(raw: string | null | undefined) {
  const text = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  return text.length > MAX_CELL_TEXT ? `${text.slice(0, MAX_CELL_TEXT)}…` : text;
}

/** Perkiraan tinggi baris untuk teks panjang yang dibungkus (Excel tak menghitungnya sendiri). */
function wrappedRowHeight(text: string, columnWidth: number) {
  const charsPerLine = Math.max(10, Math.floor(columnWidth * 1.15));
  const lines = text
    .split("\n")
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
  return Math.min(409, Math.max(22, lines * 13 + 8));
}

/** Tipe soal otomatis yang jawabannya berupa teks/pasangan (bukan sekadar pilih satu opsi). */
const ISIAN_TYPES = new Set(["isian_singkat", "menjodohkan", "matriks", "ganda_kompleks"]);

const ISIAN_TYPE_LABEL: Record<string, string> = {
  isian_singkat: "Isian singkat",
  menjodohkan: "Menjodohkan",
  matriks: "Matriks B/S",
  ganda_kompleks: "PG kompleks",
};

/** Teks jawaban siswa yang bisa dibaca guru, per tipe soal. */
function formatStudentAnswer(jenis: string, detail: ExportDetail | undefined, opts: OptionRow[]): string {
  if (!detail) return "";
  const json = detail.jawaban_json;
  if (jenis === "isian_singkat") return essayAnswerText(detail.jawaban_teks);

  if (jenis === "menjodohkan" || jenis === "matriks") {
    if (!json || typeof json !== "object" || Array.isArray(json)) return "";
    const map = json as Record<string, unknown>;
    // Urutkan mengikuti urutan pernyataan di soal; sisanya (bila ada) di belakang.
    const order = sortOptions(opts).map((o) =>
      jenis === "matriks" ? (o.teks_pilihan || "").trim() : (o.teks_pilihan || "").split("|||")[0]
    );
    const keys = [...order.filter((k) => k in map), ...Object.keys(map).filter((k) => !order.includes(k))];
    return keys
      .map((k) => {
        const v = String(map[k] ?? "").trim();
        const low = v.toLowerCase();
        const shown = jenis === "matriks" ? (low === "benar" ? "Benar" : low === "salah" ? "Salah" : v) : v;
        return `${stripHtml(k)} -> ${shown || "(kosong)"}`;
      })
      .join("\n");
  }

  if (jenis === "ganda_kompleks") {
    const chosen = Array.isArray(json) ? json.map(String) : [];
    return sortOptions(opts)
      .map((o, i) =>
        o.id && chosen.includes(o.id) ? `${letterFromIndex(i)}. ${stripHtml(o.teks_pilihan || "") || "(gambar)"}` : ""
      )
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

/**
 * SHEET "Jawaban Isian": satu baris per siswa per soal isian singkat / menjodohkan /
 * matriks / PG kompleks — apa yang diketik/dipilih siswa berdampingan dengan kunci,
 * supaya guru bisa memeriksa jawaban yang dinilai salah (mis. beda ejaan).
 */
function buildIsianAnswerSheet(
  workbook: ExcelJS.Workbook,
  questions: QuestionRow[],
  results: ExportResult[],
  optionsByQuestion: Map<string, OptionRow[]>
) {
  const items = questions
    .map((question, index) => ({ question, nomor: index + 1, jenis: question.jenis_soal || "pilihan_ganda" }))
    .filter(
      ({ question, jenis }) =>
        ISIAN_TYPES.has(jenis) &&
        (results.length === 0 || results.some((r) => (r.details || []).some((d) => d.question_id === question.id)))
    );
  if (items.length === 0) return;

  const sheet = workbook.addWorksheet("Jawaban Isian", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const JAWABAN_WIDTH = 40;
  const KUNCI_WIDTH = 30;
  sheet.columns = [
    { key: "no", width: 6 },
    { key: "nama", width: 26 },
    { key: "kelas", width: 10 },
    { key: "soal", width: 7 },
    { key: "tipe", width: 14 },
    { key: "pertanyaan", width: 32 },
    { key: "jawaban", width: JAWABAN_WIDTH },
    { key: "kunci", width: KUNCI_WIDTH },
    { key: "status", width: 11 },
    { key: "nilai", width: 8 },
    { key: "maks", width: 8 },
  ];

  sheet.mergeCells("A1:K2");
  styleTitle(sheet.getCell("A1"), "Jawaban Isian & Menjodohkan Siswa");

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Nama", "Kelas", "Soal", "Tipe", "Pertanyaan", "Jawaban Siswa", "Kunci", "Status", "Nilai", "Bobot Maks"];
  styleSectionHeader(headerRow);

  const kunciByQuestion = new Map(
    items.map(({ question, jenis }) => [question.id, formatKunci(jenis, optionsByQuestion.get(question.id) ?? [])])
  );

  let no = 0;
  for (const result of results) {
    const detailByQuestion = new Map((result.details || []).map((detail) => [detail.question_id, detail]));
    for (const { question, nomor, jenis } of items) {
      const detail = detailByQuestion.get(question.id);
      const answered = Boolean(detail && detail.is_answered !== false);
      const earned = detail?.earned_bobot ?? 0;
      const max = detail?.max_bobot ?? question.bobot;
      const status = !answered ? "Kosong" : max > 0 && earned >= max - 1e-9 ? "Benar" : earned > 0 ? "Parsial" : "Salah";
      const jawaban = formatStudentAnswer(jenis, detail, optionsByQuestion.get(question.id) ?? []);
      const kunci = stripHtml(kunciByQuestion.get(question.id) ?? "");

      no += 1;
      const row = sheet.addRow({
        no,
        nama: result.nama,
        kelas: result.kelas,
        soal: nomor,
        tipe: ISIAN_TYPE_LABEL[jenis] ?? jenis,
        pertanyaan: truncate(stripHtml(question.teks_soal ?? ""), 120),
        jawaban: answered ? jawaban || "(kosong)" : "-",
        kunci,
        status,
        nilai: answered ? Number(formatPoints(earned)) : null,
        maks: Number(formatPoints(max)),
      });

      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { name: "Arial", size: 10, color: { argb: THEME.slateText } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: no % 2 === 1 ? THEME.lightSlate : THEME.white } };
        cell.alignment = { vertical: "top", horizontal: "center", wrapText: true };
        cell.border = thinBorder;
      });
      for (const key of ["nama", "pertanyaan", "jawaban", "kunci"]) {
        row.getCell(key).alignment = { vertical: "top", horizontal: "left", wrapText: true };
      }
      row.getCell("pertanyaan").font = { name: "Arial", size: 9, color: { argb: THEME.muted } };
      row.getCell("kunci").font = { name: "Arial", size: 9, color: { argb: THEME.muted } };
      row.getCell("nilai").numFmt = "General";
      row.getCell("maks").numFmt = "General";

      const tone =
        status === "Benar" ? THEME.green : status === "Salah" ? THEME.red : status === "Parsial" ? THEME.amber : THEME.muted;
      row.getCell("status").font = { name: "Arial", size: 10, bold: true, color: { argb: tone } };

      row.height = Math.max(
        wrappedRowHeight(String(row.getCell("jawaban").value ?? ""), JAWABAN_WIDTH),
        wrappedRowHeight(kunci, KUNCI_WIDTH)
      );
    }
  }

  sheet.autoFilter = `A4:K${Math.max(no + 4, 4)}`;
}

/**
 * SHEET "Jawaban Esai": satu baris per siswa per soal esai — teks jawaban
 * lengkap + nilai. Hanya dibuat bila ujian punya soal esai yang dinilai.
 */
function buildEssayAnswerSheet(workbook: ExcelJS.Workbook, questions: QuestionRow[], results: ExportResult[]) {
  // Soal esai yang tidak punya detail sama sekali = dikeluarkan dari penilaian.
  const essays = questions
    .map((question, index) => ({ question, nomor: index + 1 }))
    .filter(
      ({ question }) =>
        isEssay(question) &&
        (results.length === 0 || results.some((r) => (r.details || []).some((d) => d.question_id === question.id)))
    );
  if (essays.length === 0) return;

  const sheet = workbook.addWorksheet("Jawaban Esai", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const JAWABAN_WIDTH = 70;
  sheet.columns = [
    { key: "no", width: 6 },
    { key: "nama", width: 28 },
    { key: "kelas", width: 12 },
    { key: "soal", width: 8 },
    { key: "pertanyaan", width: 36 },
    { key: "jawaban", width: JAWABAN_WIDTH },
    { key: "nilai", width: 9 },
    { key: "maks", width: 9 },
    { key: "status", width: 15 },
  ];

  sheet.mergeCells("A1:I2");
  styleTitle(sheet.getCell("A1"), "Jawaban Esai Siswa");

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Nama", "Kelas", "Soal", "Pertanyaan", "Jawaban Siswa", "Nilai", "Bobot Maks", "Status"];
  styleSectionHeader(headerRow);

  let no = 0;
  for (const result of results) {
    const detailByQuestion = new Map((result.details || []).map((detail) => [detail.question_id, detail]));
    for (const { question, nomor } of essays) {
      const detail = detailByQuestion.get(question.id);
      const answered = Boolean(detail && detail.is_answered !== false);
      const pending = Boolean(detail?.pending_grade);
      const jawaban = essayAnswerText(detail?.jawaban_teks);
      const status = !answered ? "Tidak dijawab" : pending ? "Belum dinilai" : "Dinilai";

      no += 1;
      const row = sheet.addRow({
        no,
        nama: result.nama,
        kelas: result.kelas,
        soal: nomor,
        pertanyaan: truncate(stripHtml(question.teks_soal ?? ""), 140),
        jawaban: answered ? jawaban || "(kosong)" : "-",
        nilai: answered && !pending ? Number(formatPoints(detail?.earned_bobot ?? 0)) : null,
        maks: Number(formatPoints(detail?.max_bobot ?? question.bobot)),
        status,
      });

      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { name: "Arial", size: 10, color: { argb: THEME.slateText } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: no % 2 === 1 ? THEME.lightSlate : THEME.white } };
        cell.alignment = { vertical: "top", horizontal: "center", wrapText: true };
        cell.border = thinBorder;
      });
      for (const key of ["nama", "pertanyaan", "jawaban"]) {
        row.getCell(key).alignment = { vertical: "top", horizontal: "left", wrapText: true };
      }
      row.getCell("pertanyaan").font = { name: "Arial", size: 9, color: { argb: THEME.muted } };
      row.getCell("nilai").numFmt = "General";
      row.getCell("maks").numFmt = "General";

      const statusCell = row.getCell("status");
      if (status === "Dinilai") statusCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.green } };
      else if (status === "Belum dinilai") statusCell.font = { name: "Arial", size: 10, bold: true, color: { argb: THEME.blue } };
      else statusCell.font = { name: "Arial", size: 10, color: { argb: THEME.muted } };

      row.height = Math.max(
        wrappedRowHeight(answered ? jawaban : "-", JAWABAN_WIDTH),
        wrappedRowHeight(String(row.getCell("pertanyaan").value ?? ""), 36)
      );
    }
  }

  if (no === 0) {
    const row = sheet.addRow(["", "Belum ada peserta."]);
    sheet.mergeCells(row.number, 2, row.number, 9);
    styleBodyRow(row, true);
    return;
  }
  sheet.autoFilter = `A4:I${no + 4}`;
}

function buildReviewSheet(workbook: ExcelJS.Workbook, results: ExportResult[], kkm: number) {
  const sheet = workbook.addWorksheet("Perlu Tinjau", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
  });

  sheet.columns = [
    { key: "no", width: 6 },
    { key: "nama", width: 32 },
    { key: "kelas", width: 14 },
    { key: "status", width: 16 },
    { key: "skor", width: 12 },
    { key: "pelanggaran", width: 14 },
    { key: "alasan", width: 56 },
  ];

  sheet.mergeCells("A1:G2");
  styleTitle(sheet.getCell("A1"), "Peserta Perlu Tindak Lanjut");

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Nama", "Kelas", "Status", "Skor", "Pelanggaran", "Alasan"];
  styleSectionHeader(headerRow);

  const rows = results.filter((result) => getReviewReasons(result, kkm).length > 0);
  if (rows.length === 0) {
    const row = sheet.addRow(["", "Tidak ada peserta yang perlu tindak lanjut."]);
    sheet.mergeCells(row.number, 2, row.number, 7);
    styleBodyRow(row, true);
    return;
  }

  rows.forEach((result, index) => {
    const row = sheet.addRow({
      no: index + 1,
      nama: result.nama,
      kelas: result.kelas,
      status: getStatusLabel(result.status),
      skor: result.score,
      pelanggaran: result.infraction_count || 0,
      alasan: getReviewReasons(result, kkm).join("; "),
    });
    styleBodyRow(row, index % 2 === 0);
    row.getCell("nama").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    row.getCell("alasan").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    styleScoreCell(row.getCell("skor"), result.score, kkm);
  });
}

/** Daftar siswa Remedial (skor < KKM), per kelas, dengan selisih ke KKM. */
function buildRemedialSheet(workbook: ExcelJS.Workbook, results: ExportResult[], kkm: number) {
  const sheet = workbook.addWorksheet("Remedial", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
  });

  sheet.columns = [
    { key: "no", width: 6 },
    { key: "nama", width: 32 },
    { key: "kelas", width: 16 },
    { key: "skor", width: 12 },
    { key: "kkm", width: 10 },
    { key: "selisih", width: 14 },
  ];

  sheet.mergeCells("A1:F2");
  styleTitle(sheet.getCell("A1"), `Daftar Remedial (Skor < KKM ${kkm})`);

  const headerRow = sheet.getRow(4);
  headerRow.values = ["No", "Nama", "Kelas", "Skor", "KKM", "Selisih ke KKM"];
  styleSectionHeader(headerRow);

  const remedial = results
    .filter((result) => result.score !== null && (result.score as number) < kkm)
    .sort((a, b) => {
      const classDiff = getClassGroup(a.kelas).localeCompare(getClassGroup(b.kelas), "id-ID", { numeric: true });
      if (classDiff !== 0) return classDiff;
      return (a.score ?? 0) - (b.score ?? 0);
    });

  if (remedial.length === 0) {
    const row = sheet.addRow(["", "Tidak ada peserta remedial — semua tuntas. 🎉"]);
    sheet.mergeCells(row.number, 2, row.number, 6);
    styleBodyRow(row, true);
    row.getCell(2).font = { bold: true, color: { argb: THEME.green } };
    return;
  }

  remedial.forEach((result, index) => {
    const score = result.score as number;
    const row = sheet.addRow({
      no: index + 1,
      nama: result.nama,
      kelas: result.kelas,
      skor: score,
      kkm,
      selisih: kkm - score,
    });
    styleBodyRow(row, index % 2 === 0);
    row.getCell("nama").alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    styleScoreCell(row.getCell("skor"), score, kkm);
    row.getCell("selisih").font = { bold: true, color: { argb: THEME.red } };
  });
}

export async function generateExamExcelBuffer(
  exam: ExportExam,
  results: ExportResult[],
  format: "csv" | "xlsx",
  exportedBy?: string,
  order: StudentOrderOptions = {}
) {
  const kkm = exam.kkm ?? DEFAULT_KKM;
  const mode = order.mode ?? "absen";

  if (format === "csv") {
    // "Nilai tertinggi" = peringkat keseluruhan; lainnya dikelompokkan per kelas.
    const rows = orderStudents(results, order.roster ?? [], mode, {
      includeAbsent: true,
      groupByClass: mode !== "nilai",
    });
    return Buffer.from(`\uFEFF${toCsv(rows, kkm)}`, "utf8");
  }

  const supabase = createServiceClient();
  const { data: questions, error: questionsError } = await supabase
    .from("questions")
    .select("id, teks_soal, order_num, bobot, jenis_soal")
    .eq("exam_id", exam.id)
    .order("order_num", { ascending: true });

  if (questionsError) {
    console.error("Gagal mengambil soal untuk export:", questionsError);
    throw new Error("Gagal mengambil soal untuk export Excel");
  }

  const questionRows = ((questions || []) as QuestionRow[]).sort((a, b) => a.order_num - b.order_num);

  // Kunci jawaban: ambil opsi per soal.
  const questionIds = questionRows.map((q) => q.id);
  const optionsByQuestion = new Map<string, OptionRow[]>();
  if (questionIds.length > 0) {
    // Tanpa ORDER BY: urutan sama dengan yang dimuat editor & halaman ujian (A, B, C, ...).
    const { data: options, error: optionsError } = await supabase
      .from("options")
      .select("id, question_id, teks_pilihan, is_correct, created_at")
      .in("question_id", questionIds);
    if (optionsError) console.error("Gagal mengambil opsi untuk export:", optionsError);
    for (const opt of (options || []) as OptionRow[]) {
      const list = optionsByQuestion.get(opt.question_id) ?? [];
      list.push(opt);
      optionsByQuestion.set(opt.question_id, list);
    }
  }

  const workbook = buildExamWorkbook(exam, results, questionRows, optionsByQuestion, exportedBy, order);
  return (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
}

/**
 * Susun workbook Excel dari data yang sudah diambil (tanpa akses DB → bisa dites).
 * Sheet per siswa mengikuti urutan pilihan guru (nomor absen / nama / nilai);
 * "Rekap Nilai" & "Rekap per Kelas" tetap berupa peringkat.
 */
export function buildExamWorkbook(
  exam: ExportExam,
  results: ExportResult[],
  questionRows: QuestionRow[],
  optionsByQuestion: Map<string, OptionRow[]>,
  exportedBy?: string,
  order: StudentOrderOptions = {}
) {
  const kkm = exam.kkm ?? DEFAULT_KKM;
  const mode = order.mode ?? "absen";
  const listed = orderStudents(results, order.roster ?? [], mode, { includeAbsent: true, groupByClass: true });
  const normalizedResults = listed.flatMap((row) => (row.result ? [row.result] : []));
  const workbook = new ExcelJS.Workbook();
  setWorkbookDefaults(workbook);

  buildSummarySheet(workbook, exam, normalizedResults, exportedBy);
  buildDaftarNilaiSheet(workbook, listed, mode, kkm, (order.roster ?? []).length > 0);
  buildRecapSheet(workbook, normalizedResults, kkm);
  buildRecapByClassSheet(workbook, normalizedResults, kkm);
  buildQuestionAnalysisSheet(workbook, questionRows, normalizedResults);
  buildKunciSheet(workbook, questionRows, optionsByQuestion);
  buildAnswerMatrixSheet(workbook, questionRows, normalizedResults, kkm);
  buildEssayAnswerSheet(workbook, questionRows, normalizedResults);
  buildIsianAnswerSheet(workbook, questionRows, normalizedResults, optionsByQuestion);
  buildRemedialSheet(workbook, normalizedResults, kkm);
  buildReviewSheet(workbook, normalizedResults, kkm);

  for (const sheet of workbook.worksheets) {
    // Footer cetak: brand kiri, nomor halaman kanan.
    sheet.headerFooter.oddFooter = '&L&"Arial"&8Ujian CBT - ujiancbt.space&R&"Arial"&8Halaman &P dari &N';
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        cell.font = {
          name: cell.font?.name ?? "Arial",
          size: cell.font?.size ?? 10,
          bold: cell.font?.bold,
          italic: cell.font?.italic,
          color: cell.font?.color,
        };
      });
    });
  }

  return workbook;
}
