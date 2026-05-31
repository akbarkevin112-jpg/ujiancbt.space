import * as mammoth from 'mammoth';
import { parseTextToQuestions } from "./base-text-importer";
import type { ParsedQuestion } from "./types";

export async function parseDocxBuffer(buffer: Buffer): Promise<{ data?: ParsedQuestion[]; error?: string }> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value;

    if (!text || text.trim() === "") {
      return { error: "Dokumen Word kosong atau tidak dapat dibaca teksnya." };
    }

    const questions = parseTextToQuestions(text, "docx");
    
    if (questions.length === 0) {
      return { error: "Tidak ada soal terdeteksi. Pastikan format penomoran sesuai (misal: 1. Teks Soal)." };
    }

    return { data: questions };
  } catch (error) {
    console.error("Docx Import Error:", error);
    return { error: "Terjadi kesalahan saat memproses file Word." };
  }
}
