"use client";

import React, { useState, useMemo } from "react";
import type { StudentResult } from "@/app/actions/results";

interface ResultsTableProps {
  results: StudentResult[];
}

export default function ResultsTable({ results }: ResultsTableProps) {
  const [search, setSearch] = useState("");
  const [filterKelas, setFilterKelas] = useState("ALL");
  const [sortField, setSortField] = useState<"nama" | "score" | "kelas">("nama");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Daftar kelas unik untuk dropdown filter
  const uniqueClasses = useMemo(() => {
    const classes = new Set(results.map((r) => r.kelas));
    return Array.from(classes).sort();
  }, [results]);

  // Filter & Sort
  const filteredAndSorted = useMemo(() => {
    let filtered = results;

    if (search.trim()) {
      const q = search.toLowerCase();
      filtered = filtered.filter((r) => r.nama.toLowerCase().includes(q));
    }

    if (filterKelas !== "ALL") {
      filtered = filtered.filter((r) => r.kelas === filterKelas);
    }

    filtered.sort((a, b) => {
      let comparison = 0;
      if (sortField === "nama") {
        comparison = a.nama.localeCompare(b.nama);
      } else if (sortField === "kelas") {
        comparison = a.kelas.localeCompare(b.kelas);
      } else if (sortField === "score") {
        comparison = (a.score || 0) - (b.score || 0);
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return filtered;
  }, [results, search, filterKelas, sortField, sortOrder]);

  const toggleSort = (field: "nama" | "score" | "kelas") => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const toggleExpand = (sessionId: string) => {
    setExpandedRow((prev) => (prev === sessionId ? null : sessionId));
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3">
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
        </div>
        <div className="text-sm text-[var(--color-text-muted)]">
          Menampilkan {filteredAndSorted.length} dari {results.length} data
        </div>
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
              <th className="px-4 py-3 text-center font-semibold text-emerald-400">Benar</th>
              <th className="px-4 py-3 text-center font-semibold text-red-400">Salah</th>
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
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--color-text-muted)]">
                  Tidak ada data yang cocok.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((row) => (
                <React.Fragment key={row.session_id}>
                  <tr className="transition-colors hover:bg-[var(--color-surface)]/50">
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
                        <span className="ml-2 inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          Menunggu Koreksi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">{row.kelas}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                        ["submitted", "time_expired", "exit_verified"].includes(row.status)
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-blue-500/10 text-blue-400"
                      }`}>
                        {row.status === "exit_verified" ? "Selesai (Verified)" : row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)]">
                      {row.durasi_menit !== null ? `${row.durasi_menit} m` : "—"}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-400">{row.benar}</td>
                    <td className="px-4 py-3 text-center font-bold text-red-400">{row.salah}</td>
                    <td className={`px-4 py-3 text-right font-bold ${
                      row.score === null ? "text-amber-400" :
                      row.score >= 75 ? "text-emerald-400" : row.score >= 50 ? "text-amber-400" : "text-red-400"
                    }`}>
                      {row.score === null ? "Pending" : row.score}
                    </td>
                  </tr>
                  
                  {/* Expanded Detail Row */}
                  {expandedRow === row.session_id && (
                    <tr className="bg-[var(--color-surface)]/30">
                      <td colSpan={8} className="p-0">
                        <div className="border-t border-[var(--color-border)] p-4 shadow-inner">
                          <h4 className="mb-3 text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                            Detail Jawaban (Nomor Soal)
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {row.details.map((det) => {
                              let statusColor = "bg-[var(--color-surface)] text-[var(--color-text-muted)] border-[var(--color-border)]"; // Kosong
                              if (det.student_option_id) {
                                statusColor = det.is_correct
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                  : "bg-red-500/10 text-red-400 border-red-500/30";
                              }

                              return (
                                <div
                                  key={det.question_id}
                                  className={`flex h-8 w-8 items-center justify-center rounded border text-xs font-medium ${statusColor} ${
                                    det.is_doubt ? "ring-2 ring-amber-400 ring-offset-1 ring-offset-[var(--color-background)]" : ""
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
