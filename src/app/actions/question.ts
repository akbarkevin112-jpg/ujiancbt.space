"use server";

import { revalidatePath } from "next/cache";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getGuardedExam } from "@/lib/exam-access";
import { questionQuotaError } from "@/lib/entitlements";
import { FINAL_STATES, regradeAutoAnswers } from "@/lib/services/exam-rescore";
import { questionSchema } from "@/schemas";
import { planScoreDistribution, type DistributionMode } from "@/lib/bobot-distribution";
import { sanitizeRichText } from "@/lib/security/sanitize";
import type { FullExamQuestion } from "@/types";

export interface ActionResponse {
  error?: string;
  success?: boolean;
  /** updateQuestion: jumlah jawaban siswa yang nilainya diperbarui karena kunci berubah. */
  regraded?: number;
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

function isMissingColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column/i.test(error.message ?? "")
  );
}

/**
 * Set kolom boolean per-soal (bobot_manual / kunci_nomor) secara defensif:
 * kolom mungkin belum dimigrasi -> `missing: true`, bukan error mentah.
 * `.eq("exam_id")` = lapis isolasi tambahan di atas RLS.
 */
async function setQuestionFlag(
  supabase: ServerSupabase,
  examId: string,
  ids: string[],
  column: "bobot_manual" | "kunci_nomor",
  value: boolean
): Promise<{ missing?: boolean; error?: boolean }> {
  // Dipecah per 100 id supaya URL filter `in` tidak kepanjangan.
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabase
      .from("questions")
      .update({ [column]: value })
      .eq("exam_id", examId)
      .in("id", ids.slice(i, i + 100));
    if (!error) continue;
    if (isMissingColumn(error)) return { missing: true };
    console.error(`Gagal memperbarui ${column}:`, error);
    return { error: true };
  }
  return {};
}

const MIGRATION_HINT = "Fitur belum aktif. Jalankan migration_bobot_manual_kunci_nomor.sql di Supabase dulu.";

/**
 * Mengambil daftar soal beserta opsinya untuk satu ujian.
 * Dibatasi oleh RLS (Guru hanya bisa ambil milik ujiannya).
 */
export async function getQuestionsByExam(examId: string): Promise<FullExamQuestion[]> {
  // Defense-in-depth: selain RLS, tolak akses tanpa sesi (fungsi ini memuat
  // is_correct/kunci jawaban dan hanya dipakai di halaman admin/guru).
  const session = await getActiveUser();
  if (!session) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("questions")
    .select(`
      *,
      options (*)
    `)
    .eq("exam_id", examId)
    .order("order_num", { ascending: true });

  if (error) {
    console.error("Gagal mengambil soal:", error);
    return [];
  }

  // Sanitasi konten lama saat dibaca (data baru sudah bersih saat ditulis).
  return (data as unknown as FullExamQuestion[]).map((q) => ({
    ...q,
    teks_soal: sanitizeRichText(q.teks_soal),
    options: (q.options ?? []).map((o) => ({
      ...o,
      teks_pilihan: sanitizeRichText(o.teks_pilihan),
    })),
  }));
}

/**
 * Mengambil satu soal beserta opsi berdasarkan ID soal.
 */
export async function getQuestionById(questionId: string) {
  const session = await getActiveUser();
  if (!session) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("questions")
    .select(`
      *,
      options (*)
    `)
    .eq("id", questionId)
    .single();

  if (error) {
    console.error("Gagal mengambil soal tunggal:", error);
    return null;
  }

  return data;
}

/**
 * Membuat soal baru beserta opsi-opsinya.
 */
