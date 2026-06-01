"use client";

import Link from "next/link";
import { formatDateTime } from "@/lib/utils";
import type { Exam } from "@/types";
import { deleteExam } from "@/app/actions/exam";
import { useState } from "react";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";

interface ExamListProps {
  exams: Exam[];
  basePath: string;
}

type ExamFilter = "all" | "active" | "upcoming" | "finished";

function getExamStatus(exam: Pick<Exam, "waktu_mulai" | "waktu_selesai">): ExamFilter {
  const now = Date.now();
  const start = new Date(exam.waktu_mulai).getTime();
  const end = new Date(exam.waktu_selesai).getTime();

  if (now < start) return "upcoming";
  if (now > end) return "finished";
  return "active";
}

function ExamCode({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "amber";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  const colorClass = tone === "amber"
    ? "border-amber-500/20 bg-amber-500/10 text-amber-500"
    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]";

  return (
    <span className={`inline-flex items-center overflow-hidden rounded-[var(--radius-sm)] border font-mono text-xs ${colorClass}`}>
      <span className="px-1.5 py-0.5">
        <span className={tone === "amber" ? "mr-1 text-amber-500/70" : "mr-1 text-[var(--color-text-muted)]"}>
          {label}:
        </span>
        {value || "-"}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        disabled={!value}
        title={copied ? "Tersalin" : `Salin ${label}`}
        className="flex h-6 w-7 items-center justify-center border-l border-current/15 transition-colors hover:bg-white/10 disabled:opacity-40"
      >
        {copied ? (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
          </svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h6A1.5 1.5 0 0 1 16 3.5v8a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 7 11.5v-8Z" />
            <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5H6v6.5A2.5 2.5 0 0 0 8.5 14H13v.5A1.5 1.5 0 0 1 11.5 16h-6A1.5 1.5 0 0 1 4 14.5v-8Z" />
          </svg>
        )}
      </button>
    </span>
  );
}

export default function ExamList({ exams, basePath }: ExamListProps) {
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<ExamFilter>("all");

  async function handleDelete(id: string) {
    if (!window.confirm("Apakah Anda yakin ingin menghapus ujian ini?")) {
      return;
    }
    setIsDeleting(id);
    await deleteExam(id);
    setIsDeleting(null);
  }

  const filteredExams = exams.filter((exam) => {
    const q = searchQuery.toLowerCase();
    const matchesQuery = (
      exam.mapel.toLowerCase().includes(q) ||
      exam.token.toLowerCase().includes(q) ||
      (exam.tipe_ujian && exam.tipe_ujian.toLowerCase().includes(q))
    );

    const matchesFilter = filter === "all" || getExamStatus(exam) === filter;
    return matchesQuery && matchesFilter;
  });

  const filterItems: Array<{ key: ExamFilter; label: string }> = [
    { key: "all", label: "Semua" },
    { key: "active", label: "Aktif" },
    { key: "upcoming", label: "Belum mulai" },
    { key: "finished", label: "Selesai" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-bold">Daftar Ujian</h2>
        
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            {filterItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === item.key
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <svg className="h-4 w-4 text-[var(--color-text-muted)]" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
              </svg>
            </div>
            <input
              type="text"
              className="block w-full rounded-md border-0 py-1.5 pl-9 pr-3 text-sm ring-1 ring-inset ring-[var(--color-border)] placeholder:text-[var(--color-text-muted)] focus:ring-2 focus:ring-inset focus:ring-[var(--color-primary)] bg-[var(--color-surface)] text-[var(--color-text)]"
              placeholder="Cari mapel atau token..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Link href={`${basePath}/create`}>
            <Button
              className="w-full sm:w-auto"
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
                </svg>
              }
            >
              Buat Ujian
            </Button>
          </Link>
        </div>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          title="Belum Ada Ujian"
          description="Mulai dengan membuat ujian pertama Anda."
          action={
            <Link href={`${basePath}/create`}>
              <Button size="sm">Buat Ujian Pertama</Button>
            </Link>
          }
        />
      ) : filteredExams.length === 0 ? (
        <div className="py-12 text-center text-[var(--color-text-muted)]">
          Tidak ada ujian yang cocok dengan filter atau pencarian saat ini.
        </div>
      ) : (
        <Table>
          <TableHead>
            <TableCell header>Mapel</TableCell>
            <TableCell header>Tipe & Token</TableCell>
            <TableCell header>Waktu Pelaksanaan</TableCell>
            <TableCell header className="text-right">Aksi</TableCell>
          </TableHead>
          <TableBody>
            {filteredExams.map((exam) => (
              <TableRow key={exam.id}>
                <TableCell className="font-medium">{exam.mapel}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1.5 items-start">
                    <Badge variant={exam.tipe_ujian === "internal" ? "info" : "purple"}>
                      {exam.tipe_ujian}
                    </Badge>
                    <div className="flex gap-2">
                      <ExamCode label="Masuk" value={exam.token} />
                      <ExamCode label="Pengawas" value={exam.proctor_pin || ""} tone="amber" />
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-[var(--color-text-muted)]">
                  <div>{formatDateTime(exam.waktu_mulai)}</div>
                  <div>s/d {formatDateTime(exam.waktu_selesai)}</div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link href={`${basePath}/${exam.id}/monitor`}>
                      <Button variant="ghost" size="sm" className="!text-emerald-400 hover:!bg-emerald-500/10">Monitor</Button>
                    </Link>
                    <Link href={`${basePath}/${exam.id}/results`}>
                      <Button variant="ghost" size="sm" className="!text-blue-400 hover:!bg-blue-500/10">Rekap</Button>
                    </Link>
                    {exam.tipe_ujian === "internal" && (
                      <Link href={`${basePath}/${exam.id}/questions`}>
                        <Button variant="ghost" size="sm">Soal</Button>
                      </Link>
                    )}
                    <Link href={`${basePath}/${exam.id}/edit`}>
                      <Button variant="secondary" size="sm">Edit</Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="!text-red-400 hover:!bg-red-500/10"
                      onClick={() => handleDelete(exam.id)}
                      disabled={isDeleting === exam.id}
                      loading={isDeleting === exam.id}
                    >
                      Hapus
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
