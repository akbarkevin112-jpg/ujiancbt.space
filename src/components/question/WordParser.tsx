"use client";

import React, { useRef, useState } from "react";
import type { ParsedQuestion } from "@/lib/importers/types";
import { parseWordFile } from "@/app/actions/parseWord";
import { withTimeout } from "@/lib/promise-timeout";

import FormatGuideModal from "./FormatGuideModal";
import FileDrop from "./FileDrop";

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
    <div className="flex flex-col gap-3">
      <FileDrop
        accept=".docx"
        emptyLabel="Pilih file Word (.docx)"
        hint="Klik atau seret file ke sini. Nomor soal 1. 2. 3., opsi A. B. C."
        fileName={fileName}
        processing={isProcessing}
        processingText="Sedang membaca dokumen Word…"
        inputRef={fileInputRef}
        onChange={handleFileChange}
      />
      <p className="text-sm text-[var(--color-text-muted)]">
        Format belum pas?{" "}
        <button type="button" onClick={handleOpenTemplateGuide} className="font-medium text-[var(--color-primary-light)] underline-offset-2 hover:underline">
          Lihat format Word
        </button>
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="text-[var(--color-text-muted)]">Unduh template:</span>
        {WORD_TEMPLATES.map((t) => (
          <a key={t.file} href={`/templates/${t.file}`} download={t.name} className="font-medium text-[var(--color-primary-light)] underline-offset-2 hover:underline">
            {t.label}
          </a>
        ))}
      </div>

      <FormatGuideModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="word" />
    </div>
  );
}