export async function createQuestion(
  examId: string,
  rawJsonString: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const rawData = JSON.parse(rawJsonString);
  const parsed = questionSchema.safeParse(rawData);
  
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const supabase = await createClient();

  // 1. Proteksi Exam Internal & Hak Akses (Memanfaatkan RLS + Cek Manual)
  const { data: exam, error: examError } = await supabase
    .from("exams")
    .select("tipe_ujian, institution_id")
    .eq("id", examId)
    .single();

  if (examError || !exam) {
    return { error: "Ujian tidak ditemukan atau Anda tidak memiliki akses" };
  }

  if (exam.tipe_ujian !== "internal") {
    return { error: "Soal hanya bisa dibuat untuk ujian bertipe internal" };
  }

  // Kuota soal paket sekolah (super admin dikecualikan).
  if (session.profile.role !== "super_admin") {
    const quotaError = await questionQuotaError(exam.institution_id, 1);
    if (quotaError) return { error: quotaError };
  }

  // Cari order_num terbesar untuk append
  const { data: lastQuestion } = await supabase
    .from("questions")
    .select("order_num")
    .eq("exam_id", examId)
    .order("order_num", { ascending: false })
    .limit(1)
    .single();

  const nextOrderNum = lastQuestion ? lastQuestion.order_num + 1 : 1;

  // 2. Insert Question
  const { data: question, error: qError } = await supabase
    .from("questions")
    .insert({
      exam_id: examId,
      teks_soal: sanitizeRichText(parsed.data.teks_soal),
      gambar: parsed.data.gambar || null,
      bobot: parsed.data.bobot,
      jenis_soal: parsed.data.jenis_soal,
      order_num: nextOrderNum,
      allowed_extensions: parsed.data.allowed_extensions,
      terikat_sebelumnya: parsed.data.terikat_sebelumnya,
    })
    .select()
    .single();

  if (qError || !question) {
    console.error("Gagal insert soal:", qError);
    return { error: "Gagal menyimpan soal ke database" };
  }

  // Bobot diisi sendiri oleh guru -> dikunci dari "Set Total 100".
  if (rawData?.bobot_diubah === true) {
    await setQuestionFlag(supabase, examId, [question.id], "bobot_manual", true);
  }

  // 3. Insert Options (kalau bukan essay)
  if (parsed.data.jenis_soal !== "essay" && parsed.data.options) {
    const optionsToInsert = parsed.data.options.map((opt) => ({
      question_id: question.id,
      teks_pilihan: sanitizeRichText(opt.teks_pilihan),
      gambar: opt.gambar ?? null,
      is_correct: opt.is_correct,
    }));

    const { error: oError } = await supabase.from("options").insert(optionsToInsert);

    if (oError) {
      console.error("Gagal insert opsi:", oError);
      // Idealnya rollback (hapus question), karena tanpa RPC kita lakukan manual:
      await supabase.from("questions").delete().eq("id", question.id);
      return { error: "Gagal menyimpan opsi jawaban. Dibatalkan." };
    }
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Mengubah soal dan opsi.
 */
export async function updateQuestion(
  questionId: string,
  examId: string,
  rawJsonString: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const rawData = JSON.parse(rawJsonString);
  const parsed = questionSchema.safeParse(rawData);
  
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }

  const supabase = await createClient();

  // 1. Update teks dan bobot soal
  const { error: qError } = await supabase
    .from("questions")
    .update({
      teks_soal: sanitizeRichText(parsed.data.teks_soal),
      gambar: parsed.data.gambar || null,
      bobot: parsed.data.bobot,
      jenis_soal: parsed.data.jenis_soal,
      allowed_extensions: parsed.data.allowed_extensions,
      terikat_sebelumnya: parsed.data.terikat_sebelumnya,
    })
    .eq("id", questionId);

  if (qError) {
    return { error: "Gagal memperbarui soal" };
  }

  if (rawData?.bobot_diubah === true) {
    await setQuestionFlag(supabase, examId, [questionId], "bobot_manual", true);
  }

  // 2. Sinkronkan opsi. JANGAN hapus-lalu-buat-ulang: student_answers.option_id
  //    ber-FK ON DELETE CASCADE ke options, jadi menghapus opsi ikut MENGHAPUS
  //    jawaban siswa yang memilihnya (mis. guru membetulkan kunci PG sesudah ujian).
  //    Opsi lama dipertahankan per POSISI (A tetap A, id sama) dan diperbarui
  //    berurutan agar urutan tampil tidak berubah; kelebihan ditambah/dihapus.
  const wanted =
    parsed.data.jenis_soal !== "essay" && parsed.data.options
      ? parsed.data.options.map((opt) => ({
          teks_pilihan: sanitizeRichText(opt.teks_pilihan),
          gambar: opt.gambar ?? null,
          is_correct: opt.is_correct,
        }))
      : [];

  // Tanpa ORDER BY: sama dengan urutan yang dimuat editor & halaman ujian.
  const { data: oldOptions, error: oldErr } = await supabase
    .from("options")
    .select("id")
    .eq("question_id", questionId);
  if (oldErr) {
    return { error: "Gagal membaca opsi lama" };
  }
  const oldIds = (oldOptions ?? []).map((o) => o.id as string);

  for (let i = 0; i < Math.min(oldIds.length, wanted.length); i++) {
    const { error: upErr } = await supabase.from("options").update(wanted[i]).eq("id", oldIds[i]);
    if (upErr) {
      return { error: "Gagal memperbarui opsi jawaban" };
    }
  }

  if (wanted.length > oldIds.length) {
    const { error: oError } = await supabase
      .from("options")
      .insert(wanted.slice(oldIds.length).map((o) => ({ ...o, question_id: questionId })));
    if (oError) {
      return { error: "Gagal menyimpan opsi jawaban baru" };
    }
  }

  if (oldIds.length > wanted.length) {
    const { error: delError } = await supabase.from("options").delete().in("id", oldIds.slice(wanted.length));
    if (delError) {
      return { error: "Gagal menghapus opsi lama" };
    }
  }

  // 3. Ujian sudah dikerjakan? Nilai ulang jawaban soal ini dari kunci terbaru,
  //    supaya membetulkan kunci sesudah ujian langsung memperbaiki nilai siswa.
  const regraded = await regradeAfterEdit(questionId);

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true, regraded };
}

