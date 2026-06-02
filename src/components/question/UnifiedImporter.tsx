"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { ParsedQuestion, PreviewRow } from "@/lib/importers/types";
import {
  getImportValidationSummary,
  validateParsedQuestions,
  MAX_IMPORT_QUESTIONS,
} from "@/lib/importers/validate-import";
import { importQuestionsFinal } from "@/app/actions/import";

import CsvParser from "./CsvParser";
import WordParser from "./WordParser";
import PdfParser from "./PdfParser";

interface UnifiedImporterProps {
  examId: string;
  basePath: string; // e.g. /admin/exams/[id]/questions
}

export default function UnifiedImporter({ examId, basePath }: UnifiedImporterProps) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"csv" | "word" | "pdf">("word");
  const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleParsed = (questions: ParsedQuestion[]) => {
    setSubmitError(null);
    const validatedRows = validateParsedQuestions(questions);
    setPreviewData(validatedRows);
  };

  const handleError = (errMessage: string) => {
    setSubmitError(errMessage);
    setPreviewData([]);
  };

  const handleReset = () => {
    setPreviewData([]);
    setSubmitError(null);
  };

  const validationSummary = getImportValidationSummary(previewData);
  const validRows = previewData.length - validationSummary.invalidRows;
  const totalBobot = previewData.reduce((sum, row) => sum + (row.bobot || 0), 0);

  const handleImportFinal = async () => {
    if (validationSummary.errors > 0 || previewData.length === 0) return;

    setIsSubmitting(true);
    setSubmitError(null);

    // Filter preview rows back to ParsedQuestion format for payload
    const payload: ParsedQuestion[] = previewData.map((r) => ({
      nomor: r.nomor,
      teks_soal: r.teks_soal,
      options: r.options,
      kunci: r.kunci,
      bobot: r.bobot,
    }));

    const result = await importQuestionsFinal(examId, payload);
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
    } else {
      router.push(basePath);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kartu Upload */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] overflow-hidden">
        
        {/* Tabs */}
        <div className="flex border-b border-[var(--color-border)] bg-[var(--color-surface)] overflow-x-auto">
          <button
            onClick={() => { setActiveTab("word"); handleReset(); }}
            className={`px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
              activeTab === "word"
                ? "border-b-2 border-[var(--color-primary)] text-[var(--color-primary-light)]"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            Import Word (.docx)
          </button>
          <button
            onClick={() => { setActiveTab("pdf"); handleReset(); }}
            className={`px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
              activeTab === "pdf"
                ? "border-b-2 border-[var(--color-primary)] text-[var(--color-primary-light)]"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            Import PDF
            <span className="ml-2 rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-warning-fg)]">
              Eksperimental
            </span>
          </button>
          <button
            onClick={() => { setActiveTab("csv"); handleReset(); }}
            className={`px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
              activeTab === "csv"
                ? "border-b-2 border-[var(--color-primary)] text-[var(--color-primary-light)]"
                : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            Import CSV
          </button>
        </div>

        <div className="p-6">
          <div className="mb-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-text-muted)]">
            Maksimal {MAX_IMPORT_QUESTIONS} soal per import. Data akan masuk database hanya jika semua baris valid.
          </div>

          {activeTab === "csv" && <CsvParser onParsed={handleParsed} onError={handleError} />}
          {activeTab === "word" && <WordParser examId={examId} onParsed={handleParsed} onError={handleError} />}
          {activeTab === "pdf" && <PdfParser examId={examId} onParsed={handleParsed} onError={handleError} />}

          {submitError && (
            <div className="mt-4 rounded-lg bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-fg)]">
              {submitError}
            </div>
          )}
        </div>
      </div>

      {/* Tabel Preview */}
      {previewData.length > 0 && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6">
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-lg font-bold">Preview Data</h2>
              <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                Periksa soal, opsi, kunci, dan bobot sebelum menyimpan.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <ImportMetric label="Baris" value={previewData.length} tone="neutral" />
              <ImportMetric label="Valid" value={validRows} tone="success" />
              <ImportMetric label="Error" value={validationSummary.errors} tone="danger" />
              <ImportMetric label="Bobot" value={Math.round(totalBobot * 100) / 100} tone="neutral" />
            </div>
          </div>

          {validationSummary.errors > 0 && (
            <div className="mb-4 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-4">
              <p className="text-sm font-bold text-[var(--color-danger-fg)]">
                {validationSummary.invalidRows} baris belum bisa diimport.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {previewData
                  .filter((row) => row._errors.length > 0)
                  .slice(0, 6)
                  .map((row) => (
                    <div key={row._index} className="text-xs text-[var(--color-danger-fg)]">
                      Baris {row._index}: {row._errors.join(", ")}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {validationSummary.errors === 0 && validationSummary.warnings > 0 && (
            <div className="mb-4 rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning-fg)]">
              Ada {validationSummary.warnings} catatan. Data tetap bisa diimport, tapi sebaiknya dicek dulu.
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
            <table className="w-full text-left text-sm text-[var(--color-text)]">
              <thead className="bg-[var(--color-surface)] text-xs uppercase text-[var(--color-text-muted)]">
                <tr className="border-b border-[var(--color-border)]">
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Soal & Opsi</th>
                  <th className="px-4 py-3 text-center">Kunci</th>
                  <th className="px-4 py-3 text-center">Bobot</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {previewData.map((row) => (
                  <tr key={row._index} className={row._errors.length > 0 ? "bg-[var(--color-danger-bg)]" : ""}>
                    <td className="px-4 py-3">
                      <div className="font-mono">{row.nomor !== null ? row.nomor : "?"}</div>
                      {row.source && (
                        <div className="mt-1">
                          <span className="inline-flex rounded-md bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] border border-[var(--color-border)]">
                            {row.source}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="mb-2 max-w-md whitespace-pre-wrap font-medium">
                        {row.teks_soal || "—"}
                      </div>
                      <div className="flex flex-col gap-1 text-xs text-[var(--color-text-muted)]">
                        {row.options.length > 0 ? (
                          row.options.map(opt => (
                            <div key={opt.key} className={opt.key === row.kunci ? "text-[var(--color-text)] font-semibold" : ""}>
                              {opt.key}. {opt.teks}
                            </div>
                          ))
                        ) : (
                          <span className="italic text-[var(--color-danger-fg)]">Tidak ada opsi</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-[var(--color-primary-light)]">
                      {row.kunci || "?"}
                    </td>
                    <td className="px-4 py-3 text-center text-[var(--color-text-muted)]">
                      {row.bobot !== null ? row.bobot : 0}
                    </td>
                    <td className="px-4 py-3">
                      {row._errors.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {row._errors.map((err, i) => (
                            <span key={i} className="text-xs font-semibold text-[var(--color-danger-fg)]">
                              • {err}
                            </span>
                          ))}
                        </div>
                      ) : row._warnings.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex w-fit rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-fg)]">
                            Valid dengan catatan
                          </span>
                          {row._warnings.map((warning, i) => (
                            <span key={i} className="text-xs text-[var(--color-warning-fg)]">
                              {warning}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-[var(--color-success-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--color-success-fg)]">
                          Valid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={handleReset}
              className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)]"
            >
              Batal
            </button>
            <button
              onClick={handleImportFinal}
              disabled={validationSummary.errors > 0 || isSubmitting}
              className="rounded-lg bg-[var(--color-primary)] px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan..." : "Import Final"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ImportMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "neutral" | "success" | "warning" | "danger";
}) {
  const toneClass = {
    neutral: "border-[var(--color-border)] text-[var(--color-text)]",
    success: "border-[var(--color-success)]/30 text-[var(--color-success-fg)]",
    warning: "border-[var(--color-warning)]/30 text-[var(--color-warning-fg)]",
    danger: "border-[var(--color-danger)]/30 text-[var(--color-danger-fg)]",
  }[tone];

  return (
    <div className={`min-w-24 rounded-lg border bg-[var(--color-surface)] px-3 py-2 ${toneClass}`}>
      <p className="text-[10px] font-bold uppercase text-[var(--color-text-muted)]">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}
