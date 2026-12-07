"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { calculateScore } from "@/lib/scoring";
import { hasAnswerPayload } from "@/lib/answers";
import { lockedBlockSeededShuffle, seededShuffle } from "@/lib/prng";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { sanitizeRichText } from "@/lib/security/sanitize";
import { getRetakeEligibility, isRetakeActive, normalizeRetakeSettings, retakeReasonMessage } from "@/lib/retake";
import { finalizeRetake, loadRetakeExamSettings } from "@/lib/services/retake-service";
import type { ExamPayload, ExamQuestion, SafeOption, ProctorSessionInfo } from "@/types";
import { loadSchoolLogo } from "@/lib/services/school-logo-service";
import { isPastAnswerDeadline } from "@/lib/exam-capacity";
import {
  getMinimumDurationAnchorMs,
  getSessionDeadlineMs,
  getSessionStartMs,
  hasSessionStarted,
} from "@/lib/exam-timing";
import { isMissingColumnError, loadDurasiPerSiswa, markSessionStarted } from "@/lib/services/exam-timing-service";

/** Deteksi kolom belum dimigrasi (42703 / PGRST204) agar tulis defensif. */
function isUndefinedColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column/i.test(error.message ?? "")
  );
}

type StudentAnswerRow = {
  question_id: string;
  option_id: string | null;
  jawaban_teks: string | null;
  jawaban_json: unknown;
  nilai_diperoleh?: number | null;
};

function isEmptyPayload(payload: AnswerPayload) {
  if ("option_id" in payload) return !payload.option_id;
  if ("jawaban_teks" in payload) return !payload.jawaban_teks?.trim();
  if ("jawaban_json" in payload) {
    const value = payload.jawaban_json;
    if (!value) return true;
    if (Array.isArray(value)) return value.length === 0;
    return Object.keys(value).length === 0;
  }
  return true;
}

// ============================================================
// 0. PANEL PENGAWAS — verifikasi PIN (PIN dicek di server, tak pernah ke klien)
// ============================================================

/**
 * Verifikasi PIN Pengawas untuk membuka Panel Pengawas di layar siswa.
 * PIN ujian (proctor_pin) TIDAK pernah dikirim ke klien — perbandingan di server.
 * Bila cocok, kembalikan ringkasan sesi (nama, terjawab, sisa waktu) untuk panel.
 */
