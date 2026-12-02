"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import React, { useState, useMemo } from "react";
import type { StudentResult } from "@/app/actions/results";
import { STUDENT_STATUS_VALUES } from "@/types";
import { ketuntasanOf, sortResults, type Ketuntasan, type SortField, type SortOrder } from "@/lib/results-sort";

interface ResultsTableProps {
  results: StudentResult[];
  /** KKM ujian untuk ketuntasan & warna nilai (default 75). */
  kkm?: number;
}

const SORT_OPTIONS: { value: `${SortField}-${SortOrder}`; label: string }[] = [
  { value: "score-desc", label: "Nilai tertinggi" },
  { value: "score-asc", label: "Nilai terendah" },
  { value: "nama-asc", label: "Nama A–Z" },
  { value: "nama-desc", label: "Nama Z–A" },
  { value: "kelas-asc", label: "Kelas (naik)" },
  { value: "kelas-desc", label: "Kelas (turun)" },
];

// "Keluar SEB" (exit_verified) = sudah selesai lalu keluar SEB → diperlakukan
// sebagai "Dikumpulkan". Tidak ada status akhir "Keluar" di rekap.
function displayStatus(status: string): string {
  return status === "exit_verified" ? "submitted" : status;
}

export default function ResultsTable({ results, kkm = 75 }: ResultsTableProps) {
  const [search, setSearch] = useState("");
  const [filterKelas, setFilterKelas] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterTuntas, setFilterTuntas] = useState<Ketuntasan>("ALL");
  const [sortField, setSortField] = useState<SortField>("nama");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const statusLabels: Record<string, string> = {
    login: "Login",
    in_progress: "Mengerjakan",
    submitted: "Dikumpulkan",
    time_expired: "Waktu Habis",
  };

  // Daftar kelas unik untuk dropdown filter
  const uniqueClasses = useMemo(() => {
    const classes = new Set(results.map((r) => r.kelas));
    return Array.from(classes).sort();
  }, [results]);

  // Filter & Sort
  const filteredAndSorted = useMemo(() => {
    let filtered = [...results];

    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter((r) => r.nama.toLowerCase().includes(q));
    }

    if (filterKelas !== "ALL") {
      filtered = filtered.filter((r) => r.kelas === filterKelas);
    }

    if (filterStatus !== "ALL") {
      filtered = filtered.filter((r) => displayStatus(r.status) === filterStatus);
    }

    if (filterTuntas !== "ALL") {
      filtered = filtered.filter((r) => ketuntasanOf(r.score, kkm) === filterTuntas);
    }

    return sortResults(filtered, sortField, sortOrder);
  }, [results, search, filterKelas, filterStatus, filterTuntas, kkm, sortField, sortOrder]);

  // Jumlah per ketuntasan (mengikuti filter kelas/status/cari, bukan filter ketuntasan itu sendiri).
  const tuntasCounts = useMemo(() => {
    const counts = { tuntas: 0, belum: 0, pending: 0 };
    const q = search.trim().toLowerCase();
    for (const r of results) {
      if (q && !r.nama.toLowerCase().includes(q)) continue;
      if (filterKelas !== "ALL" && r.kelas !== filterKelas) continue;
      if (filterStatus !== "ALL" && displayStatus(r.status) !== filterStatus) continue;
      counts[ketuntasanOf(r.score, kkm)] += 1;
    }
    return counts;
  }, [results, search, filterKelas, filterStatus, kkm]);

  const summary = useMemo(() => {
    // "Dikumpulkan" mencakup yang keluar SEB (exit_verified) — konsisten dgn label tabel.
    const submitted = filteredAndSorted.filter((r) => displayStatus(r.status) === "submitted").length;
    const timeExpired = filteredAndSorted.filter((r) => r.status === "time_expired").length;
    const needsReview = filteredAndSorted.filter((r) => r.has_pending_essay || r.infraction_count > 0).length;
    return { submitted, timeExpired, needsReview };
  }, [filteredAndSorted]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      // Nilai: klik pertama langsung tertinggi dulu (paling sering dicari guru).
      setSortOrder(field === "score" ? "desc" : "asc");
    }
  };

  const toggleExpand = (sessionId: string) => {
    setExpandedRow((prev) => (prev === sessionId ? null : sessionId));
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Cari nama siswa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-xs rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            <option value="ALL">Semua Kelas</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>
                Kelas {c}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            <option value="ALL">Semua Status</option>
            {STUDENT_STATUS_VALUES.filter((status) => status !== "exit_verified").map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
          <select
            value={filterTuntas}
            onChange={(e) => setFilterTuntas(e.target.value as Ketuntasan)}
            aria-label="Filter ketuntasan"
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            <option value="ALL">Semua Nilai</option>
            <option value="tuntas">Tuntas (≥ {kkm}) · {tuntasCounts.tuntas}</option>
            <option value="belum">Belum tuntas (&lt; {kkm}) · {tuntasCounts.belum}</option>
            {tuntasCounts.pending > 0 && <option value="pending">Belum dinilai · {tuntasCounts.pending}</option>}
          </select>
          <select
            value={`${sortField}-${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split("-") as [SortField, SortOrder];
              setSortField(field);
              setSortOrder(order);
            }}
            aria-label="Urutkan"
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                Urutkan: {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3 text-sm text-[var(--color-text-muted)]">
          <TutorialLink id="B7" />
          <span>Menampilkan {filteredAndSorted.length} dari {results.length} data</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryPill label="Dikumpulkan" value={summary.submitted} tone="success" />
        <SummaryPill label="Waktu Habis" value={summary.timeExpired} tone="warning" />
        <SummaryPill label="Perlu Ditinjau" value={summary.needsReview} tone="danger" />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]">
        <table className="w-full text-left text-sm text-[var(--color-text)]">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)] text-xs uppercase text-[var(--color-text-muted)]">
            <tr>
              <th className="w-8 px-4 py-3"></th>
              <th
                className="cursor-pointer px-4 py-3 font-semibold transition-colors hover:text-[var(--color-text)]"
                onClick={() => toggleSort("nama")}
              >
                Nama {sortField === "nama" && (sortOrder === "asc" ? "↑" : "↓")}
              </th>
              <th
                className="cursor-pointer px-4 py-3 font-semibold transition-colors hover:text-[var(--color-text)]"
                onClick={() => toggleSort("kelas")}
              >
                Kelas {sortField === "kelas" && (sortOrder === "asc" ? "↑" : "↓")}
              </th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Durasi</th>
              <th className="px-4 py-3 text-center font-semibold text-[var(--color-success-fg)]">Benar</th>
              <th className="px-4 py-3 text-center font-semibold text-[var(--color-danger-fg)]">Salah</th>
              <th className="px-4 py-3 text-center font-semibold text-[var(--color-warning-fg)]">Kosong</th>
              <th className="px-4 py-3 font-semibold">Peringatan</th>
              <th
                className="cursor-pointer px-4 py-3 text-right font-semibold transition-colors hover:text-[var(--color-text)]"
                onClick={() => toggleSort("score")}
              >
                Skor {sortField === "score" && (sortOrder === "asc" ? "↑" : "↓")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                  Tidak ada data yang cocok.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((row) => (
                <React.Fragment key={row.session_id}>
                  <tr className={`transition-colors hover:bg-[var(--color-surface)]/50 ${
                    row.infraction_count > 0 || row.status === "time_expired"
                      ? "bg-[var(--color-danger-bg)]"
                      : ""
                  }`}>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => toggleExpand(row.session_id)}
                        className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
                      >
                        {expandedRow === row.session_id ? "▼" : "▶"}
                      </button>
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {row.nama}
                      {row.has_pending_essay && (
                        <span className="ml-2 inline-flex rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-warning-fg)]">
                          Menunggu Koreksi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">{row.kelas}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                        ["submitted", "time_expired", "exit_verified"].includes(row.status)
                          ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                          : "bg-[var(--color-info-bg)] text-[var(--color-info-fg)]"
                      }`}>
                        {statusLabels[displayStatus(row.status)] ?? row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)]">
                      {row.durasi_menit !== null ? `${row.durasi_menit} m` : "—"}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-[var(--color-success-fg)]">{row.benar}</td>
                    <td className="px-4 py-3 text-center font-bold text-[var(--color-danger-fg)]">{row.salah}</td>
                    <td className="px-4 py-3 text-center font-bold text-[var(--color-warning-fg)]">{row.kosong}</td>
                    <td className="px-4 py-3">
                      {row.infraction_count > 0 ? (
                        <span className="inline-flex rounded-full bg-[var(--color-danger-bg)] px-2 py-0.5 text-xs font-bold text-[var(--color-danger-fg)]">
                          {row.infraction_count}x
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--color-text-muted)]">-</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-right font-bold ${
                      row.score === null ? "text-[var(--color-warning-fg)]" :
                      row.score >= kkm ? "text-[var(--color-success-fg)]" : row.score >= kkm * (2 / 3) ? "text-[var(--color-warning-fg)]" : "text-[var(--color-danger-fg)]"
                    }`}>
                      {row.score === null ? "Pending" : row.score}
                      {(row.attempts ?? 1) > 1 && (
                        <span
                          title="Siswa mengulang ujian; yang tersimpan adalah nilai tertinggi."
                          className="block text-[10px] font-semibold text-[var(--color-text-muted)]"
                        >
                          ↻ {row.attempts} percobaan
                        </span>
                      )}
                    </td>
                  </tr>
                  
                  {/* Expanded Detail Row */}
                  {expandedRow === row.session_id && (
                    <tr className="bg-[var(--color-surface)]/30">
                      <td colSpan={10} className="p-0">
                        <div className="border-t border-[var(--color-border)] p-4 shadow-inner">
                          <h4 className="mb-3 text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                            Detail Jawaban (Nomor Soal)
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {row.details.map((det) => {
                              let statusColor = "bg-[var(--color-surface)] text-[var(--color-text-muted)] border-[var(--color-border)]"; // Kosong
                              if (det.student_option_id) {
                                statusColor = det.is_correct
                                  ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)] border-[var(--color-success)]/30"
                                  : "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)] border-[var(--color-danger)]/30";
                              }

                              return (
                                <div
                                  key={det.question_id}
                                  className={`flex h-8 w-8 items-center justify-center rounded border text-xs font-medium ${statusColor} ${
                                    det.is_doubt ? "ring-2 ring-[var(--color-warning)] ring-offset-1 ring-offset-[var(--color-background)]" : ""
                                  }`}
                                  title={
                                    !det.student_option_id
                                      ? "Kosong"
                                      : det.is_correct
                                        ? "Benar"
                                        : "Salah"
                                  }
                                >
                                  {det.question_order}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SummaryPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "success" | "warning" | "danger";
}) {
  const toneClass = {
    success: "border-[var(--color-success)]/20 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
    warning: "border-[var(--color-warning)]/20 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
    danger: "border-[var(--color-danger)]/20 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  }[tone];

  return (
    <div className={`rounded-lg border px-4 py-3 ${toneClass}`}>
      <p className="text-xs font-semibold uppercase opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