/**
 * Nilai ulang jawaban siswa (sesi final) untuk satu soal setelah soal diedit.
 * Fail-open: kegagalan nilai ulang tidak menggagalkan penyimpanan soal.
 */
async function regradeAfterEdit(questionId: string): Promise<number> {
  try {
    const svc = createServiceClient();
    const { data: q } = await svc.from("questions").select("exam_id, jenis_soal").eq("id", questionId).maybeSingle();
    if (!q || q.jenis_soal === "essay") return 0;
    const { count } = await svc
      .from("student_sessions")
      .select("id", { count: "exact", head: true })
      .eq("exam_id", q.exam_id)
      .in("status", FINAL_STATES);
    if (!count) return 0;
    // Nilai siswa ikut berubah → wajib berhak mengedit ujian ini.
    if (!(await getGuardedExam(q.exam_id as string, "edit"))) return 0;
    const { changed } = await regradeAutoAnswers(svc, q.exam_id as string, [questionId]);
    if (changed > 0) {
      revalidatePath(`/admin/exams/${q.exam_id}/results`);
      revalidatePath(`/teacher/exams/${q.exam_id}/results`);
    }
    return changed;
  } catch (err) {
    console.error("Gagal menilai ulang setelah edit soal:", err);
    return 0;
  }
}

/**
 * Menghapus soal.
 */
