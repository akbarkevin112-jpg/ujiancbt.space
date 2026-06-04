"use server";

import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ParsedQuestion, ParsedJenis, PreviewRow } from "@/lib/importers/types";
import {
  getImportValidationSummary,
  validateParsedQuestions,
  MAX_IMPORT_QUESTIONS,
} from "@/lib/importers/validate-import";
import { sanitizeRichText } from "@/lib/security/sanitize";

interface OptionInsert {
  teks_pilihan: string;
  gambar: string | null;
  is_correct: boolean;
}

/** Susun opsi DB untuk satu soal sesuai jenisnya (selaras createQuestion + scoring.ts). */
function buildOptionsForRow(row: PreviewRow): OptionInsert[] {
  const jenis: ParsedJenis = row.jenis ?? "pilihan_ganda";
  const options = row.options ?? [];

  if (jenis === "essay") return [];

  if (jenis === "menjodohkan") {
    return options
      .filter((o) => o.teks?.trim() && o.pasangan?.trim())
      .map((o) => ({
        teks_pilihan: `${o.teks.trim()}|||${o.pasangan!.trim()}`,
        gambar: null,
        is_correct: true,
      }));
  }

  if (jenis === "isian_singkat") {
    const answers = (row.jawaban && row.jawaban.length > 0
      ? row.jawaban
      : options.map((o) => o.teks)
    )
      .map((a) => a.trim())
      .filter(Boolean);
    return answers.map((a) => ({ teks_pilihan: a, gambar: null, is_correct: true }));
  }

  // pilihan_ganda / benar_salah / ganda_kompleks — kunci dihitung ulang dari sumber tervalidasi.
  const keySet =
    jenis === "ganda_kompleks"
      ? new Set((row.kunci_list ?? []).map((k) => k.toUpperCase()))
      : new Set(row.kunci ? [row.kunci.toUpperCase()] : []);

  return options
    .filter((o) => (o.teks && o.teks.trim() !== "") || o.gambar)
    .map((o) => ({
      teks_pilihan: o.teks?.trim() || "",
      gambar: o.gambar ?? null,
      is_correct: keySet.has(o.key.toUpperCase()),
    }));
}

export async function importQuestionsFinal(
  examId: string,
  questions: ParsedQuestion[]
): Promise<{ success?: boolean; error?: string }> {
  if (!questions || questions.length === 0) {
    return { error: "Tidak ada data soal yang valid untuk diimpor." };
  }

  if (questions.length > MAX_IMPORT_QUESTIONS) {
    return { error: `Import dibatasi maksimal ${MAX_IMPORT_QUESTIONS} soal per proses.` };
  }

  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();

  // 1. Verifikasi Exam & Kepemilikan
  const { data: exam, error: examErr } = await supabase
    .from("exams")
    .select("id, tipe_ujian, created_by")
    .eq("id", examId)
    .single();

  if (examErr || !exam) {
    return { error: "Ujian tidak ditemukan." };
  }

  if (exam.tipe_ujian !== "internal") {
    return { error: "Import hanya didukung untuk ujian tipe internal." };
  }

  if (
    session.profile.role === "teacher" &&
    exam.created_by !== session.user.id
  ) {
    return { error: "Anda tidak memiliki akses ke ujian ini." };
  }

  // Validasi ulang di server agar import final tidak hanya bergantung pada preview client.
  const validatedRows = validateParsedQuestions(questions);
  const summary = getImportValidationSummary(validatedRows);
  if (summary.errors > 0) {
    const firstInvalid = validatedRows.find((row) => row._errors.length > 0);
    return {
      error: `Import dibatalkan: ${summary.invalidRows} baris masih bermasalah. Contoh baris ${firstInvalid?._index ?? "-"}: ${firstInvalid?._errors[0] ?? "data tidak valid"}.`,
    };
  }

  // 2. Persiapkan Data Insert Questions (set jenis_soal + gambar)
  const questionsToInsert = validatedRows.map((q) => ({
    exam_id: examId,
    order_num: q.nomor as number,
    teks_soal: sanitizeRichText(q.teks_soal.trim()),
    bobot: q.bobot || 0,
    jenis_soal: (q.jenis ?? "pilihan_ganda") as ParsedJenis,
    gambar: q.gambar ?? null,
  }));

  // 3. Insert Questions & Kembalikan IDs
  const { data: insertedQuestions, error: insertQErr } = await supabase
    .from("questions")
    .insert(questionsToInsert)
    .select("id, order_num");

  if (insertQErr || !insertedQuestions) {
    console.error("Gagal insert questions bulk:", insertQErr);
    if (insertQErr?.code === "23505") {
      return { error: "Sebagian nomor soal sudah ada di database ujian ini. Hapus soal lama terlebih dahulu jika ingin mereplace." };
    }
    return { error: "Gagal menyimpan soal ke database." };
  }

  // 4. Susun Opsi per jenis berdasarkan ID soal yang baru disimpan
  const optionsToInsert: Array<{
    question_id: string;
    teks_pilihan: string;
    gambar: string | null;
    is_correct: boolean;
  }> = [];

  for (const inserted of insertedQuestions) {
    const row = validatedRows.find((r) => r.nomor === inserted.order_num);
    if (!row) continue;
    for (const opt of buildOptionsForRow(row)) {
      optionsToInsert.push({
        question_id: inserted.id,
        ...opt,
        teks_pilihan: sanitizeRichText(opt.teks_pilihan),
      });
    }
  }

  // 5. Insert Options (lewati bila tak ada, mis. essay)
  if (optionsToInsert.length > 0) {
    const { error: insertOptErr } = await supabase
      .from("options")
      .insert(optionsToInsert);

    // 6. Manual Rollback jika Options gagal
    if (insertOptErr) {
      console.error("Gagal insert options bulk:", insertOptErr);
      const insertedIds = insertedQuestions.map((q) => q.id);
      await supabase.from("questions").delete().in("id", insertedIds);

      return { error: "Gagal menyimpan opsi jawaban. Proses di-rollback." };
    }
  }

  // 7. Berhasil
  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}
