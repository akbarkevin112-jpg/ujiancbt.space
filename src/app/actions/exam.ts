"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { getGuardedExam, teacherHasEditGrant } from "@/lib/exam-access";
import { getLimitsFor, questionQuotaError } from "@/lib/entitlements";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { examConfigSchema } from "@/schemas";
import { normalizeRetakeSettings } from "@/lib/retake";
import { EXAM_CATEGORIES } from "@/types";

/**
 * Hitung jumlah ujian "aktif" (belum selesai & tidak diarsipkan, bukan bank) di
 * sebuah institusi — untuk menegakkan batas paket. Memakai service-role agar
 * tak terbatas RLS (hitung lintas-guru se-institusi). Fail-open: bila query
 * gagal (mis. kolom archived_at belum dimigrasi) → kembalikan 0 (tak memblok).
 */
async function countActiveExams(institutionId: string): Promise<number> {
  try {
    const svc = createServiceClient();
    const nowIso = new Date().toISOString();
    const base = () =>
      svc
        .from("exams")
        .select("id", { count: "exact", head: true })
        .eq("institution_id", institutionId)
        .neq("tipe_ujian", "bank")
        .gt("waktu_selesai", nowIso);
    const res = await base().is("archived_at", null);
    if (res.error) {
      // Kolom archived_at belum ada → ulangi tanpa filter arsip.
      const fb = await base();
      if (fb.error) return 0;
      return fb.count ?? 0;
    }
    return res.count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Hitung ujian yang DIBUAT (created_at) dalam 7 hari terakhir — untuk menegakkan
 * batas paket "ujian baru per minggu" (gratis). Fail-open seperti countActiveExams.
 */
async function countExamsCreatedSince(institutionId: string, sinceIso: string): Promise<number> {
  try {
    const svc = createServiceClient();
    const { count, error } = await svc
      .from("exams")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institutionId)
      .neq("tipe_ujian", "bank")
      .gte("created_at", sinceIso);
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

/** Durasi jendela ujian (waktu_selesai - waktu_mulai) dalam jam. */
function examDurationHours(waktuMulai: string, waktuSelesai: string): number {
  return (new Date(waktuSelesai).getTime() - new Date(waktuMulai).getTime()) / 3600000;
}

export interface ActionResponse {
  error?: string;
  success?: boolean;
}

/**
 * Deteksi error "kolom belum ada". supabase-js lewat PostgREST memvalidasi kolom
 * via schema cache, jadi kolom yang belum dimigrasi memunculkan `PGRST204`
 * (bukan `42703` Postgres). Tangani keduanya agar pola defensif tetap jalan.
 */
function isUndefinedColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /schema cache|could not find the .* column/i.test(error.message ?? "")
  );
}

/**
 * ISOLASI TENANT (defense-in-depth) untuk operasi massal ujian: batasi query
 * agar HANYA menyentuh ujian milik user — guru: created_by; admin: institusinya;
 * super_admin: tak di-scope. Tak mengandalkan RLS semata.
 */
function scopeExamMutation<Q>(
  query: Q,
  session: { user: { id: string }; profile: { role: string; institution_id?: string | null } }
): Q {
  const q = query as unknown as { eq(col: string, val: string): Q };
  if (session.profile.role === "teacher") {
    return q.eq("created_by", session.user.id);
  }
  if (session.profile.role === "admin") {
    return q.eq("institution_id", session.profile.institution_id ?? "00000000-0000-0000-0000-000000000000");
  }
  return query; // super_admin
}

/**
 * E2 — simpan mode peserta secara defensif (terpisah dari insert/update inti)
 * agar create/edit ujian tidak rusak bila kolom `peserta_mode` belum ada
 * (migrasi migration_e2_roster.sql belum dijalankan).
 */
async function applyPesertaMode(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | null,
  allowed: boolean
) {
  // Gating paket: mode 'roster' hanya untuk paket berbayar; selain itu 'bebas'.
  const mode = allowed && String(raw ?? "") === "roster" ? "roster" : "bebas";
  const { error } = await supabase.from("exams").update({ peserta_mode: mode }).eq("id", examId);
  // Kolom belum ada (migrasi belum jalan) → diam-diam dilewati.
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan mode peserta:", error);
  }
}

/**
 * Simpan KKM (0–100, default 75) secara defensif — terpisah dari insert/update inti
 * agar create/edit ujian tidak rusak bila kolom `kkm` belum ada.
 */
async function applyKkm(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | null,
  allowed: boolean
) {
  let kkm = Number(raw);
  if (!Number.isFinite(kkm)) kkm = 75;
  kkm = Math.max(0, Math.min(100, Math.round(kkm)));
  // Gating paket: KKM custom termasuk paket roster — paket gratis dikunci ke 75.
  if (!allowed) kkm = 75;
  const { error } = await supabase.from("exams").update({ kkm }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan KKM:", error);
  }
}

