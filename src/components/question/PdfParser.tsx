"use client";

import React, { useRef, useState } from "react";
import type { ParsedQuestion } from "@/lib/importers/types";
import { parsePdfFile } from "@/app/actions/parsePdf";
import { withTimeout } from "@/lib/promise-timeout";
import FormatGuideModal from "./FormatGuideModal";

interface PdfParserProps {
  examId: string;
  onParsed: (questions: ParsedQuestion[]) => void;
  onError: (error: string) => void;
}

export default function PdfParser({ examId, onParsed, onError }: PdfParserProps) {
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

    if (file.size > 5 * 1024 * 1024) {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onError("Ukuran file maksimal 5 MB. Kompres dokumen lalu coba lagi.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      const result = await withTimeout(
        parsePdfFile(examId, formData),
        120000,
        "Proses impor terlalu lama / koneksi terputus. Coba lagi."
      );
      if (result.error) onError(result.error);
      else if (result.data) onParsed(result.data);
    } catch (err) {
      console.error("PDF import gagal:", err);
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
      <div className="flex items-start justify-between">
        <div className="max-w-xl space-y-2">
          <p className="text-sm text-[var(--color-text-muted)]">
            Unggah file PDF teks yang berisi data soal. PDF hasil pemindaian/scan foto kertas tidak didukung.
          </p>
          <div className="rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-fg)] font-medium">
            PDF masih eksperimental dan paling rawan gagal dibaca rapi. Untuk hasil terbaik gunakan Word atau CSV.
          </div>
        </div>
        <button
          onClick={handleOpenTemplateGuide}
          className="flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-light)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
            <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clipRule="evenodd" />
          </svg>
          Lihat Format PDF
        </button>
      </div>

      <div className="mt-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="mb-4 h-10 w-10 text-[var(--color-text-muted)]">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
        </svg>
        <p className="text-sm text-[var(--color-text-muted)]">
          {fileName ? fileName : "Pilih atau letakkan file PDF di sini"}
        </p>
        <input
          type="file"
          accept=".pdf"
          ref={fileInputRef}
          onChange={handleFileChange}
          disabled={isProcessing}
          className="mt-4 block w-full max-w-xs text-sm text-[var(--color-text-muted)]
            file:mr-4 file:rounded-full file:border-0
            file:bg-[var(--color-danger-bg)] file:px-4
            file:py-2 file:text-sm file:font-semibold
            file:text-[var(--color-danger-fg)]
            hover:file:bg-[var(--color-danger-bg)] disabled:opacity-50"
        />
        {isProcessing && (
          <p className="mt-3 text-xs font-semibold text-[var(--color-danger-fg)] animate-pulse">
            Sedang membaca dokumen PDF...
          </p>
        )}
      </div>

      <FormatGuideModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="pdf" />
    </div>
  );
}