export async function deleteQuestion(
  questionId: string,
  examId: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();
  const { error } = await supabase.from("questions").delete().eq("id", questionId);

  if (error) {
    console.error("Gagal menghapus soal:", error);
    return { error: "Gagal menghapus soal" };
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Menghapus BANYAK soal sekaligus (pilih → hapus massal). Di-scope ke examId
 * (+ RLS) sehingga hanya soal milik ujian ini & yang boleh diakses user yang
 * terhapus. Opsi ikut terhapus via cascade FK.
 */
export async function bulkDeleteQuestions(
  questionIds: string[],
  examId: string
): Promise<ActionResponse & { deleted?: number }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const ids = Array.from(new Set((questionIds || []).filter(Boolean)));
  if (ids.length === 0) return { error: "Tidak ada soal dipilih" };

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("questions")
    .delete({ count: "exact" })
    .eq("exam_id", examId)
    .in("id", ids);

  if (error) {
    console.error("Gagal menghapus soal (massal):", error);
    return { error: "Gagal menghapus soal terpilih" };
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true, deleted: count ?? ids.length };
}

/**
 * Menduplikat soal beserta semua opsinya di dalam ujian yang sama.
 * Soal baru ditempatkan di urutan setelah soal asal.
 */
export async function duplicateQuestion(
  questionId: string,
  examId: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();

  // Ambil soal asal + opsi
  const { data: source, error: fetchErr } = await supabase
    .from("questions")
    .select("*, options(*)")
    .eq("id", questionId)
    .single();

  if (fetchErr || !source) return { error: "Soal tidak ditemukan" };

  // Kuota soal paket sekolah (super admin dikecualikan).
  if (session.profile.role !== "super_admin") {
    const { data: srcExam } = await supabase
      .from("exams")
      .select("institution_id")
      .eq("id", source.exam_id)
      .single();
    const quotaError = await questionQuotaError(srcExam?.institution_id, 1);
    if (quotaError) return { error: quotaError };
  }

  // Hitung order_num: ambil jumlah soal saat ini lalu taruh di akhir
  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", examId);

  const newOrder = (count ?? 0) + 1;

  // Insert soal baru (tanpa id, tanpa created_at)
  const { data: newQ, error: insertErr } = await supabase
    .from("questions")
    .insert({
      exam_id: source.exam_id,
      teks_soal: source.teks_soal,
      gambar: source.gambar,
      bobot: source.bobot,
      jenis_soal: source.jenis_soal,
      order_num: newOrder,
      allowed_extensions: source.allowed_extensions,
      terikat_sebelumnya: source.terikat_sebelumnya,
    })
    .select()
    .single();

  if (insertErr || !newQ) return { error: "Gagal menduplikat soal" };

  // Salin "gabung halaman" secara defensif (kolom baru, mungkin belum ada).
  if (source.gabung_halaman_sebelumnya) {
    const { error: ghErr } = await supabase
      .from("questions")
      .update({ gabung_halaman_sebelumnya: true })
      .eq("id", newQ.id);
    if (ghErr && ghErr.code !== "42703" && ghErr.code !== "PGRST204") {
      console.error("Gagal menyalin status gabung halaman:", ghErr);
    }
  }

  if (source.bobot_manual) {
    await setQuestionFlag(supabase, examId, [newQ.id], "bobot_manual", true);
  }

  // Duplikat opsi kalau ada
  if (source.options && source.options.length > 0) {
    const newOptions = source.options.map(
      (opt: { teks_pilihan: string; gambar: string | null; is_correct: boolean }) => ({
        question_id: newQ.id,
        teks_pilihan: opt.teks_pilihan,
        gambar: opt.gambar ?? null,
        is_correct: opt.is_correct,
      })
    );
    const { error: optErr } = await supabase.from("options").insert(newOptions);
    if (optErr) {
      // rollback soal jika opsi gagal
      await supabase.from("questions").delete().eq("id", newQ.id);
      return { error: "Gagal menduplikat opsi jawaban" };
    }
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Set/lepas "gabung ke halaman soal sebelumnya" untuk BANYAK soal sekaligus —
 * dipakai tombol "Gabungkan"/"Pisahkan" di atas daftar soal yang terpilih
 * (checkbox), bukan toggle per-soal. Murni pengelompokan tampilan halaman
 * saat ujian, TIDAK memicu banner "soal berkaitan" (beda dari
 * terikat_sebelumnya). Kolom mungkin belum dimigrasi → pesan jelas alih-alih
 * error mentah. RLS membatasi ke pemilik/admin institusi; `.eq("exam_id")`
 * jadi lapis isolasi tambahan (defense-in-depth, bukan cross-tenant).
 */
export async function bulkSetGabungHalaman(
  examId: string,
  updates: { id: string; value: boolean }[]
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const items = (updates || []).filter((u) => u?.id);
  if (items.length === 0) return { error: "Tidak ada soal dipilih" };

  const supabase = await createClient();
  const trueIds = items.filter((u) => u.value).map((u) => u.id);
  const falseIds = items.filter((u) => !u.value).map((u) => u.id);

  for (const [ids, value] of [
    [trueIds, true],
    [falseIds, false],
  ] as const) {
    if (ids.length === 0) continue;
    const { error } = await supabase
      .from("questions")
      .update({ gabung_halaman_sebelumnya: value })
      .eq("exam_id", examId)
      .in("id", ids);
    if (error) {
      if (error.code === "42703" || error.code === "PGRST204") {
        return { error: "Fitur belum aktif. Jalankan migration_gabung_halaman.sql di Supabase dulu." };
      }
      console.error("Gagal memperbarui status gabung halaman (massal):", error);
      return { error: "Gagal memperbarui pengelompokan halaman" };
    }
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * "Set Total 100". Mode "keep_manual" (default): soal berbobot manual tidak
 * diubah, sisa poin dibagi rata ke soal lain. Mode "all": semua soal diratakan
 * (perilaku lama) dan tanda bobot manual dilepas.
 */
export async function autoDistributeScores(
  examId: string,
  mode: DistributionMode = "keep_manual"
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();

  const { data: questions, error: fetchError } = await supabase
    .from("questions")
    .select("id, bobot")
    .eq("exam_id", examId)
    .order("order_num", { ascending: true });

  if (fetchError || !questions) {
    return { error: "Gagal mengambil daftar soal" };
  }

  // bobot_manual mungkin belum dimigrasi -> dibaca terpisah; gagal = semua otomatis.
  const manualIds = new Set<string>();
  if (mode === "keep_manual") {
    const { data: flags, error: flagErr } = await supabase
      .from("questions")
      .select("id, bobot_manual")
      .eq("exam_id", examId);
    if (!flagErr) for (const row of flags ?? []) if (row.bobot_manual) manualIds.add(row.id);
  }

  const { plan, error } = planScoreDistribution(
    questions.map((q) => ({ id: q.id, bobot: Number(q.bobot) || 0, bobot_manual: manualIds.has(q.id) })),
    mode
  );
  if (error || !plan) return { error: error ?? "Gagal menghitung bobot" };

  // Kelompokkan per nilai -> cukup 1-2 query update, bukan satu per soal.
  const idsByValue = new Map<number, string[]>();
  for (const u of plan.updates) {
    const list = idsByValue.get(u.bobot) ?? [];
    list.push(u.id);
    idsByValue.set(u.bobot, list);
  }
  for (const [bobot, ids] of idsByValue) {
    for (let i = 0; i < ids.length; i += 100) {
      const { error: upErr } = await supabase
        .from("questions")
        .update({ bobot })
        .eq("exam_id", examId)
        .in("id", ids.slice(i, i + 100));
      if (upErr) {
        console.error("Gagal membagi bobot:", upErr);
        return { error: "Gagal memperbarui bobot soal" };
      }
    }
  }

  if (mode === "all") {
    await setQuestionFlag(supabase, examId, questions.map((q) => q.id), "bobot_manual", false);
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Ubah bobot satu soal langsung dari daftar (tanpa buka form edit).
 * RLS membatasi ke pemilik/admin institusi. Bobot boleh desimal (0 < b <= 100).
 */
export async function updateQuestionBobot(
  questionId: string,
  bobot: number,
  examId: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  if (!Number.isFinite(bobot) || bobot <= 0 || bobot > 100) {
    return { error: "Bobot harus antara 0 dan 100" };
  }
  const rounded = Math.round(bobot * 10) / 10;

  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({ bobot: rounded })
    .eq("id", questionId);

  if (error) {
    console.error("Gagal memperbarui bobot soal:", error);
    return { error: "Gagal memperbarui bobot" };
  }

  // Diubah langsung oleh guru -> dikunci dari "Set Total 100".
  await setQuestionFlag(supabase, examId, [questionId], "bobot_manual", true);

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Ubah status "terikat dengan soal sebelumnya" langsung dari daftar (tanpa form).
 * Dipakai untuk stimulus berseri agar urutan blok tidak terpisah saat soal diacak.
 * RLS membatasi ke pemilik/admin institusi.
 */
export async function updateQuestionTerikat(
  questionId: string,
  value: boolean,
  examId: string
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("questions")
    .update({ terikat_sebelumnya: value })
    .eq("id", questionId);

  if (error) {
    console.error("Gagal memperbarui status terikat:", error);
    return { error: "Gagal memperbarui status terikat" };
  }

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Tandai/lepas "bobot manual" untuk banyak soal (aksi massal & tombol di kartu).
 * Soal berbobot manual tidak diubah oleh "Set Total 100".
 */
export async function bulkSetBobotManual(
  examId: string,
  ids: string[],
  value: boolean
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const clean = (ids || []).filter(Boolean);
  if (clean.length === 0) return { error: "Tidak ada soal dipilih" };

  const supabase = await createClient();
  const res = await setQuestionFlag(supabase, examId, clean, "bobot_manual", value);
  if (res.missing) return { error: MIGRATION_HINT };
  if (res.error) return { error: "Gagal memperbarui tanda bobot manual" };

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}

/**
 * Kunci/lepas nomor soal untuk banyak soal. Soal terkunci tetap di nomor
 * aslinya saat "Acak Soal" aktif; soal lain diacak di sekitarnya.
 */
export async function bulkSetKunciNomor(
  examId: string,
  ids: string[],
  value: boolean
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  const clean = (ids || []).filter(Boolean);
  if (clean.length === 0) return { error: "Tidak ada soal dipilih" };

  const supabase = await createClient();
  const res = await setQuestionFlag(supabase, examId, clean, "kunci_nomor", value);
  if (res.missing) return { error: MIGRATION_HINT };
  if (res.error) return { error: "Gagal memperbarui kunci nomor" };

  revalidatePath(`/${session.profile.role}/exams/${examId}/questions`);
  return { success: true };
}
