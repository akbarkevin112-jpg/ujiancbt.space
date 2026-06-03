"use client";

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import type { ParsedQuestion } from "@/lib/importers/types";

import { parseCsvToQuestions } from "@/lib/importers/csv-importer";
import { MAX_IMPORT_QUESTIONS } from "@/lib/importers/validate-import";

interface CsvParserProps {
  onParsed: (questions: ParsedQuestion[]) => void;
  onError: (error: string) => void;
}

const TEMPLATE_CSV = `nomor,tipe,teks_soal,gambar_url,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,kunci,jawaban,bobot
1,pg,Siapakah penemu bola lampu?,,Thomas Edison,Nikola Tesla,Albert Einstein,Isaac Newton,,A,,20
2,gk,Pilih bilangan genap,,2,3,4,5,,A;C,,20
3,bs,Matahari terbit dari timur,,Benar,Salah,,,,A,,20
4,isian,Ibukota Jawa Barat adalah ___,,,,,,,,Bandung|Kota Bandung,20
5,essay,Jelaskan proses fotosintesis,,,,,,,,,20
6,menjodohkan,Jodohkan negara dan ibukotanya,,Indonesia=Jakarta,Jepang=Tokyo,,,,,,20`;

export default function CsvParser({ onParsed, onError }: CsvParserProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleDownloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", "template_soal.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsProcessing(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setIsProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = "";

        if (results.errors.length > 0) {
          onError(`CSV memiliki ${results.errors.length} error parsing. Periksa delimiter, kutip, dan header file.`);
          return;
        }

        const parsedRows = results.data as Record<string, string>[];
        if (parsedRows.length === 0) {
          onError("CSV tidak berisi baris soal.");
          return;
        }

        if (parsedRows.length > MAX_IMPORT_QUESTIONS) {
          onError(`CSV berisi ${parsedRows.length} baris. Maksimal ${MAX_IMPORT_QUESTIONS} soal per import.`);
          return;
        }
        
        // Transform ke ParsedQuestion
        const questions = parseCsvToQuestions(parsedRows);

        onParsed(questions);
      },
      error: (error) => {
        setIsProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        console.error("CSV Parse Error:", error);
        onError("Gagal membaca file CSV. Pastikan formatnya benar.");
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--color-text-muted)]">
          Unggah CSV sesuai template. Kolom <code>tipe</code> opsional (pg, gk, bs, essay, isian, menjodohkan).
          Kunci jamak pakai <code>;</code> (mis. A;C), alternatif jawaban isian pakai <code>|</code>. Gambar lewat URL.
        </p>
        <button
          onClick={handleDownloadTemplate}
          className="flex items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-light)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path fillRule="evenodd" d="M10 3a.75.75 0 0 1 .75.75v6.82l2.22-2.22a.75.75 0 1 1 1.06 1.06l-3.5 3.5a.75.75 0 0 1-1.06 0l-3.5-3.5a.75.75 0 1 1 1.06-1.06l2.22 2.22V3.75A.75.75 0 0 1 10 3Z" clipRule="evenodd" />
            <path fillRule="evenodd" d="M3 14.25a.75.75 0 0 1 .75-.75h12.5a.75.75 0 0 1 0 1.5H3.75a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
          </svg>
          Download Template
        </button>
      </div>

      <div className="mt-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="mb-4 h-10 w-10 text-[var(--color-text-muted)]">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
        </svg>
        <p className="text-sm text-[var(--color-text-muted)]">
          {fileName ? fileName : "Pilih atau letakkan file CSV di sini"}
        </p>
        <input
          type="file"
          accept=".csv"
          ref={fileInputRef}
          onChange={handleFileChange}
          disabled={isProcessing}
          className="mt-4 block w-full max-w-xs text-sm text-[var(--color-text-muted)]
            file:mr-4 file:rounded-full file:border-0
            file:bg-[var(--color-primary)]/10 file:px-4
            file:py-2 file:text-sm file:font-semibold
            file:text-[var(--color-primary-light)]
            hover:file:bg-[var(--color-primary)]/20 disabled:opacity-50"
        />
        {isProcessing && (
          <p className="mt-3 text-xs font-semibold text-[var(--color-primary-light)] animate-pulse">
            Sedang membaca CSV...
          </p>
        )}
      </div>
    </div>
  );
}
