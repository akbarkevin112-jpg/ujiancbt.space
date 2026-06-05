"use client";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { useState } from "react";
import Link from "next/link";
import type { StudentResult } from "@/app/actions/results";

interface GradingListProps {
  examId: string;
  results: StudentResult[];
  /** "/admin/exams" (default) atau "/teacher/exams". */
  basePath?: string;
}

export default function GradingList({ examId, results, basePath = "/admin/exams" }: GradingListProps) {
  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center text-sm text-[var(--color-text-muted)]">
        Belum ada siswa yang memerlukan koreksi manual, atau ujian belum dikerjakan.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]">
        <table className="w-full text-left text-sm text-[var(--color-text)]">
          <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)] text-xs uppercase text-[var(--color-text-muted)]">
            <tr>
              <th className="px-4 py-3 font-semibold">Nama Siswa</th>
              <th className="px-4 py-3 font-semibold">Kelas</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {results.map((row) => (
              <tr key={row.session_id} className="transition-colors hover:bg-[var(--color-surface)]/50">
                <td className="px-4 py-3 font-medium">{row.nama}</td>
                <td className="px-4 py-3 text-[var(--color-text-muted)]">{row.kelas}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-[var(--color-warning-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--color-warning-fg)]">
                    Menunggu Koreksi
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`${basePath}/${examId}/grade/${row.session_id}`}
                    className="rounded-lg bg-[var(--color-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
                  >
                    Koreksi
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
