import type { Exam, ExamPayload, FullExamQuestion } from "@/types";
import { normalizeDurasiPerSiswa } from "@/lib/exam-timing";

const DEFAULT_PREVIEW_MINUTES = 120;
const MIN_PREVIEW_MINUTES = 10;

/**
 * Susun ExamPayload palsu untuk pratinjau guru/admin, supaya halaman pratinjau
 * memakai komponen ujian siswa yang SAMA (header + timer, navigasi soal,
 * soal per halaman, gabung halaman, tombol Kumpulkan). Murni — tanpa DB.
 *
 * - Timer mulai dari sekarang dengan durasi = panjang jendela ujian asli
 *   (mode durasi per siswa: durasi per siswa).
 * - Tombol Kumpulkan langsung tampil (durasi minimal diabaikan).
 * - Kunci jawaban (is_correct) dibuang, sama seperti yang diterima siswa.
 * - Urutan soal asli (tanpa acak) agar guru mudah mencocokkan dengan daftar soal.
 */
export function buildPreviewPayload(
  exam: Exam,
  questions: FullExamQuestion[],
  nowMs: number = Date.now()
): ExamPayload {
  // Mode durasi per siswa: timer pratinjau = durasi tiap siswa, bukan jendela mulai.
  const perStudent = normalizeDurasiPerSiswa(exam.durasi_per_siswa);
  const windowMs = perStudent !== null
    ? perStudent * 60_000
    : new Date(exam.waktu_selesai).getTime() - new Date(exam.waktu_mulai).getTime();
  const durationMs = Number.isFinite(windowMs) && windowMs > 0
    ? Math.max(windowMs, MIN_PREVIEW_MINUTES * 60_000)
    : DEFAULT_PREVIEW_MINUTES * 60_000;

  return {
    session: {
      id: "preview",
      nama: "Pratinjau",
      kelas: "-",
      status: "in_progress",
      locked: false,
      lockReason: null,
      resumed: false,
    },
    exam: {
      id: exam.id,
      mapel: exam.mapel,
      waktu_mulai: new Date(nowMs - 1000).toISOString(),
      waktu_selesai: new Date(nowMs + durationMs).toISOString(),
      durasi_minimal_tombol_selesai: 0,
      tipe_ujian: exam.tipe_ujian,
      link_eksternal: exam.link_eksternal,
      allowed_extensions: exam.allowed_extensions || [],
      acak_soal: exam.acak_soal,
      acak_opsi: exam.acak_opsi,
      soal_per_halaman: Math.max(1, exam.soal_per_halaman || 1),
    },
    questions: questions.map((q) => ({
      ...q,
      jenis_soal: q.jenis_soal || "pilihan_ganda",
      options: (q.options ?? []).map((o) => ({
        id: o.id,
        question_id: o.question_id,
        teks_pilihan: o.teks_pilihan,
        gambar: o.gambar,
        created_at: o.created_at,
      })),
    })),
    savedAnswers: {},
    doubtedQuestions: [],
    serverTime: new Date(nowMs).toISOString(),
  };
}
