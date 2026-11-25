"use client";

import React, { useRef, useState } from "react";
import type { ParsedQuestion } from "@/lib/importers/types";
import { parseWordFile } from "@/app/actions/parseWord";
import { withTimeout } from "@/lib/promise-timeout";

import FormatGuideModal from "./FormatGuideModal";

interface WordParserProps {
  examId: string;
  /** `notes` = catatan pemeriksa otomatis tingkat dokumen (lihat import-audit). */
  onParsed: (questions: ParsedQuestion[], notes?: string[]) => void;
  onError: (error: string) => void;
}

// Template Word siap pakai (dibuat oleh scripts/build-word-templates.mjs, diuji di word-templates.test.ts).
const WORD_TEMPLATES = [
  { file: "template-soal-lengkap.docx", label: "Lengkap (semua jenis)", name: "Template Soal - Lengkap.docx" },
  { file: "template-pilihan-ganda.docx", label: "Pilihan Ganda", name: "Template Soal - Pilihan Ganda.docx" },
  { file: "template-pg-kompleks.docx", label: "PG Kompleks", name: "Template Soal - PG Kompleks.docx" },
  { file: "template-benar-salah.docx", label: "Benar/Salah", name: "Template Soal - Benar Salah.docx" },
  { file: "template-isian-singkat.docx", label: "Isian Singkat", name: "Template Soal - Isian Singkat.docx" },
  { file: "template-menjodohkan.docx", label: "Menjodohkan", name: "Template Soal - Menjodohkan.docx" },
  { file: "template-essay.docx", label: "Essay", name: "Template Soal - Essay.docx" },
];

export default function WordParser({ examId, onParsed, onError }: WordParserProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenTemplateGuide = () => {
    setIsModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsProcessing(true);

    // Cek ukuran di klien dulu (server action ditolak framework bila > batas).
    if (file.size > 5 * 1024 * 1024) {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onError("Ukuran file maksimal 5 MB. Kompres dokumen (mis. perkecil gambar) lalu coba lagi.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await withTimeout(
        parseWordFile(examId, formData),
        120000,
        "Proses impor terlalu lama / koneksi terputus. Coba lagi."
      );
      if (result.error) onError(result.error);
      else if (result.data) onParsed(result.data, result.notes ?? []);
    } catch (err) {
      console.error("Word import gagal:", err);
      onError(
        err instanceof Error && err.message.includes("terlalu lama")
          ? err.message
          : "Gagal memproses file (koneksi terputus atau server sedang diperbarui). Coba lagi sebentar."
      );
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-text-muted)]">
          Unggah file Word (.docx) yang berisi data soal. Gunakan format penomoran dan abjad opsi standar.
        </p>
        <button
          onClick={handleOpenTemplateGuide}
          className="flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-light)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
            <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clipRule="evenodd" />
          </svg>
          Lihat Format Word
        </button>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <p className="text-sm font-semibold text-[var(--color-text)]">Unduh template Word</p>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          Ganti contoh soal di dalamnya dengan soal Anda, simpan, lalu unggah di bawah. Petunjuk singkat ada di bagian atas tiap halaman.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {WORD_TEMPLATES.map((t, i) => (
            <a
              key={t.file}
              href={`/templates/${t.file}`}
              download={t.name}
              className={
                i === 0
                  ? "inline-flex items-center gap-1.5 rounded-lg bg-gradient-brand px-3 py-1.5 text-xs font-semibold text-white shadow-token-sm transition-opacity hover:opacity-90"
                  : "inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
              }
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
                <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
                <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
              </svg>
              {t.label}
            </a>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="mb-4 h-10 w-10 text-[var(--color-text-muted)]">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
        </svg>
        <p className="text-sm text-[var(--color-text-muted)]">
          {fileName ? fileName : "Pilih atau letakkan file Word (.docx) di sini"}
        </p>
        <input
          type="file"
          accept=".docx"
          ref={fileInputRef}
          onChange={handleFileChange}
          disabled={isProcessing}
          className="mt-4 block w-full max-w-xs text-sm text-[var(--color-text-muted)]
            file:mr-4 file:rounded-full file:border-0
            file:bg-[var(--color-info-bg)] file:px-4
            file:py-2 file:text-sm file:font-semibold
            file:text-[var(--color-info-fg)]
            hover:file:bg-[var(--color-info-bg)] disabled:opacity-50"
        />
        {isProcessing && (
          <p className="mt-3 text-xs font-semibold text-[var(--color-info-fg)] animate-pulse">
            Sedang membaca dokumen Word...
          </p>
        )}
      </div>

      <FormatGuideModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="word" />
    </div>
  );
}
