// Model laporan bersama: satu sumber data untuk export PDF & Word (dan acuan
// angka agar konsisten dengan Excel). Mengambil soal/opsi/identitas sekolah lalu
// menghitung statistik, ranking, rekap per kelas, analisis soal, dan kunci.

import { createServiceClient } from "@/lib/supabase/server";
import { EXAM_CATEGORY_LABELS, type ExamCategory } from "@/types";
import type { StudentResult } from "@/app/actions/results";
import { orderStudents, type RosterEntry, type StudentOrderMode } from "@/lib/student-order";
import { roundScore } from "@/lib/scoring";

export interface ReportExam {
  id: string;
  mapel: string;
  tipe_ujian: string;
  kkm: number;
  waktu_mulai?: string | null;
  waktu_selesai?: string | null;
}

export interface ReportSchool {
  nama: string;
}

export interface ReportStats {
  peserta: number;
  selesai: number;
  dinilai: number;
  belumDinilai: number;
  rataRata: number | null;
  median: number | null;
  tertinggi: number | null;
  terendah: number | null;
  tuntas: number;
  remedial: number;
  pendingEssay: number;
  pelanggaran: number;
}

export interface ReportStudentRow {
  rank: number;
  /** Isi kolom "No": nomor absen / urutan / peringkat sesuai urutan pilihan. */
  noLabel?: string;
  session_id: string;
  nama: string;
  kelas: string;
  statusLabel: string;
  score: number | null;
  /** null = siswa roster yang tidak ikut ujian. */
  benar: number | null;
  salah: number | null;
  kosong: number | null;
  infraction_count: number;
  ketLabel: "Tuntas" | "Remedial" | "Belum dinilai" | "Tidak ikut";
}

export interface ReportClassRow {
  kelas: string;
  jumlah: number;
  rataRata: number | null;
  tuntas: number;
  remedial: number;
}

export interface ReportQuestionRow {
  order: number;
  teks: string;
  bobot: number;
  jenis: string;
  benar: number;
  dijawab: number;
  persenBenar: number;
  difficulty: "Mudah" | "Sedang" | "Sulit" | "—";
}

export interface ReportAnswerKeyRow {
  order: number;
  teks: string;
  jenis: string;
  kunci: string;
}

export interface ReportDistributionBin {
  label: string;
  count: number;
}

export interface ReportModel {
  generatedAt: string;
  exportedBy: string | null;
  school: ReportSchool;
  exam: {
    mapel: string;
    kategoriLabel: string | null;
    tipe_ujian: string;
    waktuMulai: string | null;
    waktuSelesai: string | null;
    kkm: number;
  };
  stats: ReportStats;
  /** Judul urutan tabel siswa, mis. "urut nomor absen". */
  studentOrderTitle?: string;
  students: ReportStudentRow[];
  perClass: ReportClassRow[];
  questions: ReportQuestionRow[];
  answerKey: ReportAnswerKeyRow[];
  distribution: ReportDistributionBin[];
}

const STATUS_LABELS: Record<string, string> = {
  login: "Login",
  in_progress: "Mengerjakan",
  submitted: "Dikumpulkan",
  time_expired: "Waktu Habis",
  // Keluar SEB (selesai lalu keluar) diperlakukan sebagai "Dikumpulkan".
  exit_verified: "Dikumpulkan",
};

/** Ubah satu blok <table> jadi grid teks: sel dipisah ' | ', baris dipisah ' / '. */
function tableToText(tableHtml: string): string {
  const rows = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const lines = rows
    .map((tr) => {
      const cells = tr.match(/<(td|th)[\s\S]*?<\/(td|th)>/gi) || [];
      return cells
        .map((c) => c.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' | ');
    })
    .filter(Boolean);
  return lines.join(' / ');
}

