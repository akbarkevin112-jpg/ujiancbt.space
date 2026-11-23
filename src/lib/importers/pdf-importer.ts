import pdfParse from "pdf-parse";
import { parseTextToQuestions } from "./base-text-importer";
import { cleanImportedQuestions } from "./clean-text";
import type { ParsedQuestion } from "./types";

export async function parsePdfBuffer(buffer: Buffer): Promise<{ data?: ParsedQuestion[]; error?: string }> {
  try {
    const data = await pdfParse(buffer);
    const text = data.text;

    // Deteksi PDF Scan (minim teks, biasanya hanya hasil OCR yang kacau atau tidak ada sama sekali)
    // Threshold sederhana: Jika panjang teks kurang dari 50 karakter padahal itu file PDF soal, kemungkinan besar itu scan gambar.
    if (!text || text.trim().length < 50) {
      return { error: "Dokumen PDF sepertinya berupa gambar/scan. Harap gunakan PDF hasil export teks asli." };
    }

    const questions = cleanImportedQuestions(parseTextToQuestions(text, "pdf"));
    
    if (questions.length === 0) {
      return { error: "Tidak ada soal terdeteksi. Pastikan format penomoran sesuai (misal: 1. Teks Soal)." };
    }

    return { data: questions };
  } catch (error) {
    console.error("PDF Import Error:", error);
    return { error: "Terjadi kesalahan saat memproses file PDF." };
  }
}
