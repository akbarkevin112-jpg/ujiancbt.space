"use server";

import { createClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { questionQuotaError } from "@/lib/entitlements";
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
): Promise<{ success?: boolean; error?: string; added?: number; replaced?: number; skipped?: number }> {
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
    .select("id, tipe_ujian, created_by, institution_id")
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

  // 2. Siapkan payload tersanitasi + signature isi per baris (untuk dedup).
  const norm = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
  const signatureOf = (
    jenis: string,
    teks: string | null,
    opts: { teks_pilihan: string | null; is_correct: boolean }[]
  ) =>
    `${jenis}::${norm(teks)}::${opts
      .map((o) => `${norm(o.teks_pilihan)}#${o.is_correct ? 1 : 0}`)
      .sort()
      .join("|")}`;

  interface Prepared {
    order_num: number;
    teks_soal: string;
    bobot: number;
    jenis_soal: ParsedJenis;
    gambar: string | null;
    options: OptionInsert[];
    sig: string;
  }
  const prepared: Prepared[] = validatedRows.map((q) => {
    const jenis = (q.jenis ?? "pilihan_ganda") as ParsedJenis;
    const teks_soal = sanitizeRichText(q.teks_soal.trim());
    const options = buildOptionsForRow(q).map((o) => ({ ...o, teks_pilihan: sanitizeRichText(o.teks_pilihan) }));
    return {
      order_num: q.nomor as number,
      teks_soal,
      bobot: q.bobot || 0,
      jenis_soal: jenis,
      gambar: q.gambar ?? null,
      options,
      sig: signatureOf(jenis, teks_soal, options),
    };
  });

  // 3. Ambil soal eksisting (+ opsi) untuk deteksi duplikat & nomor bentrok.
  const { data: existingQs, error: existErr } = await supabase
    .from("questions")
    .select("id, order_num, teks_soal, jenis_soal, options(teks_pilihan, is_correct)")
    .eq("exam_id", examId);
  if (existErr) {
    console.error("Gagal membaca soal eksisting:", existErr);
    return { error: "Gagal memeriksa soal yang sudah ada." };
  }

  const existingSigs = new Set<string>();
  const existingIdByNum = new Map<number, string>();
  for (const eq of (existingQs ?? []) as Array<{
    id: string;
    order_num: number;
    teks_soal: string | null;
    jenis_soal: string | null;
    options: { teks_pilihan: string | null; is_correct: boolean }[] | null;
  }>) {
    existingIdByNum.set(eq.order_num, eq.id);
    existingSigs.add(signatureOf(eq.jenis_soal ?? "pilihan_ganda", eq.teks_soal, eq.options ?? []));
  }

  // 4. Partisi: lewati soal identik (biarkan yang lama). Sisanya di-insert; bila
  // nomornya sudah dipakai soal lain (isi beda) → soal lama itu diganti.
  const toInsert: Prepared[] = [];
  const toReplaceIds = new Set<string>();
  let skipped = 0;
  for (const p of prepared) {
    if (existingSigs.has(p.sig)) {
      skipped++; // sama persis → tak digandakan, soal lama dipertahankan
      continue;
    }
    toInsert.push(p);
    const collidingId = existingIdByNum.get(p.order_num);
    if (collidingId) toReplaceIds.add(collidingId);
  }
  const replaced = toReplaceIds.size;
  const added = toInsert.length - replaced;

  // Kuota soal paket sekolah: hanya soal yang menambah jumlah (pengganti tidak).
  if (added > 0 && session.profile.role !== "super_admin") {
    const quotaError = await questionQuotaError(exam.institution_id, added);
    if (quotaError) return { error: quotaError };
  }

  // 5. Hapus soal lama yang akan diganti (opsi dihapus eksplisit agar aman).
  if (toReplaceIds.size > 0) {
    const ids = [...toReplaceIds];
    await supabase.from("options").delete().in("question_id", ids);
    const { error: delErr } = await supabase.from("questions").delete().in("id", ids);
    if (delErr) {
      console.error("Gagal mengganti soal lama:", delErr);
      return { error: "Gagal mengganti soal lama yang bernomor sama." };
    }
  }

  // 6. Bila semua soal identik (tak ada yang perlu di-insert) → selesai.
  if (toInsert.length === 0) {
    revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
    return { success: true, added: 0, replaced, skipped };
  }

  // 7. Insert soal baru/pengganti.
  const { data: insertedQuestions, error: insertQErr } = await supabase
    .from("questions")
    .insert(
      toInsert.map((p) => ({
        exam_id: examId,
        order_num: p.order_num,
        teks_soal: p.teks_soal,
        bobot: p.bobot,
        jenis_soal: p.jenis_soal,
        gambar: p.gambar,
      }))
    )
    .select("id, order_num");

  if (insertQErr || !insertedQuestions) {
    console.error("Gagal insert questions bulk:", insertQErr);
    if (insertQErr?.code === "23505") {
      return { error: "Sebagian nomor soal masih bentrok di database. Coba ulangi impor." };
    }
    return { error: "Gagal menyimpan soal ke database." };
  }

  // 8. Susun opsi (sudah tersanitasi di `prepared`).
  const optionsToInsert: Array<{
    question_id: string;
    teks_pilihan: string;
    gambar: string | null;
    is_correct: boolean;
  }> = [];
  for (const inserted of insertedQuestions) {
    const p = toInsert.find((x) => x.order_num === inserted.order_num);
    if (!p) continue;
    for (const opt of p.options) {
      optionsToInsert.push({ question_id: inserted.id, teks_pilihan: opt.teks_pilihan, gambar: opt.gambar, is_correct: opt.is_correct });
    }
  }

  // 9. Insert opsi (lewati bila tak ada, mis. essay) + rollback bila gagal.
  if (optionsToInsert.length > 0) {
    const { error: insertOptErr } = await supabase.from("options").insert(optionsToInsert);
    if (insertOptErr) {
      console.error("Gagal insert options bulk:", insertOptErr);
      await supabase.from("questions").delete().in("id", insertedQuestions.map((q) => q.id));
      return { error: "Gagal menyimpan opsi jawaban. Proses di-rollback." };
    }
  }

  // 10. Bobot yang ditulis di file ("Bobot: 10") = pilihan guru → ditandai
  // manual supaya tidak diubah "Set Total 100". Defensif: kolom mungkin belum
  // dimigrasi (error diabaikan, import tetap sukses).
  const manualIds = insertedQuestions
    .filter((inserted) => (toInsert.find((x) => x.order_num === inserted.order_num)?.bobot ?? 0) > 0)
    .map((inserted) => inserted.id);
  if (manualIds.length > 0) {
    const { error: manualErr } = await supabase
      .from("questions")
      .update({ bobot_manual: true })
      .eq("exam_id", examId)
      .in("id", manualIds);
    if (manualErr && manualErr.code !== "42703" && manualErr.code !== "PGRST204") {
      console.error("Gagal menandai bobot manual hasil import:", manualErr);
    }
  }

  // 11. Berhasil.
  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true, added, replaced, skipped };
}
