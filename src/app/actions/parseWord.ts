"use server";

import { getActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseDocxBuffer } from "@/lib/importers/docx-importer";
import type { ParsedQuestion } from "@/lib/importers/types";
import { MAX_IMPORT_QUESTIONS } from "@/lib/importers/validate-import";

export async function parseWordFile(
  examId: string,
  formData: FormData
): Promise<{ data?: ParsedQuestion[]; error?: string; notes?: string[] }> {
  try {
    const session = await getActiveUser();
    if (!session) {
      return { error: "Akses ditolak. Silakan login kembali." };
    }

    const file = formData.get("file") as File | null;
    if (!file) {
      return { error: "File tidak ditemukan." };
    }

    // Validasi Ekstensi
    if (!file.name.toLowerCase().endsWith(".docx")) {
      return { error: "Hanya file .docx yang didukung." };
    }

    // Validasi Ukuran (Maks 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return { error: "Ukuran file maksimal 5 MB." };
    }

    // Validasi Kepemilikan Exam
    const supabase = await createClient();
    const { data: exam, error: examErr } = await supabase
      .from("exams")
      .select("tipe_ujian, created_by")
      .eq("id", examId)
      .single();

    if (examErr || !exam) {
      return { error: "Ujian tidak ditemukan." };
    }

    if (exam.tipe_ujian !== "internal") {
      return { error: "Import hanya untuk ujian tipe internal." };
    }

    if (
      session.profile.role === "teacher" &&
      exam.created_by !== session.user.id
    ) {
      return { error: "Anda tidak memiliki akses ke ujian ini." };
    }

    // Proses File in-memory
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await parseDocxBuffer(buffer);
    if (result.data && result.data.length > MAX_IMPORT_QUESTIONS) {
      return { error: `Dokumen berisi ${result.data.length} soal. Maksimal ${MAX_IMPORT_QUESTIONS} soal per import.` };
    }
    return result;

  } catch (error: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
    console.error("Parse Word Error:", error);
    return { error: "Terjadi kesalahan sistem saat memproses file Word." };
  }
}
