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
import { Input } from "@/components/ui/form-field";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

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
    ? "border-[var(--color-warning)]/20 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]";

  return (
    <span className={`inline-flex items-center overflow-hidden rounded-[var(--radius-sm)] border font-mono text-xs ${colorClass}`}>
      <span className="px-1.5 py-0.5">
        <span className={tone === "amber" ? "mr-1 opacity-70" : "mr-1 text-[var(--color-text-muted)]"}>
          {label}:
        </span>
        {value || "-"}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        disabled={!value}
        title={copied ? "Tersalin" : `Salin ${label}`}
        aria-label={copied ? "Tersalin" : `Salin ${label}`}
        className="flex h-6 w-7 items-center justify-center border-l border-current/15 transition-colors hover:bg-black/10 disabled:opacity-40"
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

/* Shared row action menu — kebab with secondary actions */
function RowActions({
  exam,
  basePath,
  onRequestDelete,
  isDeleting,
}: {
  exam: Exam;
  basePath: string;
  onRequestDelete: (exam: Exam) => void;
  isDeleting: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      <Link href={`${basePath}/${exam.id}/monitor`}>
        <Button variant="secondary" size="sm">Monitor</Button>
      </Link>
      <DropdownMenu>
        <DropdownItem href={`${basePath}/${exam.id}/results`}>Rekap Hasil</DropdownItem>
        {exam.tipe_ujian === "internal" && (
          <DropdownItem href={`${basePath}/${exam.id}/questions`}>Kelola Soal</DropdownItem>
        )}
        <DropdownItem href={`${basePath}/${exam.id}/edit`}>Edit Ujian</DropdownItem>
        <DropdownItem tone="danger" onClick={() => onRequestDelete(exam)} disabled={isDeleting}>
          Hapus Ujian
        </DropdownItem>
      </DropdownMenu>
    </div>
  );
}

export default function ExamList({ exams, basePath }: ExamListProps) {
  const toast = useToast();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Exam | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<ExamFilter>("all");

  async function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setIsDeleting(target.id);
    try {
      await deleteExam(target.id);
      toast.success(`Ujian "${target.mapel}" berhasil dihapus.`);
    } catch {
      toast.error("Gagal menghapus ujian. Coba lagi.");
    } finally {
      setIsDeleting(null);
      setPendingDelete(null);
    }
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold">Daftar Ujian</h2>

        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <div className="flex rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            {filterItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === item.key
                    ? "bg-gradient-brand text-white shadow-token-sm"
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
            <Input
              type="text"
              className="!py-2 pl-9"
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
        <>
          {/* ── Mobile: card list ── */}
          <div className="space-y-3 md:hidden">
            {filteredExams.map((exam) => (
              <div
                key={exam.id}
                className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{exam.mapel}</h3>
                    <Badge variant={exam.tipe_ujian === "internal" ? "info" : "purple"} className="mt-1">
                      {exam.tipe_ujian}
                    </Badge>
                  </div>
                  <RowActions exam={exam} basePath={basePath} onRequestDelete={setPendingDelete} isDeleting={isDeleting === exam.id} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ExamCode label="Masuk" value={exam.token} />
                  <ExamCode label="Pengawas" value={exam.proctor_pin || ""} tone="amber" />
                </div>
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  {formatDateTime(exam.waktu_mulai)} — {formatDateTime(exam.waktu_selesai)}
                </p>
              </div>
            ))}
          </div>

          {/* ── Desktop: table ── */}
          <div className="hidden md:block">
            <Table>
              <TableHead>
                <TableCell header>Mapel</TableCell>
                <TableCell header>Tipe & Token</TableCell>
                <TableCell header>Waktu Pelaksanaan</TableCell>
                <TableCell
                  header
                  className="sticky right-0 z-10 bg-[var(--color-surface)] text-right shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]"
                >
                  Aksi
                </TableCell>
              </TableHead>
              <TableBody>
                {filteredExams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="font-medium">{exam.mapel}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1.5">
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
                    <TableCell className="sticky right-0 z-10 bg-[var(--color-surface-light)] text-right shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]">
                      <RowActions exam={exam} basePath={basePath} onRequestDelete={setPendingDelete} isDeleting={isDeleting === exam.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus ujian ini?"
        description={
          pendingDelete
            ? `Ujian "${pendingDelete.mapel}" beserta seluruh soal dan sesi siswanya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={isDeleting !== null}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