/**
 * Simpan kategori ujian (Ulangan Harian / STS / SAS) secara defensif — terpisah
 * dari insert/update inti agar aman bila kolom `kategori` belum ada (migrasi
 * belum dijalankan). Default 'ulangan_harian'.
 */
async function applyKategori(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | null
) {
  const allowed = EXAM_CATEGORIES as string[];
  const val = String(raw ?? "");
  const kategori = allowed.includes(val) ? val : "ulangan_harian";
  const { error } = await supabase.from("exams").update({ kategori }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan kategori ujian:", error);
  }
}

/** Folder ujian sah hanya bila milik sekolah yang sama (cegah memasukkan ujian ke folder sekolah lain). */
async function folderBelongsTo(folderId: string, institutionId: string): Promise<boolean> {
  const svc = createServiceClient();
  const { data, error } = await svc
    .from("exam_folders")
    .select("id")
    .eq("id", folderId)
    .eq("institution_id", institutionId)
    .maybeSingle();
  return !error && !!data;
}

/**
 * Simpan folder ujian dari form (defensif, terpisah dari insert/update inti).
 * Form hanya mengirim `folder_id` bila sekolah punya folder; tanpa field itu folder
 * tidak diubah. Nilai kosong = tanpa folder.
 */
async function applyFolder(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  formData: FormData,
  institutionId: string | null | undefined
) {
  if (!formData.has("folder_id")) return;
  const raw = String(formData.get("folder_id") ?? "").trim();
  let folderId: string | null = null;
  if (raw) {
    if (!institutionId || !(await folderBelongsTo(raw, institutionId))) return;
    folderId = raw;
  }
  const { error } = await supabase.from("exams").update({ folder_id: folderId }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan folder ujian:", error);
  }
}

/**
 * Simpan opsi minigame layar tunggu (default false) secara defensif — terpisah
 * dari insert/update inti agar aman bila kolom `allow_minigame` belum ada.
 */
async function applyMinigame(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | null,
  allowed: boolean
) {
  // Gating paket: minigame ruang tunggu hanya untuk paket Pro ke atas.
  const allow = allowed && String(raw ?? "") === "true";
  const { error } = await supabase.from("exams").update({ allow_minigame: allow }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan setelan minigame:", error);
  }
}

/**
 * Simpan opsi "tampilkan skor ke siswa" (default true) secara defensif — terpisah
 * dari insert/update inti agar aman bila kolom `tampilkan_skor` belum ada.
 * Field tidak terkirim (form lama) → tidak diubah.
 */
async function applyTampilkanSkor(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | null
) {
  if (raw === null) return;
  const tampil = String(raw) !== "false";
  const { error } = await supabase.from("exams").update({ tampilkan_skor: tampil }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan setelan tampilkan skor:", error);
  }
}

/**
 * Simpan "soal per halaman" (1–20, default 1) secara defensif — terpisah dari
 * insert/update inti agar create/edit ujian tidak rusak bila kolom
 * `soal_per_halaman` belum ada (migrasi belum dijalankan).
 */
async function applySoalPerHalaman(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  raw: FormDataEntryValue | number | null | undefined
) {
  let n = Number(raw);
  if (!Number.isFinite(n)) n = 1;
  n = Math.max(1, Math.min(20, Math.round(n)));
  const { error } = await supabase.from("exams").update({ soal_per_halaman: n }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan soal per halaman:", error);
  }
}

/** Nilai field form durasi_per_siswa → menit (number) atau null bila kosong/mati. */
function parseDurasiPerSiswaField(raw: FormDataEntryValue | null): number | null {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Simpan mode "durasi per siswa" (menit; null = mati) secara defensif —
 * terpisah dari insert/update inti agar create/edit tidak rusak bila
 * migration_durasi_per_siswa.sql belum dijalankan.
 */
async function applyDurasiPerSiswa(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  durasi: number | null
) {
  const { error } = await supabase.from("exams").update({ durasi_per_siswa: durasi }).eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan durasi per siswa:", error);
  } else if (error && durasi !== null) {
    console.error("Kolom durasi_per_siswa belum ada — jalankan migration_durasi_per_siswa.sql");
  }
}

/**
 * Simpan pengaturan pengulangan ujian (aktif, batas nilai 0–100 default 75,
 * maksimal 1–5 kali) secara defensif — terpisah dari insert/update inti agar
 * create/edit ujian tidak rusak bila kolomnya belum dimigrasi.
 */
async function applyUlang(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examId: string,
  formData: FormData
) {
  const { enabled, threshold, maxRetakes } = normalizeRetakeSettings({
    ulang_aktif: String(formData.get("ulang_aktif") ?? "") === "true",
    ulang_batas_nilai: formData.get("ulang_batas_nilai") === null ? null : Number(formData.get("ulang_batas_nilai")),
    ulang_maks: formData.get("ulang_maks") === null ? null : Number(formData.get("ulang_maks")),
  });
  const { error } = await supabase
    .from("exams")
    .update({ ulang_aktif: enabled, ulang_batas_nilai: threshold, ulang_maks: maxRetakes })
    .eq("id", examId);
  if (error && !isUndefinedColumnError(error)) {
    console.error("Gagal menyimpan pengaturan pengulangan ujian:", error);
  }
}

