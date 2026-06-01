"use server";

import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { ParsedQuestion } from "@/lib/importers/types";
import {
  getImportValidationSummary,
  validateParsedQuestions,
  MAX_IMPORT_QUESTIONS,
} from "@/lib/importers/validate-import";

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

  // 2. Persiapkan Data Insert Questions
  const cleanQuestions = validatedRows.map((q) => ({
    nomor: q.nomor as number,
    teks_soal: q.teks_soal.trim(),
    options: q.options,
    kunci: q.kunci as string,
    bobot: q.bobot || 0,
  }));

  const questionsToInsert = cleanQuestions.map((q) => ({
    exam_id: examId,
    order_num: q.nomor,
    teks_soal: q.teks_soal,
    bobot: q.bobot,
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

  // 4. Susun Opsi Berdasarkan ID Soal yang Baru Disimpan
  const optionsToInsert: Array<{
    question_id: string;
    teks_pilihan: string;
    is_correct: boolean;
  }> = [];

  for (const q of insertedQuestions) {
    const originalQ = cleanQuestions.find((rq) => rq.nomor === q.order_num);
    if (!originalQ) continue;

    for (const opt of originalQ.options) {
      if (opt.teks && opt.teks.trim() !== "") {
        optionsToInsert.push({
          question_id: q.id,
          teks_pilihan: opt.teks.trim(),
          is_correct: originalQ.kunci?.toUpperCase() === opt.key.toUpperCase(),
        });
      }
    }
  }

  // 5. Insert Options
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

  // 7. Berhasil
  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}
