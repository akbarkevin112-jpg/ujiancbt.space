"use client";

import React, { useRef, useState } from "react";
import Papa from "papaparse";
import type { ParsedQuestion } from "@/lib/importers/types";

import { parseCsvToQuestions } from "@/lib/importers/csv-importer";
import { MAX_IMPORT_QUESTIONS } from "@/lib/importers/validate-import";
import FileDrop from "./FileDrop";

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
    <div className="flex flex-col gap-3">
      <FileDrop
        accept=".csv"
        emptyLabel="Pilih file CSV"
        hint="Klik atau seret file ke sini. Ikuti kolom di template."
        fileName={fileName}
        processing={isProcessing}
        processingText="Sedang membaca CSV…"
        inputRef={fileInputRef}
        onChange={handleFileChange}
      />
      <p className="text-sm text-[var(--color-text-muted)]">
        Kolom <code>tipe</code> boleh kosong (pg, gk, bs, essay, isian, menjodohkan). Kunci jamak pakai <code>;</code>{" "}
        (mis. A;C), jawaban isian lebih dari satu pakai <code>|</code>, gambar lewat URL.{" "}
        <button type="button" onClick={handleDownloadTemplate} className="font-medium text-[var(--color-primary-light)] underline-offset-2 hover:underline">
          Unduh template CSV
        </button>
      </p>
    </div>
  );
}