/**
 * Mengambil daftar ujian untuk DIKELOLA (edit/hapus/kelola soal).
 * Admin: semua ujian se-institusi (RLS). Guru: HANYA ujian MILIKNYA —
 * ujian yang sekadar dibagikan (akses rekap) sengaja TIDAK masuk sini, karena
 * RLS kini juga mengizinkan guru membaca ujian yang di-grant. Ujian dibagikan
 * tampil terpisah di /teacher/shared (hanya Monitor & Rekap).
 */
export async function getExams(includeBank = false) {
  const supabase = await createClient();
  let query = supabase
    .from("exams")
    .select("*")
    .order("created_at", { ascending: false });

  if (!includeBank) {
    query = query.neq("tipe_ujian", "bank");
  }

  // ISOLASI TENANT (jangan andalkan RLS): guru -> ujian miliknya; admin -> ujian
  // institusinya saja (cegah admin sekolah lain melihat ujian lintas-institusi).
  const session = await getActiveUser();
  if (session?.profile.role === "teacher") {
    query = query.eq("created_by", session.user.id);
  } else if (session?.profile.role === "admin") {
    query = query.eq("institution_id", session.profile.institution_id ?? "00000000-0000-0000-0000-000000000000");
  }

  const { data, error } = await query;

  if (error) {
    console.error("Gagal mengambil data ujian:", error);
    return [];
  }

  return data;
}

/**
 * Mengambil hanya bank soal.
 */
export async function getBankExams() {
  const supabase = await createClient();
  // ISOLASI TENANT: bank soal hanya milik institusi user (jangan andalkan RLS).
  const session = await getActiveUser();
  const institutionId = session?.profile.institution_id ?? null;
  let query = supabase
    .from("exams")
    .select("*")
    .eq("tipe_ujian", "bank")
    .order("created_at", { ascending: false });
  if (session?.profile.role !== "super_admin") {
    query = query.eq("institution_id", institutionId ?? "00000000-0000-0000-0000-000000000000");
  }
  const { data, error } = await query;

  if (error) {
    console.error("Gagal mengambil bank soal:", error);
    return [];
  }
  return data;
}

/**
 * Meng-kloning bank soal ke ujian internal milik guru.
 */
export async function cloneBankSoal(bankExamId: string): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();

  // 1. Fetch bank exam
  const { data: bank, error: bankErr } = await supabase
    .from("exams")
    .select("*")
    .eq("id", bankExamId)
    .single();

  if (bankErr || !bank) return { error: "Bank Soal tidak ditemukan" };
  if (bank.tipe_ujian !== 'bank') return { error: "Ini bukan Bank Soal" };

  // 2. Fetch questions and options
  const { data: questions, error: qErr } = await supabase
    .from("questions")
    .select("*, options(*)")
    .eq("exam_id", bankExamId);

  if (qErr) return { error: "Gagal mengambil soal dari bank" };

  // Kuota soal paket: kloning menambah soal sebanyak isi bank.
  if (session.profile.role !== "super_admin") {
    const quotaError = await questionQuotaError(session.profile.institution_id, questions?.length ?? 0);
    if (quotaError) return { error: quotaError };
  }

  // 3. Create new exam for teacher
  const newToken = Math.random().toString(36).substring(2, 8).toUpperCase();
  const now = new Date();
  const endTime = new Date(now.getTime() + 1000 * 60 * 60 * 2); // default 2 jam

  const cleanMapelName = bank.mapel.replace("BANK SOAL: ", "");

  const { data: newExam, error: newExamErr } = await supabase.from("exams").insert({
    mapel: `(Kloning) ${cleanMapelName}`,
    tipe_ujian: 'internal',
    token: newToken,
    waktu_mulai: now.toISOString(),
    waktu_selesai: endTime.toISOString(),
    durasi_minimal_tombol_selesai: 0,
    proctor_pin: '123456',
    created_by: session.user.id,
    institution_id: session.profile.institution_id,
  }).select().single();

  if (newExamErr) return { error: "Gagal membuat ujian baru" };

  // 4. Copy questions and options
  if (questions && questions.length > 0) {
    for (const q of questions) {
      const { data: newQ, error: newQErr } = await supabase.from("questions").insert({
        exam_id: newExam.id,
        teks_soal: q.teks_soal,
        gambar: q.gambar,
        bobot: q.bobot,
        order_num: q.order_num
      }).select().single();

      if (newQErr) continue;
      
      if (q.options && q.options.length > 0) {
        const newOptions = q.options.map((opt: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => ({
          question_id: newQ.id,
          teks_pilihan: opt.teks_pilihan,
          gambar: opt.gambar ?? null,
          is_correct: opt.is_correct
        }));
        await supabase.from("options").insert(newOptions);
      }
    }
  }

  revalidatePath(`/${session.profile.role}/exams`);
  redirect(`/${session.profile.role}/exams/${newExam.id}/questions`);
}

