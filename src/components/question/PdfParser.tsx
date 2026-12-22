"use client";

import React, { useRef, useState } from "react";
import type { ParsedQuestion } from "@/lib/importers/types";
import { parsePdfFile } from "@/app/actions/parsePdf";
import { withTimeout } from "@/lib/promise-timeout";
import FormatGuideModal from "./FormatGuideModal";
import FileDrop from "./FileDrop";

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
    <div className="flex flex-col gap-3">
      <FileDrop
        accept=".pdf"
        emptyLabel="Pilih file PDF"
        hint="Klik atau seret file ke sini. PDF hasil scan atau foto kertas tidak bisa dibaca."
        fileName={fileName}
        processing={isProcessing}
        processingText="Sedang membaca dokumen PDF…"
        inputRef={fileInputRef}
        onChange={handleFileChange}
      />
      <p className="inline-flex items-start gap-2 text-sm text-[var(--color-danger-fg)]">
        <span aria-hidden="true" className="mt-[7px] h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--color-danger)]" />
        PDF masih eksperimental dan paling rawan gagal dibaca rapi. Untuk hasil terbaik pakai Word atau CSV.
      </p>
      <p className="text-sm text-[var(--color-text-muted)]">
        Format belum pas?{" "}
        <button type="button" onClick={handleOpenTemplateGuide} className="font-medium text-[var(--color-primary-light)] underline-offset-2 hover:underline">
          Lihat format PDF
        </button>
      </p>

      <FormatGuideModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} type="pdf" />
    </div>
  );
}
