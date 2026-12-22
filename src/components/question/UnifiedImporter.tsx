"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import React, { useState } from "react";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import type { ParsedQuestion, PreviewRow } from "@/lib/importers/types";
import {
  validateParsedQuestions,
  MAX_IMPORT_QUESTIONS,
} from "@/lib/importers/validate-import";
import { importQuestionsFinal } from "@/app/actions/import";
import MathText from "@/components/ui/MathText";
import { useToast } from "@/components/ui/toast";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import FilterTiles from "@/components/ui/filter-tiles";

import CsvParser from "./CsvParser";
import WordParser from "./WordParser";
import PdfParser from "./PdfParser";

interface UnifiedImporterProps {
  examId: string;
  basePath: string; // e.g. /admin/exams/[id]/questions
}

const JENIS_LABEL: Record<string, string> = {
  pilihan_ganda: "Pilihan Ganda",
  ganda_kompleks: "Ganda Kompleks",
  essay: "Essay",
  benar_salah: "Benar / Salah",
  isian_singkat: "Isian Singkat",
  menjodohkan: "Menjodohkan",
  matriks: "Matriks Benar/Salah",
};

function jenisLabel(j?: string) {
  return JENIS_LABEL[j ?? "pilihan_ganda"] ?? JENIS_LABEL.pilihan_ganda;
}

type Tab = "word" | "pdf" | "csv";
type RowFilter = "all" | "ok" | "check" | "error";

const TABS: Array<{ key: Tab; label: string; note?: string }> = [
  { key: "word", label: "Word (.docx)" },
  { key: "pdf", label: "PDF", note: "eksperimental" },
  { key: "csv", label: "CSV" },
];

function rowState(row: PreviewRow): Exclude<RowFilter, "all"> {
  if (row._errors.length > 0) return "error";
  if (row._warnings.length > 0) return "check";
  return "ok";
}

function kunciDisplay(row: PreviewRow): string {
  switch (row.jenis) {
    case "essay":
      return "dinilai manual";
    case "isian_singkat":
      return "Cek teks";
    case "menjodohkan":
      return "Pasangan";
    case "ganda_kompleks":
      return (row.kunci_list ?? []).join(", ") || "—";
    default:
      return row.kunci || "—";
  }
}