/**
 * Mengambil satu ujian berdasarkan ID.
 */
export async function getExamById(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exams")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("Gagal mengambil ujian:", error);
    return null;
  }

  // ISOLASI TENANT: admin hanya boleh mengakses ujian institusinya sendiri.
  const session = await getActiveUser();
  if (
    session?.profile.role === "admin" &&
    data?.institution_id &&
    data.institution_id !== session.profile.institution_id
  ) {
    return null;
  }

  return data;
}

/**
 * Normalisasi kategori dari form menjadi nilai sah untuk dipakai di query-string
 * redirect, agar setelah simpan kembali ke laman kategori yang sama (UH/STS/SAS/
 * Remedial), bukan ke "Semua Ujian".
 */
function kategoriParam(raw: FormDataEntryValue | null): string {
  const v = String(raw ?? "");
  return (EXAM_CATEGORIES as string[]).includes(v) ? v : "ulangan_harian";
}

/**
 * Membuat ujian baru.
 */
export async function createExam(
  prevState: ActionResponse,
  formData: FormData
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const rawData = {
    mapel: formData.get("mapel"),
    tipe_ujian: formData.get("tipe_ujian"),
    link_eksternal: formData.get("link_eksternal") || null,
    waktu_mulai: formData.get("waktu_mulai"),
    waktu_selesai: formData.get("waktu_selesai"),
    durasi_minimal_tombol_selesai: Number(
      formData.get("durasi_minimal_tombol_selesai")
    ),
    proctor_pin: formData.get("proctor_pin"),
    token: formData.get("token"), // Note: we need to handle token separately as it's not in examConfigSchema directly, wait actually it should be.
    allowed_extensions: formData.getAll("allowed_extensions"),
    acak_soal: formData.get("acak_soal") === "true",
    acak_opsi: formData.get("acak_opsi") === "true",
    durasi_per_siswa: parseDurasiPerSiswaField(formData.get("durasi_per_siswa")),
  };

  // Kita perlu menambahkan validasi token manual atau update schema.
  // Tapi untuk sekarang kita validasi config schema utama, plus manual token.
  
  if (!rawData.token || typeof rawData.token !== "string") {
    return { error: "Token wajib diisi" };
  }

  const parsed = examConfigSchema.safeParse(rawData);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }
  // durasi_per_siswa disimpan terpisah (kolom additive, defensif).
  const { durasi_per_siswa: durasiPerSiswa, ...examCore } = parsed.data;

  if (!session.profile.institution_id) {
    return { error: "Akun belum terhubung ke sekolah. Hubungi admin." };
  }

  // Gating paket: batasi jumlah ujian aktif (paket gratis = 1). Cegah pembuatan
  // ujian baru bila kuota aktif sudah penuh (ujian lama tetap utuh).
  const limits = await getLimitsFor(session.profile.institution_id);
  if (limits.maxActiveExams != null) {
    const active = await countActiveExams(session.profile.institution_id);
    if (active >= limits.maxActiveExams) {
      return {
        error: `Paket Anda dibatasi ${limits.maxActiveExams} ujian aktif. Selesaikan atau arsipkan ujian yang masih berjalan, atau upgrade paket untuk ujian tanpa batas.`,
      };
    }
  }

  if (limits.maxExamDurationHours != null) {
    const hours = examDurationHours(parsed.data.waktu_mulai, parsed.data.waktu_selesai);
    if (hours > limits.maxExamDurationHours) {
      return {
        error: `Paket Anda membatasi jendela waktu ujian maksimal ${limits.maxExamDurationHours} jam. Perpendek rentang waktu mulai–selesai, atau upgrade paket.`,
      };
    }
  }

  if (limits.maxNewExamsPerWeek != null) {
    const sinceIso = new Date(Date.now() - 7 * 86400000).toISOString();
    const recent = await countExamsCreatedSince(session.profile.institution_id, sinceIso);
    if (recent >= limits.maxNewExamsPerWeek) {
      return {
        error: `Paket Anda dibatasi ${limits.maxNewExamsPerWeek} ujian baru per minggu. Coba lagi nanti, atau upgrade paket untuk ujian tanpa batas.`,
      };
    }
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("exams")
    .insert({
      ...examCore,
      token: rawData.token,
      created_by: session.user.id,
      institution_id: session.profile.institution_id,
    })
    .select("id")
    .single();

  if (error) {
    console.error("Error creating exam:", error);
    if (error.code === "23505") {
      return { error: "Token ini sudah digunakan. Silakan buat yang lain." };
    }
    return { error: "Gagal membuat ujian" };
  }

  if (created?.id) {
    await applyPesertaMode(supabase, created.id, formData.get("peserta_mode"), limits.canRoster);
    await applyKkm(supabase, created.id, formData.get("kkm"), limits.canRoster);
    await applyKategori(supabase, created.id, formData.get("kategori"));
    await applyFolder(supabase, created.id, formData, session.profile.institution_id);
    await applyMinigame(supabase, created.id, formData.get("allow_minigame"), limits.canMinigame);
    await applyTampilkanSkor(supabase, created.id, formData.get("tampilkan_skor"));
    await applySoalPerHalaman(supabase, created.id, formData.get("soal_per_halaman"));
    await applyUlang(supabase, created.id, formData);
    await applyDurasiPerSiswa(supabase, created.id, durasiPerSiswa);
  }

  revalidatePath(`/${session.profile.role}/exams`);
  // Kembali ke laman kategori ujian yang baru dibuat (bukan "Semua Ujian").
  redirect(`/${session.profile.role}/exams?kategori=${kategoriParam(formData.get("kategori"))}`);
}