export async function unlockProctorPanel(
  sessionId: string,
  pin: string
): Promise<{ ok?: boolean; info?: ProctorSessionInfo; error?: string }> {
  if (!sessionId || !pin?.trim()) return { error: "PIN tidak boleh kosong" };
  const supabase = createServiceClient();

  // select * agar kolom waktu (waktu_mulai_pengerjaan, ulang_status) ikut bila
  // sudah dimigrasi, tanpa error bila belum.
  const { data: session } = await supabase
    .from("student_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();
  if (!session) return { error: "Sesi tidak ditemukan" };

  const { data: exam } = await supabase
    .from("exams")
    .select("proctor_pin, mapel, waktu_mulai, waktu_selesai")
    .eq("id", session.exam_id)
    .single();
  if (!exam) return { error: "Ujian tidak ditemukan" };

  const expected = String(exam.proctor_pin ?? "").trim().toUpperCase();
  if (!expected || pin.trim().toUpperCase() !== expected) {
    return { error: "PIN Pengawas salah" };
  }

  const [{ count: total }, { data: ansRows }] = await Promise.all([
    supabase.from("questions").select("id", { count: "exact", head: true }).eq("exam_id", session.exam_id),
    supabase
      .from("student_answers")
      .select("question_id, option_id, jawaban_teks, jawaban_json")
      .eq("session_id", sessionId),
  ]);
  const answered = (ansRows ?? []).filter(hasAnswerPayload).length;
  const durasiPerSiswa = await loadDurasiPerSiswa(supabase, session.exam_id);
  const waktuSelesai = durasiPerSiswa
    ? new Date(getSessionDeadlineMs({ ...exam, durasi_per_siswa: durasiPerSiswa }, session)).toISOString()
    : exam.waktu_selesai;

  return {
    ok: true,
    info: {
      nama: session.nama,
      kelas: session.kelas,
      status: session.status,
      mapel: exam.mapel,
      answered,
      total: total ?? 0,
      waktuSelesai,
      serverTime: new Date().toISOString(),
    },
  };
}

// ============================================================
// 1. AMBIL PAYLOAD UJIAN (tanpa is_correct)
// ============================================================

export async function getExamPayload(
  sessionId: string,
  opts?: { intentionalReload?: boolean }
): Promise<{ data?: ExamPayload; error?: string }> {
  const supabase = createServiceClient();

  // 1a. Ambil session (select * agar kolom kunci ikut bila sudah dimigrasi,
  // tanpa error bila belum).
  const { data: session, error: sErr } = await supabase
    .from("student_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (sErr || !session) {
    return { error: "Sesi ujian tidak ditemukan" };
  }

  // Percobaan ULANG: status sesi tetap final (nilai terbaik tetap utuh di
  // rekap), percobaan baru berjalan "di samping" lewat ulang_status.
  const finalStatuses = ["submitted", "exit_verified", "time_expired"];
  const isFinal = finalStatuses.includes(session.status);
  const retakeActive = isFinal && isRetakeActive(session);

  // Buka-ulang: status TERSIMPAN sudah in_progress (siswa sudah mulai sebelumnya)
  // → indikasi restart/reload/tutup paksa. Status "login" = entri pertama.
  // Pengecualian: reload yang DISENGAJA siswa lewat tombol "Muat ulang"
  // (opts.intentionalReload) bukan pelanggaran — jangan tandai resumed.
  // Percobaan ulang: 'siap' = baru dimulai, 'berjalan' = sudah pernah dibuka.
  const resumed = !opts?.intentionalReload &&
    (retakeActive ? session.ulang_status === "berjalan" : session.status === "in_progress");

  // Cek status akhir
  if (isFinal && !retakeActive) {
    return { error: "Ujian ini sudah diselesaikan" };
  }

  // 1b. Ambil exam (hanya field yang aman)
  const { data: exam, error: eErr } = await supabase
    .from("exams")
    .select("id, institution_id, mapel, waktu_mulai, waktu_selesai, durasi_minimal_tombol_selesai, tipe_ujian, link_eksternal, allowed_extensions, acak_soal, acak_opsi")
    .eq("id", session.exam_id)
    .single();

  if (eErr || !exam) {
    return { error: "Data ujian tidak ditemukan" };
  }

  // Gerbang "Nonaktifkan Ujian": blokir entry/resume bila pengajar menonaktifkan
  // (kill-switch). Defensif: bila kolom 'aktif' belum ada → anggap aktif.
  try {
    const { data: act } = await supabase.from("exams").select("aktif").eq("id", exam.id).maybeSingle();
    if (act && act.aktif === false) {
      return { error: "Ujian sedang dinonaktifkan oleh pengajar. Hubungi pengawas." };
    }
  } catch { /* abaikan → anggap aktif */ }

  // Soal per halaman (kolom baru, mungkin belum dimigrasi) → default 1 (satu
  // soal per halaman, perilaku lama) bila kolom belum ada atau tak valid.
  let soalPerHalaman = 1;
  try {
    const { data: sph } = await supabase.from("exams").select("soal_per_halaman").eq("id", exam.id).maybeSingle();
    if (sph && typeof sph.soal_per_halaman === "number" && sph.soal_per_halaman >= 1) {
      soalPerHalaman = sph.soal_per_halaman;
    }
  } catch { /* abaikan → default 1 */ }

  // Cek waktu. Mode "durasi per siswa": batasnya waktu mulai siswa + durasi
  // (jam mulai–selesai ujian = jendela untuk MULAI); selain itu waktu_selesai.
  const durasiPerSiswa = await loadDurasiPerSiswa(supabase, exam.id);
  const timingExam = { waktu_mulai: exam.waktu_mulai, waktu_selesai: exam.waktu_selesai, durasi_per_siswa: durasiPerSiswa };
  const now = new Date();
  const nowMs = now.getTime();
  const deadlineMs = getSessionDeadlineMs(timingExam, session, nowMs);
  if (nowMs > deadlineMs) {
    const missedStart = durasiPerSiswa !== null && !hasSessionStarted(session);
    if (retakeActive) {
      // Percobaan ulang kehabisan waktu → selesaikan (nilai terbaik yang
      // tersimpan), lalu arahkan ke halaman selesai.
      await finalizeRetake(supabase, session, { requireComplete: false, reason: "time_expired" });
      return { error: "Ujian ini sudah diselesaikan" };
    }
    // Auto-expire session
    await supabase
      .from("student_sessions")
      .update({ status: "time_expired", waktu_selesai_pengerjaan: now.toISOString() })
      .eq("id", sessionId);
    return { error: missedStart ? "Batas waktu mulai ujian sudah lewat" : "Waktu ujian telah berakhir" };
  }

  // 1c. Ambil soal & opsi (TANPA is_correct)
  const { data: rawQuestions, error: qErr } = await supabase
    .from("questions")
    .select(`
      id, exam_id, jenis_soal, teks_soal, gambar, bobot, order_num, created_at, allowed_extensions, terikat_sebelumnya,
      options (id, question_id, teks_pilihan, gambar, created_at)
    `)
    .eq("exam_id", exam.id)
    .order("order_num", { ascending: true });

  if (qErr) {
    return { error: "Gagal mengambil soal" };
  }

  // "Gabung halaman" (kolom baru, mungkin belum dimigrasi) diambil terpisah &
  // defensif — Map kosong bila kolom belum ada. Murni tata letak halaman
  // (beda dari terikat_sebelumnya yang juga menampilkan banner "berkaitan").
  const gabungHalamanMap = new Map<string, boolean>();
  try {
    const { data: gh } = await supabase
      .from("questions")
      .select("id, gabung_halaman_sebelumnya")
      .eq("exam_id", exam.id);
    for (const row of gh ?? []) {
      if (row.gabung_halaman_sebelumnya) gabungHalamanMap.set(row.id, true);
    }
  } catch { /* abaikan → default semua false */ }

  // "Kunci nomor" (kolom baru, defensif): soal tetap di nomor aslinya saat diacak.
  const kunciNomorIds = new Set<string>();
  if (exam.acak_soal) {
    const { data: kn, error: knErr } = await supabase
      .from("questions")
      .select("id, kunci_nomor")
      .eq("exam_id", exam.id);
    if (!knErr) for (const row of kn ?? []) if (row.kunci_nomor) kunciNomorIds.add(row.id);
  }

  let questions: ExamQuestion[] = (rawQuestions || []).map((q) => ({
    ...q,
    jenis_soal: q.jenis_soal || "pilihan_ganda",
    teks_soal: sanitizeRichText(q.teks_soal),
    options: (q.options || []) as SafeOption[],
    gabung_halaman_sebelumnya: gabungHalamanMap.get(q.id) ?? false,
  }));

  // --- LOGIKA PENGACAKAN (RANDOMIZATION) ---
  if (exam.acak_soal) {
    // Acak urutan soal, tapi pertahankan blok soal yang "terikat_sebelumnya"
    // ATAU digabung custom ("gabung_halaman_sebelumnya") — keduanya harus
    // tetap berurutan (adjacent) agar penggabungan halaman tidak terpecah.
    // Soal "kunci nomor" (beserta bloknya) tetap di posisi aslinya.
    questions = lockedBlockSeededShuffle(
      questions,
      (q) => Boolean(q.terikat_sebelumnya) || Boolean(q.gabung_halaman_sebelumnya),
      (q) => kunciNomorIds.has(q.id),
      sessionId
    );
  }

  if (exam.acak_opsi) {
    // Acak opsi jawaban untuk setiap soal (kecuali yang tipe urutannya penting)
    questions = questions.map((q) => {
      // Kita tidak mengacak opsi pada "isian_singkat" karena opsi tsb adalah alternatif kunci (hidden)
      // "menjodohkan" mungkin opsinya bisa diacak UI-nya, tapi untuk aman kita acak PG, GK, dan Menjodohkan
      if (["pilihan_ganda", "ganda_kompleks", "menjodohkan"].includes(q.jenis_soal)) {
        return {
          ...q,
          // Gunakan sessionId + question.id sebagai seed agar konsisten per-soal per-siswa
          options: seededShuffle(q.options, `${sessionId}_${q.id}`)
        };
      }
      return q;
    });
  }
  // ------------------------------------------

  // 1d. Ambil jawaban yang sudah tersimpan (percobaan ulang → dari tabel
  // percobaan, bukan jawaban terbaik yang tersimpan di student_answers).
  const { data: answers } = await supabase
    .from(retakeActive ? "student_retake_answers" : "student_answers")
    .select("question_id, option_id, jawaban_teks, jawaban_json")
    .eq("session_id", sessionId);

  const savedAnswers: Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */> = {};
  const doubtedQuestions: string[] = [];
  
  (answers || []).forEach((a: StudentAnswerRow) => {
    if (!hasAnswerPayload(a)) return;

    if (a.option_id) {
      savedAnswers[a.question_id] = a.option_id;
    } else if (typeof a.jawaban_teks === "string" && a.jawaban_teks.trim().length > 0) {
      savedAnswers[a.question_id] = a.jawaban_teks;
    } else if (a.jawaban_json !== null && a.jawaban_json !== undefined) {
      savedAnswers[a.question_id] = a.jawaban_json;
    }
  });

  // 1e. Update status ke in_progress jika masih login (percobaan ulang:
  // tandai sudah dibuka; status sesi tetap final).
  // Sekaligus catat waktu mulai EFEKTIF siswa (patokan mode durasi per siswa) —
  // nilai yang sama dengan yang dipakai menghitung batas di atas, supaya timer
  // siswa dan pengecekan server selalu sepakat.
  const startedAtIso = new Date(getSessionStartMs(timingExam, session, nowMs) ?? nowMs).toISOString();
  if (retakeActive) {
    if (session.ulang_status === "siap") {
      await markSessionStarted(supabase, sessionId, { ulang_status: "berjalan" }, startedAtIso);
    }
  } else if (session.status === "login") {
    await markSessionStarted(supabase, sessionId, { status: "in_progress" }, startedAtIso);
  }

  let retakeInfo: { attempt: number; maxAttempts: number } | undefined;
  if (retakeActive) {
    const settings = await loadRetakeExamSettings(supabase, session.exam_id);
    const { maxRetakes } = normalizeRetakeSettings(settings ?? {});
    retakeInfo = { attempt: Number(session.percobaan_ke) || 2, maxAttempts: maxRetakes + 1 };
  }

  return {
    data: {
      session: {
        id: session.id,
        nama: session.nama,
        kelas: session.kelas,
        status: retakeActive || session.status === "login" ? "in_progress" : session.status,
        locked: session.locked === true,
        lockReason: session.lock_reason ?? null,
        resumed,
        retake: retakeInfo,
      },
      exam: {
        id: exam.id,
        mapel: exam.mapel,
        waktu_mulai: exam.waktu_mulai,
        // Batas waktu SISWA INI (timer menghitung mundur ke sini).
        waktu_selesai: durasiPerSiswa !== null ? new Date(deadlineMs).toISOString() : exam.waktu_selesai,
        mulai_pengerjaan: new Date(getMinimumDurationAnchorMs(timingExam, session, nowMs)).toISOString(),
        durasi_per_siswa: durasiPerSiswa,
        durasi_minimal_tombol_selesai: exam.durasi_minimal_tombol_selesai,
        tipe_ujian: exam.tipe_ujian as any /* eslint-disable-line @typescript-eslint/no-explicit-any */,
        link_eksternal: exam.link_eksternal,
        allowed_extensions: exam.allowed_extensions || [],
        acak_soal: exam.acak_soal,
        acak_opsi: exam.acak_opsi,
        soal_per_halaman: soalPerHalaman,
      },
      questions,
      savedAnswers,
      doubtedQuestions,
      serverTime: new Date().toISOString(),
      schoolLogoUrl: await loadSchoolLogo(exam.institution_id),
    },
  };
}

// ============================================================
// 2. SIMPAN JAWABAN (Auto-save, upsert)
// ============================================================

export type AnswerPayload = 
  | { type: "pilihan_ganda"; option_id: string | null }
  | { type: "benar_salah"; option_id: string | null }
  | { type: "ganda_kompleks"; jawaban_json: string[] | null }
  | { type: "menjodohkan"; jawaban_json: Record<string, string> | null }
  | { type: "matriks"; jawaban_json: Record<string, string> | null }
  | { type: "essay"; jawaban_teks: string | null }
  | { type: "isian_singkat"; jawaban_teks: string | null };

export async function saveAnswer(
  sessionId: string,
  questionId: string,
  payload: AnswerPayload
): Promise<{ error?: string }> {
  const supabase = createServiceClient();

  // Validasi session masih aktif + batas waktu ujian dalam SATU request (dipanggil
  // tiap siswa menjawab — hemat egress & log database). select * agar kolom
  // percobaan ulang ikut bila sudah dimigrasi (tanpa error bila belum).
  const first = await supabase
    .from("student_sessions")
    .select("*, exams(waktu_mulai, waktu_selesai, durasi_per_siswa)")
    .eq("id", sessionId)
    .single();
  let session = first.data;
  if (first.error && isMissingColumnError(first.error)) {
    // migration_durasi_per_siswa.sql belum dijalankan → perilaku lama.
    ({ data: session } = await supabase
      .from("student_sessions")
      .select("*, exams(waktu_mulai, waktu_selesai)")
      .eq("id", sessionId)
      .single());
  }

  const retakeActive =
    !!session && ["submitted", "exit_verified", "time_expired"].includes(session.status) && isRetakeActive(session);
  if (!session || (!["login", "in_progress"].includes(session.status) && !retakeActive)) {
    return { error: "Sesi sudah tidak aktif" };
  }
  // Percobaan ulang menulis ke tabel terpisah — jawaban & nilai terbaik di
  // student_answers tetap utuh sampai percobaan ini terbukti lebih baik.
  const answersTable = retakeActive ? "student_retake_answers" : "student_answers";

  // Cek waktu ujian belum habis (relasi many-to-one → objek; jaga-jaga bila array).
  // Mode durasi per siswa → batas = waktu mulai siswa + durasi.
  type ExamTimingRel = { waktu_mulai: string; waktu_selesai: string; durasi_per_siswa?: number | null };
  const examRel = (session as { exams?: ExamTimingRel | ExamTimingRel[] | null }).exams;
  const exam = Array.isArray(examRel) ? examRel[0] : examRel;
  if (!exam || isPastAnswerDeadline(new Date(getSessionDeadlineMs(exam, session)).toISOString())) {
    return { error: "Waktu ujian telah berakhir" };
  }

  // Pastikan soal memang milik ujian pada session ini — sekalian ambil opsinya
  // (dipakai untuk validasi pilihan & penilaian) dalam SATU request.
  const { data: qData } = await supabase
    .from("questions")
    .select("id, bobot, jenis_soal, options(id, is_correct, teks_pilihan)")
    .eq("id", questionId)
    .eq("exam_id", session.exam_id)
    .single();

  if (!qData) {
    return { error: "Soal tidak valid untuk sesi ini" };
  }
  const questionOptions = ((qData as { options?: { id: string; is_correct: boolean; teks_pilihan: string | null }[] }).options ?? []);
  const optionIds = new Set(questionOptions.map((o) => o.id));

  const questionType = qData.jenis_soal || "pilihan_ganda";
  if (payload.type !== questionType) {
    return { error: "Tipe jawaban tidak sesuai dengan soal" };
  }

  if (isEmptyPayload(payload)) {
    const { error } = await supabase
      .from(answersTable)
      .delete()
      .eq("session_id", sessionId)
      .eq("question_id", questionId);

    if (error) {
      console.error("Gagal menghapus jawaban kosong:", error);
      return { error: "Gagal menyimpan jawaban" };
    }

    return {};
  }

  const updateData: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ = {
    session_id: sessionId,
    question_id: questionId,
    waktu_dijawab: new Date().toISOString(),
    option_id: null,
    jawaban_json: null,
    jawaban_teks: null,
  };

  if (payload.type === "pilihan_ganda" || payload.type === "benar_salah") updateData.option_id = payload.option_id;
  if (payload.type === "ganda_kompleks" || payload.type === "menjodohkan" || payload.type === "matriks") updateData.jawaban_json = payload.jawaban_json;
  if (payload.type === "essay" || payload.type === "isian_singkat") updateData.jawaban_teks = payload.jawaban_teks;

  if (payload.type === "pilihan_ganda" || payload.type === "benar_salah") {
    if (!payload.option_id || !optionIds.has(payload.option_id)) {
      return { error: "Pilihan jawaban tidak valid untuk soal ini" };
    }
  }

  if (payload.type === "ganda_kompleks") {
    const selectedIds = payload.jawaban_json ?? [];
    // Sama dengan validasi lama: semua id milik soal ini & tanpa duplikat.
    if (!selectedIds.every((id) => optionIds.has(id)) || new Set(selectedIds).size !== selectedIds.length) {
      return { error: "Pilihan jawaban tidak valid untuk soal ini" };
    }
  }

  if (qData && qData.jenis_soal !== "essay") {
    const singleScoring = calculateScore(
      [{ id: qData.id, bobot: qData.bobot, jenis_soal: qData.jenis_soal || "pilihan_ganda" }],
      questionOptions.map((o) => ({ id: o.id, question_id: questionId, is_correct: o.is_correct, teks_pilihan: o.teks_pilihan })),
      [{ 
        question_id: questionId, 
        option_id: updateData.option_id, 
        jawaban_teks: updateData.jawaban_teks, 
        jawaban_json: updateData.jawaban_json 
      } as any /* eslint-disable-line @typescript-eslint/no-explicit-any */]
    );

    updateData.nilai_diperoleh = singleScoring.earnedBobot;
  }
  // ------------------

  // Upsert jawaban (unique constraint: session_id + question_id)
  const { error } = await supabase
    .from(answersTable)
    .upsert(
      updateData,
      { onConflict: "session_id,question_id" }
    );

  if (error) {
    console.error("Gagal menyimpan jawaban:", error);
    return { error: "Gagal menyimpan jawaban" };
  }

  return {};
}

// ============================================================
// 3. TOGGLE RAGU-RAGU
// ============================================================

export async function toggleDoubt(
  sessionId: string,
  questionId: string,
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  isDoubt: boolean
): Promise<{ error?: string }> {
  const supabase = createServiceClient();

  // Cek apakah sudah ada record jawaban
  const { data: existing } = await supabase
    .from("student_answers")
    .select("id")
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .single();

  if (existing) {
    // Disable saving doubt flag if column doesn't exist
    // Update flag is_doubt (not implemented because column missing)
    return { error: "Fitur Ragu-ragu sedang tidak aktif (hubungi admin)" };
  } else {
    // Insert record tanpa option_id (hanya mark ragu) - disabled
    return { error: "Fitur Ragu-ragu sedang tidak aktif (hubungi admin)" };
  }

  return {};
}

// ============================================================
// 4. MENCATAT PELANGGARAN KEAMANAN (ANTI-CHEAT)
// ============================================================

export async function reportInfraction(
  sessionId: string,
  reason?: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = createServiceClient();

  // Verifikasi sesi dulu agar aman. Percobaan ulang yang berjalan (status
  // tetap final) juga diawasi anti-cheat.
  const { data: session } = await supabase
    .from("student_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  const retakeRunning = !!session && session.ulang_status === "berjalan";
  if (!session || (session.status !== "in_progress" && !retakeRunning)) {
    return { error: "Sesi tidak valid atau sudah selesai" };
  }

  const newCount = (session.infraction_count || 0) + 1;

  // Catat pelanggaran SEKALIGUS kunci sesi (persisten). Ini menutup celah
  // "restart/reload buat kabur": saat dibuka lagi, sesi tetap terkunci hingga
  // pengawas memasukkan PIN.
  const { error } = await supabase
    .from("student_sessions")
    .update({
      infraction_count: newCount,
      locked: true,
      lock_reason: reason ?? "pelanggaran",
      locked_at: new Date().toISOString(),
    })
    .eq("id", sessionId);

  if (error) {
    if (isUndefinedColumnError(error)) {
      // Kolom kunci belum dimigrasi → minimal naikkan hitungan pelanggaran.
      const { error: e2 } = await supabase
        .from("student_sessions")
        .update({ infraction_count: newCount })
        .eq("id", sessionId);
      if (e2) {
        console.error("Gagal mencatat pelanggaran:", e2.message);
        return { error: e2.message };
      }
      return { success: true };
    }
    console.error("Gagal mencatat pelanggaran:", error.message);
    return { error: error.message };
  }

  return { success: true };
}

/**
 * Buka kunci sesi dengan PIN Pengawas (server-side). PIN diverifikasi di server
 * — siswa TIDAK bisa membuka kunci sendiri tanpa PIN. Hanya bila PIN cocok,
 * status `locked` dibersihkan.
 */
export async function unlockSessionLock(
  examId: string,
  sessionId: string,
  pin: string
): Promise<boolean> {
  if (!examId || !sessionId || !pin?.trim()) return false;
  const supabase = createServiceClient();

  const { data: exam } = await supabase
    .from("exams")
    .select("proctor_pin")
    .eq("id", examId)
    .single();
  if (!exam || !exam.proctor_pin) return false;

  const isValid =
    String(exam.proctor_pin).trim().toUpperCase() === String(pin).trim().toUpperCase();
  await recordAuditEvent({
    eventType: isValid ? "proctor_unlock_success" : "proctor_unlock_failed",
    examId,
    sessionId,
  });
  if (!isValid) return false;

  const { error } = await supabase
    .from("student_sessions")
    .update({ locked: false, lock_reason: null })
    .eq("id", sessionId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal membuka kunci sesi:", error.message);
  }
  return true;
}

// ============================================================
// 5. SUBMIT UJIAN + SCORING OTOMATIS
// ============================================================


export async function submitExam(
  sessionId: string,
  reason: "submitted" | "time_expired" = "submitted"
): Promise<{ error?: string; redirect?: string }> {
  const supabase = createServiceClient();

  // 4a. Validasi session (select * agar kolom percobaan ulang ikut bila ada)
  const { data: session } = await supabase
    .from("student_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (!session) {
    return { error: "Sesi tidak ditemukan" };
  }

  if (["submitted", "exit_verified", "time_expired"].includes(session.status)) {
    if (isRetakeActive(session)) {
      // Kumpulkan percobaan ULANG: nilai baru hanya menggantikan bila lebih tinggi.
      const { data: examType } = await supabase
        .from("exams")
        .select("tipe_ujian")
        .eq("id", session.exam_id)
        .single();
      const res = await finalizeRetake(supabase, session, {
        requireComplete: reason === "submitted" && examType?.tipe_ujian === "internal",
        reason,
      });
      if (res.error) return { error: res.error };
    }
    return { redirect: `/exam/${sessionId}/exit` };
  }

  // 4b. Ambil data exam
  const { data: exam } = await supabase
    .from("exams")
    .select("waktu_mulai, waktu_selesai, durasi_minimal_tombol_selesai, tipe_ujian")
    .eq("id", session.exam_id)
    .single();

  if (!exam) {
    return { error: "Data ujian tidak ditemukan" };
  }

  // 4c. Validasi durasi minimal (hanya untuk submit manual, bukan time_expired)
  if (reason === "submitted" && exam.durasi_minimal_tombol_selesai > 0) {
    // Patokan: jam mulai ujian, atau waktu mulai siswa (mode durasi per siswa).
    const durasiPerSiswa = await loadDurasiPerSiswa(supabase, session.exam_id);
    const started = getMinimumDurationAnchorMs({ ...exam, durasi_per_siswa: durasiPerSiswa }, session);
    const minMs = exam.durasi_minimal_tombol_selesai * 60 * 1000;
    if (Date.now() - started < minMs) {
      return { error: "Anda belum bisa mengumpulkan ujian. Durasi minimal belum tercapai." };
    }
  }

  // 4d. Hitung skor otomatis
  // Ambil semua soal beserta bobot
  const { data: questions } = await supabase
    .from("questions")
    .select("id, bobot, jenis_soal")
    .eq("exam_id", session.exam_id);

  // Ambil semua opsi beserta is_correct
  const questionIds = (questions || []).map((q) => q.id);
  const { data: allOptions } = await supabase
    .from("options")
    .select("id, question_id, is_correct, teks_pilihan")
    .in("question_id", questionIds.length > 0 ? questionIds : ["__none__"]);

  // Ambil semua jawaban siswa
  const { data: studentAnswers } = await supabase
    .from("student_answers")
    .select("question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
    .eq("session_id", sessionId);

  if (reason === "submitted" && exam.tipe_ujian === "internal") {
    const answeredQuestionIds = new Set(
      ((studentAnswers || []) as StudentAnswerRow[])
        .filter((answer) => questionIds.includes(answer.question_id) && hasAnswerPayload(answer))
        .map((answer) => answer.question_id)
    );

    if (answeredQuestionIds.size < questionIds.length) {
      return {
        error: `Jawaban belum lengkap. Anda baru menjawab ${answeredQuestionIds.size} dari ${questionIds.length} soal.`,
      };
    }
  }

  // Soal yang dikeluarkan dari penilaian tidak ikut dihitung (skor re-normalisasi
  // atas soal tersisa). Defensif: kolom mungkin belum dimigrasi. Cek kelengkapan
  // jawaban di atas TETAP atas semua soal (siswa mengerjakan semua; exclude hanya
  // keputusan penilaian pasca-ujian).
  const excludedForScore = new Set<string>();
  {
    const { data: exRows, error: exErr } = await supabase
      .from("questions")
      .select("id")
      .eq("exam_id", session.exam_id)
      .eq("excluded_from_scoring", true);
    if (!exErr) for (const r of exRows || []) excludedForScore.add(r.id as string);
  }

  const scoringResult = calculateScore(
    (questions || [])
      .filter((q) => !excludedForScore.has(q.id))
      .map((q) => ({ id: q.id, bobot: q.bobot, jenis_soal: q.jenis_soal || "pilihan_ganda" })),
    (allOptions || []).map((o) => ({
      id: o.id,
      question_id: o.question_id,
      is_correct: o.is_correct,
      teks_pilihan: o.teks_pilihan,
    })),
    (studentAnswers || []).map((a) => ({
      question_id: a.question_id,
      option_id: a.option_id,
      jawaban_teks: a.jawaban_teks,
      jawaban_json: a.jawaban_json,
      nilai_diperoleh: a.nilai_diperoleh,
    }))
  );

  // 4e. Update session: status, waktu selesai, skor
  const { error } = await supabase
    .from("student_sessions")
    .update({
      status: reason,
      waktu_selesai_pengerjaan: new Date().toISOString(),
      score: scoringResult.score,
    })
    .eq("id", sessionId);

  if (error) {
    console.error("Gagal submit ujian:", error);
    return { error: "Gagal mengumpulkan ujian" };
  }

  await recordAuditEvent({
    eventType: "exam_submit",
    examId: session.exam_id,
    sessionId,
    metadata: {
      reason,
      score: scoringResult.score,
      answeredCount: scoringResult.answeredCount,
      totalQuestions: scoringResult.totalQuestions,
    },
  });

  return { redirect: `/exam/${sessionId}/exit` };
}

// ============================================================
// 6. VERIFIKASI KODE PENGAWAS (ANTI-CHEAT)
// ============================================================

export async function verifyProctorPin(
  examId: string,
  pin: string
): Promise<boolean> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("exams")
    .select("proctor_pin")
    .eq("id", examId)
    .single();

  if (error || !data || !data.proctor_pin) {
    return false;
  }

  // Bandingkan input pin dengan proctor_pin (abaikan besar/kecil huruf & spasi)
  const isValid = String(data.proctor_pin).trim().toUpperCase() === String(pin).trim().toUpperCase();
  await recordAuditEvent({
    eventType: isValid ? "proctor_unlock_success" : "proctor_unlock_failed",
    examId,
  });

  return isValid;
}

// ============================================================
// 7. MULAI PERCOBAAN ULANG (pengulangan ujian)
// ============================================================

/**
 * Mulai percobaan ulang untuk sesi yang sudah selesai. Kelayakan dicek ulang
 * di server (nilai < batas, jatah tersisa, waktu ujian masih ada, tanpa
 * essay). Status sesi TETAP final — jawaban & nilai terbaik tidak disentuh;
 * percobaan baru ditandai lewat percobaan_ke + ulang_status.
 */
export async function startRetake(sessionId: string): Promise<{ error?: string; redirect?: string }> {
  if (!sessionId) return { error: "Sesi tidak ditemukan" };
  const supabase = createServiceClient();

  const { data: session } = await supabase
    .from("student_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session) return { error: "Sesi tidak ditemukan" };

  // Sudah berjalan (mis. klik dua kali / buka ulang) → lanjutkan saja.
  if (isRetakeActive(session)) return { redirect: `/exam/${sessionId}` };

  const settings = await loadRetakeExamSettings(supabase, session.exam_id);
  if (!settings) return { error: "Pengulangan ujian belum tersedia untuk ujian ini." };

  const eligibility = getRetakeEligibility(settings, session, Date.now());
  if (!eligibility.eligible) {
    return {
      error: retakeReasonMessage(eligibility.reason, eligibility.threshold) ?? "Ujian ini tidak bisa diulang.",
    };
  }

  // Kill-switch pengajar tetap berlaku untuk percobaan ulang.
  try {
    const { data: act } = await supabase.from("exams").select("aktif").eq("id", session.exam_id).maybeSingle();
    if (act && act.aktif === false) {
      return { error: "Ujian sedang dinonaktifkan oleh pengajar. Hubungi pengawas." };
    }
  } catch { /* abaikan → anggap aktif */ }

  // Bersihkan sisa jawaban percobaan yang mungkin tertinggal.
  await supabase.from("student_retake_answers").delete().eq("session_id", sessionId);

  // Update bersyarat (ulang_status masih null & percobaan_ke belum berubah)
  // → klik ganda / dua tab tidak menambah jatah percobaan dua kali.
  const currentAttempt = Number(session.percobaan_ke) || 1;
  const { data: updated, error } = await supabase
    .from("student_sessions")
    .update({ percobaan_ke: currentAttempt + 1, ulang_status: "siap" })
    .eq("id", sessionId)
    .eq("percobaan_ke", currentAttempt)
    .is("ulang_status", null)
    .select("id");
  if (error) {
    console.error("Gagal memulai percobaan ulang:", error);
    return { error: "Gagal memulai percobaan ulang. Coba lagi." };
  }
  if (!updated || updated.length === 0) {
    // Kalah balapan dengan klik lain yang sudah memulai → lanjutkan saja.
    return { redirect: `/exam/${sessionId}` };
  }

  // Percobaan baru dimulai tanpa kunci anti-cheat sisa percobaan sebelumnya.
  const { error: lockErr } = await supabase
    .from("student_sessions")
    .update({ locked: false, lock_reason: null })
    .eq("id", sessionId);
  if (lockErr && !isUndefinedColumnError(lockErr)) {
    console.error("Gagal melepas kunci untuk percobaan ulang:", lockErr);
  }

  await recordAuditEvent({
    eventType: "exam_retake_start",
    examId: session.exam_id,
    sessionId,
    metadata: { attempt: currentAttempt + 1, previousBest: session.score },
  });

  return { redirect: `/exam/${sessionId}` };
}