export default function UnifiedImporter({ examId, basePath }: UnifiedImporterProps) {
  const router = useRouter();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<Tab>("word");
  const [previewData, setPreviewData] = useState<PreviewRow[]>([]);
  const [docNotes, setDocNotes] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [rowFilter, setRowFilter] = useState<RowFilter>("all");

  const handleParsed = (questions: ParsedQuestion[], notes: string[] = []) => {
    setSubmitError(null);
    const validatedRows = validateParsedQuestions(questions);
    setPreviewData(validatedRows);
    setDocNotes(notes);
    setRowFilter("all");
  };

  const handleError = (errMessage: string) => {
    setSubmitError(errMessage);
    setPreviewData([]);
    setDocNotes([]);
  };

  const handleReset = () => {
    setPreviewData([]);
    setDocNotes([]);
    setSubmitError(null);
    setRowFilter("all");
  };

  const counts = { ok: 0, check: 0, error: 0 };
  for (const row of previewData) counts[rowState(row)] += 1;
  const saveRows = previewData.filter((row) => row._errors.length === 0);
  const totalBobot = Math.round(saveRows.reduce((sum, row) => sum + (row.bobot || 0), 0) * 100) / 100;
  const noKeyCount = saveRows.filter((r) => r._warnings.some((w) => w.includes("Kunci belum"))).length;
  const visibleRows = rowFilter === "all" ? previewData : previewData.filter((row) => rowState(row) === rowFilter);
  const hasPreview = previewData.length > 0;
  const step = hasPreview ? 2 : 1;

  const handleImportFinal = async () => {
    if (saveRows.length === 0) return;

    setIsSubmitting(true);
    setSubmitError(null);

    // Bawa seluruh field (jenis, gambar, kunci jamak, jawaban, opsi lengkap).
    // Soal yang error tidak ikut dikirim: server tetap memvalidasi ulang.
    const payload: ParsedQuestion[] = saveRows.map((r) => ({
      nomor: r.nomor,
      jenis: r.jenis,
      teks_soal: r.teks_soal,
      gambar: r.gambar,
      options: r.options,
      kunci: r.kunci,
      kunci_list: r.kunci_list,
      jawaban: r.jawaban,
      bobot: r.bobot,
      source: r.source,
    }));

    const result = await importQuestionsFinal(examId, payload);
    setIsSubmitting(false);

    if (result.error) {
      setSubmitError(result.error);
      toast.error(result.error);
    } else {
      const parts: string[] = [];
      if (result.added) parts.push(`${result.added} ditambah`);
      if (result.replaced) parts.push(`${result.replaced} diganti`);
      if (result.skipped) parts.push(`${result.skipped} dilewati (sama persis)`);
      toast.success(parts.length ? `Impor selesai: ${parts.join(", ")}.` : "Impor selesai.");
      router.push(basePath);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ol aria-label="Langkah impor" className="flex flex-1 flex-wrap items-center gap-2.5">
          {["Unggah file", "Periksa hasil baca", "Simpan soal"].map((label, i) => {
            const n = i + 1;
            const done = n < step;
            const now = n === step;
            return (
              <li
                key={label}
                aria-current={now ? "step" : undefined}
                className={clsx("flex items-center gap-2.5", n < 3 && "flex-1")}
              >
                <span
                  className={clsx(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                    done && "bg-[var(--color-nav)] text-white",
                    now && "bg-[var(--color-primary)] text-white",
                    !done && !now && "border-2 border-[var(--color-border-light)] text-[var(--color-text-muted)]"
                  )}
                >
                  {done ? <Icon name="check" size={16} strokeWidth={2.6} /> : n}
                </span>
                <span
                  className={clsx(
                    "whitespace-nowrap text-[15px] font-medium",
                    !done && !now && "text-[var(--color-text-muted)]"
                  )}
                >
                  {label}
                </span>
                {n < 3 && (
                  <span aria-hidden="true" className="h-0.5 min-w-6 flex-1 bg-[var(--color-border)]" />
                )}
              </li>
            );
          })}
        </ol>
        <TutorialLink id="B4" label="Panduan impor soal" />
      </div>

      {/* Unggah file */}
      <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--color-border)] px-5 py-3">
          <span className="text-sm text-[var(--color-text-muted)]">Jenis file</span>
          <div role="tablist" aria-label="Jenis file" className="flex flex-wrap gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => {
                  if (activeTab === tab.key) return;
                  setActiveTab(tab.key);
                  handleReset();
                }}
                className={clsx(
                  "focus-ring h-8 rounded-[var(--radius-md)] px-3 text-sm font-medium transition-colors",
                  activeTab === tab.key
                    ? "bg-[var(--color-nav)] text-white"
                    : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
                )}
              >
                {tab.label}
                {tab.note && <span className="ml-1.5 text-xs opacity-75">{tab.note}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="mb-4 text-sm text-[var(--color-text-muted)]">
            Semua jenis soal dikenali otomatis (PG, ganda kompleks, essay, benar/salah, isian, menjodohkan). Gambar ikut
            terbawa dari Word. Maksimal {MAX_IMPORT_QUESTIONS} soal sekali impor.
          </p>

          {activeTab === "csv" && <CsvParser onParsed={handleParsed} onError={handleError} />}
          {activeTab === "word" && <WordParser examId={examId} onParsed={handleParsed} onError={handleError} />}
          {activeTab === "pdf" && <PdfParser examId={examId} onParsed={handleParsed} onError={handleError} />}

          {submitError && (
            <p
              role="alert"
              className="mt-4 rounded-[var(--radius-md)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-fg)]"
            >
              {submitError}
            </p>
          )}
        </div>
      </section>

      {/* Hasil baca */}
      {hasPreview && (
        <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[var(--color-border)] px-5 py-3.5 text-[15px]">
            <h2 className="text-lg font-semibold">Hasil baca</h2>
            {saveRows.length > 0 &&
              (totalBobot === 0 ? (
                <span className="text-sm text-[var(--color-text-muted)]">
                  Bobot tidak tercantum di file. Bagi jadi 100 di tab Soal setelah disimpan.
                </span>
              ) : Math.abs(totalBobot - 100) < 0.01 ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
                  <Icon name="check" size={14} strokeWidth={2.4} />
                  Total bobot 100
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 text-[var(--color-danger-fg)]">
                  <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
                  Total bobot {totalBobot}. Jadikan 100 di tab Soal setelah disimpan.
                </span>
              ))}
          </div>

          <FilterTiles
            label="Saring hasil baca"
            active={rowFilter}
            onChange={setRowFilter}
            tiles={[
              { key: "all", label: "Terbaca", value: previewData.length },
              { key: "ok", label: "Siap", value: counts.ok },
              { key: "check", label: "Perlu dicek", value: counts.check, sub: "tetap ikut disimpan", alert: counts.check > 0 },
              { key: "error", label: "Error", value: counts.error, sub: "tidak ikut disimpan", alert: counts.error > 0 },
            ]}
          />

          {(docNotes.length > 0 || noKeyCount > 0) && (
            <div className="space-y-2 border-b border-[var(--color-border)] px-5 py-3.5 text-sm">
              {docNotes.length > 0 && (
                <div className="text-[var(--color-danger-fg)]">
                  <p className="font-medium">Hasil baca belum cocok dengan isi file:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    {docNotes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[var(--color-text-muted)]">
                    Soal yang tergabung atau terpecah: rapikan file lalu unggah ulang, atau perbaiki lewat Edit setelah disimpan.
                  </p>
                </div>
              )}
              {noKeyCount > 0 && (
                <p className="text-[var(--color-text-muted)]">
                  {noKeyCount} soal belum punya kunci di file. Tetap bisa disimpan; tandai kuncinya lewat Edit di tab Soal sebelum
                  ujian dimulai.
                </p>
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
                  <th className="w-[7%] px-5 py-2.5 font-medium">No</th>
                  <th className="w-[47%] px-3 py-2.5 font-medium">Soal &amp; opsi</th>
                  <th className="w-[13%] px-3 py-2.5 font-medium">Kunci</th>
                  <th className="w-[8%] px-3 py-2.5 text-center font-medium">Bobot</th>
                  <th className="w-[25%] px-3 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const state = rowState(row);
                  return (
                    <tr
                      key={row._index}
                      className={clsx(
                        "border-b border-[var(--color-border)] last:border-b-0",
                        state !== "ok" && "bg-[var(--color-danger-bg)]/60"
                      )}
                    >
                      <td className="px-5 py-3 align-top tabular-nums">{row.nomor !== null ? row.nomor : "?"}</td>
                      <td className="px-3 py-3 align-top">
                        <div className="max-w-xl whitespace-pre-wrap [&_.cbt-table]:my-1 [&_.cbt-table]:text-xs">
                          {row.teks_soal ? (
                            <MathText text={row.teks_soal} html />
                          ) : row.gambar ? (
                            <span className="text-[var(--color-text-muted)]">(soal berupa gambar)</span>
                          ) : (
                            "—"
                          )}
                        </div>
                        {row.gambar && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={row.gambar}
                            alt=""
                            className="mt-2 max-h-28 w-fit rounded-[6px] border border-[var(--color-border)] bg-white object-contain"
                          />
                        )}
                        <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
                          {jenisLabel(row.jenis)}
                          {row.jenis === "menjodohkan"
                            ? ` · ${row.options.length} pasangan`
                            : row.jenis !== "essay" && row.jenis !== "isian_singkat" && row.options.length > 0
                              ? ` · ${row.options.length} opsi`
                              : ""}
                          {row.source ? ` · ${row.source}` : ""}
                        </p>
                        {row.options.length > 0 ? (
                          <ul className="mt-1.5 space-y-1 text-sm text-[var(--color-text-muted)]">
                            {row.options.map((opt) => (
                              <li key={opt.key} className={clsx(opt.is_correct && "font-medium text-[var(--color-text)]")}>
                                {row.jenis === "menjodohkan" ? (
                                  <span>
                                    <MathText text={opt.teks} /> → <MathText text={opt.pasangan} />
                                  </span>
                                ) : row.jenis === "isian_singkat" ? (
                                  <span>
                                    diterima: <MathText text={opt.teks} />
                                  </span>
                                ) : (
                                  <span>
                                    {opt.key}. <MathText text={opt.teks} />
                                  </span>
                                )}
                                {opt.gambar && (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={opt.gambar}
                                    alt=""
                                    className="mt-1 max-h-20 w-fit rounded border border-[var(--color-border)] bg-white object-contain"
                                  />
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          row.jenis !== "essay" && (
                            <p className="mt-1.5 text-sm text-[var(--color-danger-fg)]">Tidak ada opsi</p>
                          )
                        )}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <span
                          className={clsx(
                            (row.jenis === "essay" || kunciDisplay(row) === "—") && "text-[var(--color-text-muted)]"
                          )}
                        >
                          {kunciDisplay(row)}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center align-top tabular-nums">{row.bobot !== null ? row.bobot : 0}</td>
                      <td className="px-3 py-3 align-top">
                        {state === "ok" ? (
                          <Badge variant="success">Siap</Badge>
                        ) : (
                          <>
                            <Badge variant="danger">{state === "error" ? "Error" : "Perlu dicek"}</Badge>
                            <ul className="mt-1 space-y-0.5 text-[13px] text-[var(--color-danger-fg)]">
                              {(state === "error" ? row._errors : row._warnings).map((msg, i) => (
                                <li key={i}>{msg}</li>
                              ))}
                            </ul>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {hasPreview && (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-5 py-3.5 shadow-[0_-4px_16px_rgba(20,27,56,0.06)]">
          <span className="inline-flex min-w-0 items-center gap-2 text-sm text-[var(--color-text-muted)]" aria-live="polite">
            <span
              aria-hidden="true"
              className={clsx(
                "h-2 w-2 shrink-0 rounded-full",
                counts.error > 0 ? "bg-[var(--color-danger)]" : "bg-[var(--color-primary)]"
              )}
            />
            {saveRows.length === 0
              ? "Semua soal error. Perbaiki file lalu unggah ulang."
              : counts.error > 0
                ? `${counts.error} soal error tidak ikut disimpan. Perbaiki di file lalu unggah ulang, atau lanjut tanpa soal itu.`
                : "Soal dengan nomor yang sudah ada di ujian ini akan diganti; yang sama persis dilewati."}
          </span>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={handleReset} disabled={isSubmitting}>
              Batal
            </Button>
            <Button onClick={handleImportFinal} loading={isSubmitting} disabled={saveRows.length === 0}>
              Simpan {saveRows.length} soal
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