function stripHtml(html: string | null): string {
  if (!html) return '';
  let s = html.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  // Tabel -> grid teks dulu agar struktur baris/kolom tak hilang saat diekspor.
  s = s.replace(/<table[\s\S]*?<\/table>/gi, (tbl) => ` ${tableToText(tbl)} `);
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string, max = 120): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? roundScore((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export async function buildReportModel(
  exam: ReportExam,
  results: StudentResult[],
  exportedBy?: string | null,
  order: { mode?: StudentOrderMode; roster?: RosterEntry[] } = {}
): Promise<ReportModel> {
  const kkm = exam.kkm ?? 75;
  const supabase = createServiceClient();

  // Identitas sekolah + kategori ujian.
  let schoolName = "Sekolah";
  let kategoriLabel: string | null = null;
  const { data: examRow } = await supabase
    .from("exams")
    .select("institution_id, kategori")
    .eq("id", exam.id)
    .single();
  if (examRow?.kategori) {
    kategoriLabel = EXAM_CATEGORY_LABELS[examRow.kategori as ExamCategory]?.full ?? null;
  }
  if (examRow?.institution_id) {
    const { data: inst } = await supabase
      .from("institutions")
      .select("nama")
      .eq("id", examRow.institution_id)
      .single();
    if (inst?.nama) schoolName = inst.nama;
  }

  // Soal + opsi (untuk analisis & kunci).
  const { data: questions } = await supabase
    .from("questions")
    .select("id, teks_soal, order_num, bobot, jenis_soal")
    .eq("exam_id", exam.id)
    .order("order_num", { ascending: true });
  const allQuestionRows = (questions || []) as {
    id: string;
    teks_soal: string | null;
    order_num: number;
    bobot: number;
    jenis_soal: string | null;
  }[];

  // Soal yang dikeluarkan dari penilaian tidak masuk analisis butir & kunci
  // (defensif: kolom mungkin belum dimigrasi → tak ada yang dikecualikan).
  const excludedQ = new Set<string>();
  {
    const { data: exRows, error: exErr } = await supabase
      .from("questions")
      .select("id")
      .eq("exam_id", exam.id)
      .eq("excluded_from_scoring", true);
    if (!exErr) for (const r of exRows || []) excludedQ.add(r.id as string);
  }
  const questionRows = allQuestionRows.filter((q) => !excludedQ.has(q.id));

  const optionsByQuestion = new Map<string, { teks_pilihan: string | null; is_correct: boolean }[]>();
  const qIds = questionRows.map((q) => q.id);
  if (qIds.length > 0) {
    const { data: options } = await supabase
      .from("options")
      .select("question_id, teks_pilihan, is_correct")
      .in("question_id", qIds);
    for (const opt of (options || []) as { question_id: string; teks_pilihan: string | null; is_correct: boolean }[]) {
      const list = optionsByQuestion.get(opt.question_id) ?? [];
      list.push({ teks_pilihan: opt.teks_pilihan, is_correct: opt.is_correct });
      optionsByQuestion.set(opt.question_id, list);
    }
  }

  // === Statistik & ranking ===
  const scored = results.filter((r) => typeof r.score === "number") as (StudentResult & { score: number })[];
  const scores = scored.map((r) => r.score);
  const finalStates = new Set(["submitted", "time_expired", "exit_verified"]);

  const stats: ReportStats = {
    peserta: results.length,
    selesai: results.filter((r) => finalStates.has(r.status)).length,
    dinilai: scored.length,
    belumDinilai: results.length - scored.length,
    rataRata: scores.length ? round1(scores.reduce((s, v) => s + v, 0) / scores.length) : null,
    median: median(scores),
    tertinggi: scores.length ? Math.max(...scores) : null,
    terendah: scores.length ? Math.min(...scores) : null,
    tuntas: scored.filter((r) => r.score >= kkm).length,
    remedial: scored.filter((r) => r.score < kkm).length,
    pendingEssay: results.filter((r) => r.has_pending_essay).length,
    pelanggaran: results.reduce((s, r) => s + (r.infraction_count || 0), 0),
  };

  const ranked = [...results].sort((a, b) => {
    const sa = typeof a.score === "number" ? a.score : -1;
    const sb = typeof b.score === "number" ? b.score : -1;
    if (sb !== sa) return sb - sa;
    return a.nama.localeCompare(b.nama, "id-ID");
  });
  const rankBySession = new Map(ranked.map((r, i) => [r.session_id, i + 1]));

  // Urutan tabel siswa sesuai pilihan guru. "Nilai tertinggi" = peringkat
  // keseluruhan (perilaku lama); absen/nama dikelompokkan per kelas.
  const mode = order.mode ?? "nilai";
  const orderedRows = orderStudents(results, order.roster ?? [], mode, {
    includeAbsent: true,
    groupByClass: mode !== "nilai",
  });
  let noInClass = 0;
  let lastClass: string | null = null;
  const students: ReportStudentRow[] = orderedRows.map((row) => {
    const clsKey = (row.kelas ?? "").trim().toLowerCase();
    noInClass = clsKey === lastClass ? noInClass + 1 : 1;
    lastClass = clsKey;
    const r = row.result;
    const rank = r ? rankBySession.get(r.session_id) ?? 0 : 0;
    const noLabel =
      mode === "absen" ? (row.noAbsen !== null ? String(row.noAbsen) : "-") : mode === "nama" ? String(noInClass) : r ? String(rank) : "-";
    if (!r) {
      return {
        rank,
        noLabel,
        session_id: `tidak-ikut:${row.kelas}:${row.nama}`,
        nama: row.nama,
        kelas: row.kelas?.trim() || "—",
        statusLabel: "Tidak ikut",
        score: null,
        benar: null,
        salah: null,
        kosong: null,
        infraction_count: 0,
        ketLabel: "Tidak ikut",
      };
    }
    return {
      rank,
      noLabel,
      session_id: r.session_id,
      nama: r.nama,
      kelas: r.kelas?.trim() || "—",
      statusLabel: STATUS_LABELS[r.status] ?? r.status,
      score: typeof r.score === "number" ? r.score : null,
      benar: r.benar,
      salah: r.salah,
      kosong: r.kosong,
      infraction_count: r.infraction_count || 0,
      ketLabel: r.score === null ? "Belum dinilai" : r.score >= kkm ? "Tuntas" : "Remedial",
    };
  });
  const studentOrderTitle =
    mode === "absen" ? "urut nomor absen" : mode === "nama" ? "urut nama" : "urut peringkat";

  // === Rekap per kelas ===
  const byClass = new Map<string, StudentResult[]>();
  for (const r of results) {
    const k = r.kelas?.trim() || "Tanpa Kelas";
    const list = byClass.get(k) ?? [];
    list.push(r);
    byClass.set(k, list);
  }
  const perClass: ReportClassRow[] = [...byClass.entries()]
    .map(([kelas, list]) => {
      const s = list.filter((r) => typeof r.score === "number").map((r) => r.score as number);
      return {
        kelas,
        jumlah: list.length,
        rataRata: s.length ? round1(s.reduce((a, v) => a + v, 0) / s.length) : null,
        tuntas: s.filter((v) => v >= kkm).length,
        remedial: s.filter((v) => v < kkm).length,
      };
    })
    .sort((a, b) => a.kelas.localeCompare(b.kelas, "id-ID", { numeric: true }));

  // === Analisis soal ===
  const questionsModel: ReportQuestionRow[] = questionRows.map((q, index) => {
    let benar = 0;
    let dijawab = 0;
    for (const r of results) {
      const d = r.details.find((x) => x.question_id === q.id);
      if (!d) continue;
      if (d.is_answered) dijawab += 1;
      if (d.is_correct) benar += 1;
    }
    const persenBenar = results.length ? Math.round((benar / results.length) * 100) : 0;
    const difficulty: ReportQuestionRow["difficulty"] =
      results.length === 0 ? "—" : persenBenar >= 70 ? "Mudah" : persenBenar >= 40 ? "Sedang" : "Sulit";
    return {
      order: index + 1,
      teks: truncate(stripHtml(q.teks_soal)),
      bobot: q.bobot,
      jenis: q.jenis_soal ?? "pilihan_ganda",
      benar,
      dijawab,
      persenBenar,
      difficulty,
    };
  });

  // === Kunci jawaban ===
  const answerKey: ReportAnswerKeyRow[] = questionRows.map((q, index) => {
    const jenis = q.jenis_soal ?? "pilihan_ganda";
    let kunci = "—";
    if (jenis === "essay") {
      kunci = "(dinilai manual)";
    } else if (jenis === "matriks") {
      // Matriks: tiap pernyataan -> kunci Benar/Salah.
      const opts = optionsByQuestion.get(q.id) ?? [];
      const parts = opts
        .map((o) => ({ t: truncate(stripHtml(o.teks_pilihan), 40), c: o.is_correct }))
        .filter((x) => x.t)
        .map((x) => `${x.t}: ${x.c ? "Benar" : "Salah"}`);
      if (parts.length > 0) kunci = parts.join("; ");
    } else {
      const opts = optionsByQuestion.get(q.id) ?? [];
      const correct = opts.filter((o) => o.is_correct).map((o) => stripHtml(o.teks_pilihan)).filter(Boolean);
      if (correct.length > 0) kunci = correct.join(jenis === "menjodohkan" ? " | " : ", ");
    }
    return { order: index + 1, teks: truncate(stripHtml(q.teks_soal), 80), jenis, kunci: truncate(kunci, 80) };
  });

  // === Distribusi nilai (5 bin) ===
  const bins = [
    { label: "0–20", min: 0, max: 20 },
    { label: "21–40", min: 21, max: 40 },
    { label: "41–60", min: 41, max: 60 },
    { label: "61–80", min: 61, max: 80 },
    { label: "81–100", min: 81, max: 100 },
  ];
  const distribution: ReportDistributionBin[] = bins.map((b) => ({
    label: b.label,
    count: scores.filter((v) => v >= b.min && v <= b.max).length,
  }));

  return {
    generatedAt: new Date().toISOString(),
    exportedBy: exportedBy ?? null,
    school: { nama: schoolName },
    exam: {
      mapel: exam.mapel,
      kategoriLabel,
      tipe_ujian: exam.tipe_ujian,
      waktuMulai: exam.waktu_mulai ?? null,
      waktuSelesai: exam.waktu_selesai ?? null,
      kkm,
    },
    stats,
    studentOrderTitle,
    students,
    perClass,
    questions: questionsModel,
    answerKey,
    distribution,
  };
}
