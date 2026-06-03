import * as mammoth from "mammoth";
import { parseTextToQuestions } from "./base-text-importer";
import { htmlToTextWithMarkers } from "./html-to-text";
import { uploadImportImage } from "./upload-image";
import type { ParsedQuestion } from "./types";

interface RawImage {
  buffer: Buffer;
  contentType: string;
}

/** Upload gambar yang benar-benar dipakai, lalu ganti gambarRef -> URL pada soal/opsi. */
async function resolveImageRefs(questions: ParsedQuestion[], images: RawImage[]): Promise<void> {
  const used = new Set<number>();
  for (const q of questions) {
    if (q.gambarRef !== undefined) used.add(q.gambarRef);
    for (const o of q.options) if (o.gambarRef !== undefined) used.add(o.gambarRef);
  }
  if (used.size === 0) return;

  const urlByIdx = new Map<number, string>();
  await Promise.all(
    [...used].map(async (idx) => {
      const img = images[idx];
      if (!img) return;
      const url = await uploadImportImage(img.buffer, img.contentType);
      if (url) urlByIdx.set(idx, url);
    })
  );

  for (const q of questions) {
    if (q.gambarRef !== undefined) {
      q.gambar = urlByIdx.get(q.gambarRef) ?? null;
      delete q.gambarRef;
    }
    for (const o of q.options) {
      if (o.gambarRef !== undefined) {
        o.gambar = urlByIdx.get(o.gambarRef) ?? null;
        delete o.gambarRef;
      }
    }
  }
}

export async function parseDocxBuffer(buffer: Buffer): Promise<{ data?: ParsedQuestion[]; error?: string }> {
  try {
    const images: RawImage[] = [];

    // Tanam penanda posisi [[IMG:n]] lewat atribut src tiap gambar.
    const convertImage = mammoth.images.imgElement(async (image) => {
      const buf = await image.readAsBuffer();
      const idx = images.push({ buffer: buf, contentType: image.contentType }) - 1;
      return { src: `[[IMG:${idx}]]` };
    });

    const result = await mammoth.convertToHtml({ buffer }, { convertImage });
    const text = htmlToTextWithMarkers(result.value);

    if (!text || text.trim() === "") {
      return { error: "Dokumen Word kosong atau tidak dapat dibaca teksnya." };
    }

    const questions = parseTextToQuestions(text, "docx");

    if (questions.length === 0) {
      return { error: "Tidak ada soal terdeteksi. Pastikan format penomoran sesuai (misal: 1. Teks Soal)." };
    }

    await resolveImageRefs(questions, images);

    return { data: questions };
  } catch (error) {
    console.error("Docx Import Error:", error);
    return { error: "Terjadi kesalahan saat memproses file Word." };
  }
}
