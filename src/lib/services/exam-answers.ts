// Ambil semua jawaban siswa untuk satu ujian — SEKALI per permintaan halaman.
//
// Halaman Rekap Hasil memanggil getExamResults (tabel) DAN getQuestionRecap (panel
// "Soal di Penilaian"); dulu keduanya menarik seluruh jawaban siswa sendiri-sendiri
// (data terbesar di halaman itu, ±ratusan KB per buka untuk ujian 100 siswa). React
// `cache` membuat keduanya memakai hasil yang sama dalam satu render.
//
// Modul biasa (BUKAN "use server"): pemanggil wajib sudah memeriksa hak akses.

import { cache } from "react";
import { createServiceClient } from "@/lib/supabase/server";
import { selectAllRows } from "@/lib/supabase/select-all";

export interface ExamAnswerRow {
  session_id: string;
  question_id: string;
  option_id: string | null;
  jawaban_teks: string | null;
  jawaban_json: unknown;
  nilai_diperoleh: number | null;
}

export const loadExamAnswerRows = cache(
  async (examId: string): Promise<{ rows: ExamAnswerRow[]; error: boolean }> => {
    const svc = createServiceClient();
    const { data: sessions, error: sesErr } = await selectAllRows<{ id: string }>((f, t) =>
      svc.from("student_sessions").select("id").eq("exam_id", examId).order("id").range(f, t)
    );
    if (sesErr) return { rows: [], error: true };
    const ids = (sessions || []).map((s) => s.id);
    if (ids.length === 0) return { rows: [], error: false };

    // Paginasi: jawaban = sesi × soal bisa jauh > 1000 baris.
    const { data, error } = await selectAllRows<ExamAnswerRow>((f, t) =>
      svc
        .from("student_answers")
        .select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh")
        .in("session_id", ids)
        .order("id")
        .range(f, t)
    );
    return { rows: (data || []) as ExamAnswerRow[], error: Boolean(error) };
  }
);
