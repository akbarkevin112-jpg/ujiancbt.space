"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import React, { useState, useMemo } from "react";
import clsx from "clsx";
import type { StudentResult } from "@/app/actions/results";
import { STUDENT_STATUS_VALUES } from "@/types";
import { ketuntasanOf, sortResults, type SortField, type SortOrder } from "@/lib/results-sort";
import Badge from "@/components/ui/badge";
import FilterTiles from "@/components/ui/filter-tiles";
import Icon from "@/components/ui/icon";

interface ResultsTableProps {
  results: StudentResult[];
  /** KKM ujian untuk ketuntasan & warna nilai (default 75). */
  kkm?: number;
}

type NilaiFilter = "ALL" | "tuntas" | "belum" | "sementara" | "tinjau";

/** Perlu ditinjau guru: ada essay belum dinilai atau ada pelanggaran. */
const needsReview = (r: StudentResult) => r.has_pending_essay || r.infraction_count > 0;

const SORT_OPTIONS: { value: `${SortField}-${SortOrder}`; label: string }[] = [
  { value: "score-desc", label: "Nilai tertinggi" },
  { value: "score-asc", label: "Nilai terendah" },
  { value: "nama-asc", label: "Nama A–Z" },
  { value: "nama-desc", label: "Nama Z–A" },
  { value: "kelas-asc", label: "Kelas (naik)" },
  { value: "kelas-desc", label: "Kelas (turun)" },
];

const STATUS_LABELS: Record<string, string> = {
  login: "Login",
  in_progress: "Mengerjakan",
  submitted: "Dikumpulkan",
  time_expired: "Waktu habis",
};

const fieldCls =
  "focus-ring h-9 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-[15px] text-[var(--color-text)]";

// "Keluar SEB" (exit_verified) = sudah selesai lalu keluar SEB → diperlakukan
// sebagai "Dikumpulkan". Tidak ada status akhir "Keluar" di rekap.
function displayStatus(status: string): string {
  return status === "exit_verified" ? "submitted" : status;
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return "—";
  if (minutes < 60) return `${minutes} m`;
  return `${Math.floor(minutes / 60)} j ${String(minutes % 60).padStart(2, "0")} m`;
}

const numberFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export default function ResultsTable({ results, kkm = 75 }: ResultsTableProps) {
  const [search, setSearch] = useState("");
  const [filterKelas, setFilterKelas] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterNilai, setFilterNilai] = useState<NilaiFilter>("ALL");
  const [sortField, setSortField] = useState<SortField>("nama");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const uniqueClasses = useMemo(() => Array.from(new Set(results.map((r) => r.kelas))).sort(), [results]);

  // Baris yang lolos saringan kelas/status/cari (dasar hitungan angka ringkasan).
  const base = useMemo(() => {
    const q = search.trim().toLowerCase();
    return results.filter(
      (r) =>
        (!q || r.nama.toLowerCase().includes(q)) &&
        (filterKelas === "ALL" || r.kelas === filterKelas) &&
        (filterStatus === "ALL" || displayStatus(r.status) === filterStatus)
    );
  }, [results, search, filterKelas, filterStatus]);

  const counts = useMemo(() => {
    const c = { tuntas: 0, belum: 0, sementara: 0, tinjau: 0, dikumpulkan: 0, waktuHabis: 0 };
    for (const r of base) {
      const k = ketuntasanOf(r.score, kkm);
      if (k === "tuntas") c.tuntas += 1;
      if (k === "belum") c.belum += 1;
      if (r.has_pending_essay) c.sementara += 1;
      if (needsReview(r)) c.tinjau += 1;
      if (displayStatus(r.status) === "submitted") c.dikumpulkan += 1;
      if (r.status === "time_expired") c.waktuHabis += 1;
    }
    return c;
  }, [base, kkm]);

  const rows = useMemo(() => {
    const filtered = base.filter((r) => {
      if (filterNilai === "ALL") return true;
      if (filterNilai === "sementara") return r.has_pending_essay;
      if (filterNilai === "tinjau") return needsReview(r);
      return ketuntasanOf(r.score, kkm) === filterNilai;
    });
    return sortResults(filtered, sortField, sortOrder);
  }, [base, filterNilai, kkm, sortField, sortOrder]);

  const stats = useMemo(() => {
    const scored = base.filter((r) => r.score !== null) as (StudentResult & { score: number })[];
    if (scored.length === 0) return null;
    const avg = scored.reduce((sum, r) => sum + r.score, 0) / scored.length;
    const top = scored.reduce((a, b) => (b.score > a.score ? b : a));
    const low = scored.reduce((a, b) => (b.score < a.score ? b : a));
    return { avg, top, low };
  }, [base]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    else {
      setSortField(field);
      // Nilai: klik pertama langsung tertinggi dulu.
      setSortOrder(field === "score" ? "desc" : "asc");
    }
  };
  const sortHead = (field: SortField, label: string) => (
    <button type="button" onClick={() => toggleSort(field)} title={`Urutkan menurut ${label.toLowerCase()}`} className="focus-ring hover:text-[var(--color-text)]">
      {label}
      {sortField === field && (sortOrder === "asc" ? " ↑" : " ↓")}
    </button>
  );
  const ariaSort = (field: SortField) => (sortField === field ? (sortOrder === "asc" ? "ascending" : "descending") : undefined);

  const scoredTotal = counts.tuntas + counts.belum;

  return (
    <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-x-7 gap-y-1.5 border-b border-[var(--color-border)] px-5 py-3.5 text-[15px]">
        <div className="flex flex-wrap gap-x-7 gap-y-1.5">
          {stats ? (
            <>
              <span>
                <span className="text-[var(--color-text-muted)]">Rata-rata</span>{" "}
                <strong className="font-semibold tabular-nums">{numberFmt.format(stats.avg)}</strong>
              </span>
              <span>
                <span className="text-[var(--color-text-muted)]">Tertinggi</span>{" "}
                <strong className="font-semibold tabular-nums">{numberFmt.format(stats.top.score)}</strong>{" "}
                <span className="text-[var(--color-text-muted)]">{stats.top.nama}</span>
              </span>
              <span>
                <span className="text-[var(--color-text-muted)]">Terendah</span>{" "}
                <strong className="font-semibold tabular-nums">{numberFmt.format(stats.low.score)}</strong>
              </span>
            </>
          ) : (
            <span className="text-[var(--color-text-muted)]">Belum ada nilai.</span>
          )}
          <span>
            <span className="text-[var(--color-text-muted)]">KKM</span> <strong className="font-semibold">{kkm}</strong>
          </span>
        </div>
        <TutorialLink id="B7" />
      </div>

      <FilterTiles<NilaiFilter>
        label="Saring nilai"
        active={filterNilai}
        onChange={setFilterNilai}
        tiles={[
          { key: "ALL", label: "Semua peserta", value: base.length, sub: `${counts.dikumpulkan} dikumpulkan, ${counts.waktuHabis} waktu habis` },
          {
            key: "tuntas",
            tone: "success",
            label: "Tuntas",
            value: counts.tuntas,
            sub: scoredTotal > 0 ? `${Math.round((counts.tuntas * 100) / scoredTotal)}%` : undefined,
          },
          { key: "belum", tone: "danger", label: "Remedial", value: counts.belum, sub: "di bawah KKM", alert: counts.belum > 0 },
          { key: "tinjau", tone: "warning", label: "Perlu ditinjau", value: counts.tinjau, sub: "essay atau pelanggaran", alert: counts.tinjau > 0 },
          ...(counts.sementara > 0 || filterNilai === "sementara"
            ? [
                {
                  key: "sementara" as const,
                  label: "Nilai sementara",
                  value: counts.sementara,
                  sub: "essay belum dinilai",
                  alert: counts.sementara > 0,
                },
              ]
            : []),
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative">
            <span className="sr-only">Cari nama siswa</span>
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
            />
            <input
              type="search"
              placeholder="Cari nama siswa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={clsx(fieldCls, "w-60 pl-9")}
            />
          </label>
          <select aria-label="Kelas" value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className={fieldCls}>
            <option value="ALL">Semua kelas</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select aria-label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={fieldCls}>
            <option value="ALL">Semua status</option>
            {STUDENT_STATUS_VALUES.filter((status) => status !== "exit_verified").map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
        <select
          aria-label="Urutkan"
          value={`${sortField}-${sortOrder}`}
          onChange={(e) => {
            const [field, order] = e.target.value.split("-") as [SortField, SortOrder];
            setSortField(field);
            setSortOrder(order);
          }}
          className={fieldCls}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[940px] text-left text-[15px]">
          <thead>
            <tr className="text-[13px] text-[var(--color-text-muted)]">
              <th scope="col" aria-sort={ariaSort("nama")} className="border-b border-[var(--color-border)] py-2.5 pl-5 pr-3 font-semibold">{sortHead("nama", "Nama")}</th>
              <th scope="col" aria-sort={ariaSort("kelas")} className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">{sortHead("kelas", "Kelas")}</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Status</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 text-center font-semibold">Benar</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 text-center font-semibold">Salah</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 text-center font-semibold">Kosong</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Durasi</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Peringatan</th>
              <th scope="col" aria-sort={ariaSort("score")} className="border-b border-[var(--color-border)] px-3 py-2.5 text-right font-semibold">{sortHead("score", "Nilai")}</th>
              <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Ketuntasan</th>
              <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-3 pr-5">
                <span className="sr-only">Rincian jawaban</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-5 py-10 text-center text-[var(--color-text-muted)]">
                  Tidak ada siswa yang cocok dengan saringan ini.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const k = ketuntasanOf(row.score, kkm);
                const open = expandedRow === row.session_id;
                return (
                  <React.Fragment key={row.session_id}>
                    <tr className="border-b border-[var(--color-border)] last:border-0">
                      <th scope="row" className="py-3 pl-5 pr-3 font-normal">
                        <span className="block font-medium">{row.nama}</span>
                      </th>
                      <td className="px-3 py-3 text-[var(--color-text-muted)]">{row.kelas}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-sm">
                        {STATUS_LABELS[displayStatus(row.status)] ?? row.status}
                        {row.status === "exit_verified" && (
                          <span className="block text-[13px] text-[var(--color-text-muted)]">keluar SEB</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{row.benar}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{row.salah}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{row.kosong}</td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums text-[var(--color-text-muted)]">
                        {formatDuration(row.durasi_menit)}
                      </td>
                      <td className="px-3 py-3">
                        {row.infraction_count > 0 ? (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--color-danger-fg)]">
                            <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
                            Melanggar {row.infraction_count}×
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-success-fg)]">
                            <Icon name="check" size={14} strokeWidth={2.4} />
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className="block text-[17px] font-semibold tabular-nums">
                          {row.score === null ? "—" : numberFmt.format(row.score)}
                        </span>
                        {row.has_pending_essay ? (
                          <span className="block text-xs text-[var(--color-danger-fg)]">sementara</span>
                        ) : (row.attempts ?? 1) > 1 ? (
                          <span
                            title="Siswa mengulang ujian; yang tersimpan adalah nilai tertinggi."
                            className="block text-xs text-[var(--color-text-muted)]"
                          >
                            {row.attempts} percobaan · tertinggi
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        {k === "tuntas" ? (
                          <Badge variant="success">Tuntas</Badge>
                        ) : k === "belum" ? (
                          <Badge variant="danger">Remedial</Badge>
                        ) : (
                          <Badge variant="neutral">Belum dinilai</Badge>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedRow(open ? null : row.session_id)}
                          aria-expanded={open}
                          aria-label={`${open ? "Tutup" : "Lihat"} jawaban ${row.nama} per soal`}
                          className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
                        >
                          <Icon name="chevd" size={16} className={clsx("transition-transform", open && "rotate-180")} />
                        </button>
                      </td>
                    </tr>

                    {open && (
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-hover)]">
                        <td colSpan={11} className="px-5 py-4">
                          <p className="mb-2.5 text-sm text-[var(--color-text-muted)]">
                            Jawaban per nomor soal. Biru benar, merah salah, abu-abu kosong, lingkaran oranye = ragu-ragu.
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {row.details.map((det) => {
                              const state = !det.student_option_id && !det.is_answered
                                ? "kosong"
                                : det.pending_grade
                                  ? "belum dinilai"
                                  : det.is_correct
                                    ? "benar"
                                    : "salah";
                              return (
                                <span
                                  key={det.question_id}
                                  title={`Soal ${det.question_order}: ${state}${det.is_doubt ? ", ragu-ragu" : ""}`}
                                  className={clsx(
                                    "flex h-8 w-8 items-center justify-center rounded-[6px] border text-xs font-medium tabular-nums",
                                    state === "benar" && "border-[var(--color-primary)] bg-[var(--color-primary)] text-white",
                                    state === "salah" && "border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
                                    state === "kosong" && "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]",
                                    state === "belum dinilai" && "border-dashed border-[var(--color-border-light)] bg-[var(--color-surface)] text-[var(--color-text)]",
                                    det.is_doubt && "ring-2 ring-[var(--color-warning)] ring-offset-1 ring-offset-[var(--color-surface)]"
                                  )}
                                >
                                  {det.question_order}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-[var(--color-border)] px-5 py-3 text-sm text-[var(--color-text-muted)]">
        Menampilkan {rows.length} dari {results.length} siswa
      </div>
    </div>
  );
}