/**
 * Mengubah data ujian.
 */
export async function updateExam(
  id: string,
  prevState: ActionResponse,
  formData: FormData
): Promise<ActionResponse> {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  // Otorisasi EDIT (fail-closed): pembuat / admin se-institusi / super_admin /
  // guru yang di-grant akses EDIT. Update via service-role (field dikontrol)
  // agar grantee tak bisa mengubah created_by/institution_id (anti eskalasi).
  const guarded = await getGuardedExam(id, "edit");
  if (!guarded) {
    return { error: "Anda tidak memiliki akses untuk mengubah ujian ini" };
  }

  const rawData = {
    mapel: formData.get("mapel"),
    tipe_ujian: formData.get("tipe_ujian"),
    link_eksternal: formData.get("link_eksternal") || null,
    waktu_mulai: formData.get("waktu_mulai"),
    waktu_selesai: formData.get("waktu_selesai"),
    durasi_minimal_tombol_selesai: Number(
      formData.get("durasi_minimal_tombol_selesai")
    ),
    proctor_pin: formData.get("proctor_pin"),
    token: formData.get("token"),
    allowed_extensions: formData.getAll("allowed_extensions"),
    acak_soal: formData.get("acak_soal") === "true",
    acak_opsi: formData.get("acak_opsi") === "true",
    durasi_per_siswa: parseDurasiPerSiswaField(formData.get("durasi_per_siswa")),
  };

  if (!rawData.token || typeof rawData.token !== "string") {
    return { error: "Token wajib diisi" };
  }

  const parsed = examConfigSchema.safeParse(rawData);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0]?.message ?? "Input tidak valid";
    return { error: firstError };
  }
  // durasi_per_siswa disimpan terpisah (kolom additive, defensif).
  const { durasi_per_siswa: durasiPerSiswa, ...examCore } = parsed.data;

  // Gating paket mengikuti institusi pemilik ujian (bukan editor yang di-grant).
  const limits = await getLimitsFor(guarded.institution_id);
  if (limits.maxExamDurationHours != null) {
    const hours = examDurationHours(parsed.data.waktu_mulai, parsed.data.waktu_selesai);
    if (hours > limits.maxExamDurationHours) {
      return {
        error: `Paket Anda membatasi jendela waktu ujian maksimal ${limits.maxExamDurationHours} jam. Perpendek rentang waktu mulai–selesai, atau upgrade paket.`,
      };
    }
  }

  // Service-role: kita sudah otorisasi via getGuardedExam("edit") di atas, dan
  // hanya menulis field konfigurasi (tanpa created_by/institution_id).
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("exams")
    .update({
      ...examCore,
      token: rawData.token,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    console.error("Error updating exam:", error);
    if (error.code === "23505") {
      return { error: "Token ini sudah digunakan. Silakan buat yang lain." };
    }
    return { error: "Gagal menyimpan perubahan" };
  }

  await applyPesertaMode(supabase, id, formData.get("peserta_mode"), limits.canRoster);
  await applyKkm(supabase, id, formData.get("kkm"), limits.canRoster);
  await applyKategori(supabase, id, formData.get("kategori"));
  await applyFolder(supabase, id, formData, session.profile.institution_id);
  await applyMinigame(supabase, id, formData.get("allow_minigame"), limits.canMinigame);
  await applyTampilkanSkor(supabase, id, formData.get("tampilkan_skor"));
  await applySoalPerHalaman(supabase, id, formData.get("soal_per_halaman"));
  await applyUlang(supabase, id, formData);
  await applyDurasiPerSiswa(supabase, id, durasiPerSiswa);

  revalidatePath(`/${session.profile.role}/exams`);
  // Guru yang di-grant edit (bukan pembuat) → kembalikan ke "Ujian Dibagikan"
  // (ujian ini tak muncul di daftar ujian miliknya).
  const granteeEditor = session.profile.role === "teacher" && guarded.created_by !== session.user.id;
  revalidatePath("/teacher/shared");
  redirect(
    granteeEditor
      ? "/teacher/shared"
      : `/${session.profile.role}/exams?kategori=${kategoriParam(formData.get("kategori"))}`
  );
}

/**
 * Menghapus ujian berdasarkan ID.
 */
export async function deleteExam(id: string) {
  const session = await getActiveUser();
  if (!session) {
    return { error: "Akses ditolak" };
  }

  const supabase = await createClient();
  await recordAuditEvent({
    eventType: "exam_deleted",
    actorUserId: session.user.id,
    examId: id,
  });

  let delQuery = supabase.from("exams").delete().eq("id", id);
  delQuery = scopeExamMutation(delQuery, session);
  const { error } = await delQuery;

  if (error) {
    console.error("Gagal menghapus ujian:", error);
    return { error: "Gagal menghapus ujian" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/** Hapus banyak ujian sekaligus (RLS memastikan hanya milik sendiri/instansi). */
export async function bulkDeleteExams(ids: string[]) {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Tidak ada ujian dipilih" };

  const supabase = await createClient();
  for (const id of ids) {
    await recordAuditEvent({ eventType: "exam_deleted", actorUserId: session.user.id, examId: id });
  }

  let delQuery = supabase.from("exams").delete().in("id", ids);
  delQuery = scopeExamMutation(delQuery, session);
  const { error } = await delQuery;
  if (error) {
    console.error("Gagal menghapus ujian (bulk):", error);
    return { error: "Gagal menghapus sebagian ujian" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/**
 * Arsipkan / pulihkan ujian (satuan atau beberapa sekaligus).
 * `archived=true` mengisi archived_at (disembunyikan dari daftar aktif);
 * `archived=false` mengosongkannya (memulihkan). RLS memastikan hanya
 * ujian milik sendiri/instansi yang terpengaruh. Defensif: bila kolom
 * archived_at belum ada, beri pesan untuk menjalankan migrasi.
 */
export async function bulkSetExamArchived(ids: string[], archived: boolean) {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Tidak ada ujian dipilih" };

  const supabase = await createClient();
  let arcQuery = supabase
    .from("exams")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .in("id", ids);
  arcQuery = scopeExamMutation(arcQuery, session);
  const { error } = await arcQuery;

  if (error) {
    if (isUndefinedColumnError(error)) {
      return { error: "Kolom arsip belum ada di database. Jalankan migration_arsip_ujian.sql di Supabase SQL Editor dulu." };
    }
    console.error("Gagal mengubah status arsip ujian:", error);
    return { error: archived ? "Gagal mengarsipkan ujian" : "Gagal memulihkan ujian" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/**
 * Nonaktifkan / aktifkan kembali ujian (satuan atau beberapa sekaligus).
 * `aktif=false` MEMBLOKIR siswa masuk/melanjutkan ujian (kill-switch) tanpa
 * menghapus data; `aktif=true` mengaktifkan kembali. Berbeda dari arsip (yang
 * sekadar menyembunyikan dari daftar). RLS + scopeExamMutation memastikan hanya
 * ujian milik sendiri/instansi. Defensif: bila kolom `aktif` belum ada, minta
 * menjalankan migrasi.
 */
export async function setExamActive(ids: string[], aktif: boolean) {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Tidak ada ujian dipilih" };

  const supabase = await createClient();
  let q = supabase.from("exams").update({ aktif }).in("id", ids);
  q = scopeExamMutation(q, session);
  const { error } = await q;
  if (error) {
    if (isUndefinedColumnError(error)) {
      return { error: "Kolom 'aktif' belum ada di database. Jalankan migration_nonaktif_ujian.sql di Supabase SQL Editor dulu." };
    }
    console.error("Gagal mengubah status aktif ujian:", error);
    return { error: aktif ? "Gagal mengaktifkan ujian" : "Gagal menonaktifkan ujian" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/** Pindahkan banyak ujian ke satu kategori (UH/STS/SAS) sekaligus. */
export async function bulkSetExamCategory(ids: string[], rawKategori: string) {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Tidak ada ujian dipilih" };

  const allowed = EXAM_CATEGORIES as string[];
  const kategori = allowed.includes(rawKategori) ? rawKategori : "ulangan_harian";

  const supabase = await createClient();
  let catQuery = supabase.from("exams").update({ kategori }).in("id", ids);
  catQuery = scopeExamMutation(catQuery, session);
  const { error } = await catQuery;
  if (error) {
    if (isUndefinedColumnError(error)) {
      return { error: "Kolom kategori belum ada di database. Jalankan migration_kategori_ujian.sql di Supabase SQL Editor dulu." };
    }
    if (error.code === "23514") {
      return { error: "Kategori 'Remedial' belum aktif di database. Jalankan migration_remedial_kategori.sql di Supabase SQL Editor dulu." };
    }
    console.error("Gagal memindah kategori ujian (bulk):", error);
    return { error: "Gagal memindah kategori ujian" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/**
 * Masukkan banyak ujian ke satu folder sekolah (folderId null = keluarkan dari folder).
 * Guru hanya bisa memindahkan ujian miliknya; admin ujian mana pun di sekolahnya.
 */
export async function bulkSetExamFolder(ids: string[], folderId: string | null) {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };
  if (!Array.isArray(ids) || ids.length === 0) return { error: "Tidak ada ujian dipilih" };

  if (folderId) {
    const institutionId = session.profile.institution_id;
    if (!institutionId || !(await folderBelongsTo(folderId, institutionId))) {
      return { error: "Folder tidak ditemukan." };
    }
  }

  const supabase = await createClient();
  let folderQuery = supabase.from("exams").update({ folder_id: folderId }).in("id", ids);
  folderQuery = scopeExamMutation(folderQuery, session);
  const { error } = await folderQuery;
  if (error) {
    if (isUndefinedColumnError(error)) {
      return { error: "Fitur folder belum aktif. Jalankan migration_exam_folders.sql di Supabase SQL Editor dulu." };
    }
    console.error("Gagal memindah ujian ke folder (bulk):", error);
    return { error: "Gagal memindah ujian ke folder" };
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { success: true };
}

/**
 * Menduplikat satu ujian (beserta seluruh soal & opsinya) dan menempatkannya
 * pada kategori tujuan (UH / STS / SAS / Remedial). Cocok untuk membuat ujian
 * Remedial dari ujian yang sudah ada. Token baru digenerate agar tidak bentrok;
 * jadwal & token salinan sebaiknya disesuaikan lagi sebelum dipakai.
 *
 * Pola defensif mengikuti createExam: insert kolom inti dulu, lalu kolom
 * opsional (kategori/kkm/peserta_mode/allow_minigame) di-set terpisah agar aman
 * bila migrasi terkait belum dijalankan.
 */
export async function duplicateExam(
  examId: string,
  targetKategori?: string
): Promise<{ error?: string; warning?: string; newId?: string }> {
  const session = await getActiveUser();
  if (!session) return { error: "Akses ditolak" };

  const supabase = await createClient();

  // Ambil ujian sumber + isolasi tenant (jangan andalkan RLS semata).
  const { data: src, error: srcErr } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .single();
  if (srcErr || !src) return { error: "Ujian tidak ditemukan" };
  if (session.profile.role === "teacher" && src.created_by !== session.user.id) {
    // Guru ber-akses EDIT boleh menduplikat (salinan jadi miliknya). Cuma-rekap /
    // non-grant tetap tidak boleh.
    const canEdit = await teacherHasEditGrant(examId, session.user.id);
    if (!canEdit) return { error: "Hanya pembuat ujian atau guru ber-akses edit yang bisa menduplikat" };
  }
  if (
    session.profile.role === "admin" &&
    src.institution_id &&
    src.institution_id !== session.profile.institution_id
  ) {
    return { error: "Anda tidak memiliki akses ke ujian ini" };
  }

  const institutionId = src.institution_id ?? session.profile.institution_id ?? null;

  // Gating paket: duplikat = ujian baru → hormati batas ujian aktif & kuota mingguan.
  if (institutionId) {
    const limits = await getLimitsFor(institutionId);
    if (limits.maxActiveExams != null) {
      const active = await countActiveExams(institutionId);
      if (active >= limits.maxActiveExams) {
        return {
          error: `Paket Anda dibatasi ${limits.maxActiveExams} ujian aktif. Arsipkan/selesaikan ujian lain atau upgrade paket sebelum menduplikat.`,
        };
      }
    }
    if (limits.maxNewExamsPerWeek != null) {
      const sinceIso = new Date(Date.now() - 7 * 86400000).toISOString();
      const recent = await countExamsCreatedSince(institutionId, sinceIso);
      if (recent >= limits.maxNewExamsPerWeek) {
        return {
          error: `Paket Anda dibatasi ${limits.maxNewExamsPerWeek} ujian baru per minggu. Coba lagi nanti, atau upgrade paket sebelum menduplikat.`,
        };
      }
    }
    // Kuota soal: salinan menambah soal sebanyak isi ujian sumber.
    if (limits.questionLimit != null && session.profile.role !== "super_admin") {
      const { count: srcCount } = await supabase
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("exam_id", examId);
      const quotaError = await questionQuotaError(institutionId, srcCount ?? 0);
      if (quotaError) return { error: quotaError };
    }
  }

  const allowedCats = EXAM_CATEGORIES as string[];
  const kategori =
    targetKategori && allowedCats.includes(targetKategori)
      ? targetKategori
      : (src.kategori ?? "ulangan_harian");

  const newToken = Math.random().toString(36).substring(2, 8).toUpperCase();

  // 1. Insert kolom inti (yang pasti ada).
  const { data: newExam, error: insErr } = await supabase
    .from("exams")
    .insert({
      mapel: `${src.mapel} (Salinan)`,
      tipe_ujian: src.tipe_ujian,
      link_eksternal: src.link_eksternal ?? null,
      token: newToken,
      waktu_mulai: src.waktu_mulai,
      waktu_selesai: src.waktu_selesai,
      durasi_minimal_tombol_selesai: src.durasi_minimal_tombol_selesai,
      proctor_pin: src.proctor_pin ?? null,
      allowed_extensions: src.allowed_extensions ?? null,
      acak_soal: src.acak_soal,
      acak_opsi: src.acak_opsi,
      created_by: session.user.id,
      institution_id: institutionId,
    })
    .select("id")
    .single();

  if (insErr || !newExam) {
    console.error("Gagal menduplikat ujian:", insErr);
    if (insErr?.code === "23505") return { error: "Token bentrok saat menduplikat. Coba lagi." };
    return { error: "Gagal menduplikat ujian" };
  }

  // 2. Set kategori tujuan (defensif). Deteksi check-violation → minta migrasi.
  let warning: string | undefined;
  {
    const { error } = await supabase.from("exams").update({ kategori }).eq("id", newExam.id);
    if (error) {
      if (error.code === "23514") {
        warning =
          "Salinan dibuat, tapi kategori 'Remedial' belum aktif di database — salinan masuk ke Ulangan Harian. Jalankan migration_remedial_kategori.sql lalu pindahkan.";
      } else if (!isUndefinedColumnError(error)) {
        console.error("Set kategori salinan gagal:", error);
      }
    }
  }

  // 3. Salin kolom opsional lain (defensif; abaikan bila kolomnya belum ada).
  for (const [col, val] of [
    ["kkm", src.kkm],
    ["peserta_mode", src.peserta_mode],
    ["allow_minigame", src.allow_minigame],
    ["tampilkan_skor", src.tampilkan_skor],
    ["soal_per_halaman", src.soal_per_halaman],
    ["durasi_per_siswa", src.durasi_per_siswa],
    ["ulang_aktif", src.ulang_aktif],
    ["ulang_batas_nilai", src.ulang_batas_nilai],
    ["ulang_maks", src.ulang_maks],
    // Folder milik sekolah yang sama dengan sumber → salinan tetap di folder itu.
    ["folder_id", src.institution_id === institutionId ? src.folder_id : null],
  ] as const) {
    if (val === undefined || val === null) continue;
    const { error } = await supabase.from("exams").update({ [col]: val }).eq("id", newExam.id);
    if (error && !isUndefinedColumnError(error)) console.error(`Salin ${col} gagal:`, error);
  }

  // 4. Salin soal + opsi (lengkap: jenis_soal, allowed_extensions, terikat_sebelumnya).
  const { data: questions, error: qErr } = await supabase
    .from("questions")
    .select("*, options(*)")
    .eq("exam_id", examId)
    .order("order_num", { ascending: true });

  if (qErr) {
    console.error("Gagal mengambil soal sumber saat duplikat:", qErr);
    return { newId: newExam.id, warning: warning ?? "Ujian terduplikat, tetapi sebagian soal mungkin gagal disalin." };
  }

  for (const q of questions ?? []) {
    const { data: newQ, error: nqErr } = await supabase
      .from("questions")
      .insert({
        exam_id: newExam.id,
        teks_soal: q.teks_soal,
        gambar: q.gambar ?? null,
        bobot: q.bobot,
        jenis_soal: q.jenis_soal,
        order_num: q.order_num,
        allowed_extensions: q.allowed_extensions ?? null,
        terikat_sebelumnya: q.terikat_sebelumnya ?? false,
        // Kolom baru hanya ikut bila ada di sumber (select * → sudah dimigrasi).
        ...(typeof q.bobot_manual === "boolean" ? { bobot_manual: q.bobot_manual } : {}),
        ...(typeof q.kunci_nomor === "boolean" ? { kunci_nomor: q.kunci_nomor } : {}),
      })
      .select("id")
      .single();
    if (nqErr || !newQ) {
      console.error("Gagal menyalin soal:", nqErr);
      continue;
    }
    const opts = (q.options ?? []) as Array<{ teks_pilihan: string; gambar: string | null; is_correct: boolean }>;
    if (opts.length > 0) {
      const { error: oErr } = await supabase.from("options").insert(
        opts.map((o) => ({
          question_id: newQ.id,
          teks_pilihan: o.teks_pilihan,
          gambar: o.gambar ?? null,
          is_correct: o.is_correct,
        }))
      );
      if (oErr) console.error("Gagal menyalin opsi:", oErr);
    }
  }

  revalidatePath(`/${session.profile.role}/exams`);
  return { newId: newExam.id, warning };
}
