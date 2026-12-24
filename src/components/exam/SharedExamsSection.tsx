"use client";

import { useState } from "react";
import Link from "next/link";
import type { Exam } from "@/types";
import { EXAM_CATEGORY_LABELS } from "@/types";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import FilterTiles from "@/components/ui/filter-tiles";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";
import { getExamTimeStatus, type ExamTimeStatus } from "./ExamStatusBadge";
import { DuplicateExamDialog } from "./DuplicateExamButton";

type Access = "edit" | "rekap";
type AccessFilter = "all" | Access;
type Row = { exam: Exam; access: Access };

function formatDay(value: string) {
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

const STATUS_BADGE: Record<ExamTimeStatus, "info" | "neutral" | "success"> = {
  Aktif: "info",
  "Belum mulai": "neutral",
  Selesai: "success",
};

/**
 * Daftar ujian yang DIBAGIKAN ke guru oleh admin/pembuat, dalam satu tabel.
 * Akses edit: ubah ujian, kelola soal, duplikat, monitor, hasil. Akses rekap:
 * monitor & hasil saja (nilai essay dari halaman hasil). Tanpa Hapus.
 */
export default function SharedExamsSection({
  editable,
  rekap,
  owners = {},
  basePath,
}: {
  editable: Exam[];
  rekap: Exam[];
  /** Nama pembuat ujian per id profil. */
  owners?: Record<string, string>;
  basePath: string;
}) {
  const [filter, setFilter] = useState<AccessFilter>("all");
  const [duplicating, setDuplicating] = useState<Exam | null>(null);
  const [now] = useState(() => Date.now());

  const rows: Row[] = [
    ...editable.map((exam) => ({ exam, access: "edit" as const })),
    ...rekap.map((exam) => ({ exam, access: "rekap" as const })),
  ].sort((a, b) => new Date(b.exam.waktu_mulai).getTime() - new Date(a.exam.waktu_mulai).getTime());
  const shown = filter === "all" ? rows : rows.filter((r) => r.access === filter);

  return (
    <section className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)]">
      <FilterTiles<AccessFilter>
        label="Saring menurut akses"
        active={filter}
        onChange={setFilter}
        tiles={[
          { key: "all", label: "Semua", value: rows.length },
          { key: "edit", label: "Bisa diedit", value: editable.length },
          { key: "rekap", label: "Rekap hasil", value: rekap.length },
        ]}
      />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-[15px]">
          <thead>
            <tr className="whitespace-nowrap border-y border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
              <th scope="col" className="px-5 py-2.5 font-semibold">Ujian</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Jadwal</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Akses</th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ exam, access }) => {
              const status = getExamTimeStatus(exam.waktu_mulai, exam.waktu_selesai, now, exam.durasi_per_siswa);
              const base = `${basePath}/${exam.id}`;
              const internal = exam.tipe_ujian === "internal";
              const isEdit = access === "edit";
              // Satu tombol utama sesuai keadaan ujian; sisanya di menu titik tiga.
              const primary: "monitor" | "results" | "questions" | "edit" =
                status === "Aktif" ? "monitor" : status === "Selesai" || !isEdit ? "results" : internal ? "questions" : "edit";
              const primaryLabel = {
                monitor: "Monitor",
                results: "Hasil",
                questions: "Kelola soal",
                edit: "Pengaturan",
              }[primary];
              const primaryHref = { monitor: "monitor", results: "results", questions: "questions", edit: "edit" }[primary];
              const kategori = EXAM_CATEGORY_LABELS[exam.kategori ?? "ulangan_harian"].full;
              const owner = exam.created_by ? owners[exam.created_by] : undefined;

              return (
                <tr key={`${access}-${exam.id}`} className="border-b border-[var(--color-border)] last:border-b-0">
                  <td className="px-5 py-3 align-top">
                    <span className="block font-semibold">{exam.mapel}</span>
                    <span className="block text-sm text-[var(--color-text-muted)]">
                      {kategori}
                      {owner && <> · dari {owner}</>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-top">
                    <span className="block">{formatDay(exam.waktu_mulai)}</span>
                    <span className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
                      {formatTime(exam.waktu_mulai)}–{formatTime(exam.waktu_selesai)}
                      <Badge variant={STATUS_BADGE[status]}>{status === "Aktif" ? "Berjalan" : status}</Badge>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-top">
                    <span className="rounded-[5px] border border-[var(--color-border-light)] px-2 py-px text-[13px]">
                      {isEdit ? "Bisa diedit" : "Rekap hasil"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-2.5 align-top">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link href={`${base}/${primaryHref}`}>
                        <Button size="sm" variant={primary === "monitor" ? "primary" : "secondary"}>
                          {primaryLabel}
                        </Button>
                      </Link>
                      <DropdownMenu label={`Aksi lain untuk ${exam.mapel}`}>
                        {primary !== "monitor" && <DropdownItem href={`${base}/monitor`}>Pantau (Live Monitor)</DropdownItem>}
                        {primary !== "results" && <DropdownItem href={`${base}/results`}>Hasil</DropdownItem>}
                        {isEdit && internal && primary !== "questions" && (
                          <DropdownItem href={`${base}/questions`}>Kelola soal</DropdownItem>
                        )}
                        {isEdit && primary !== "edit" && <DropdownItem href={`${base}/edit`}>Pengaturan</DropdownItem>}
                        {isEdit && <DropdownItem onClick={() => setDuplicating(exam)}>Duplikat</DropdownItem>}
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {duplicating && (
        <DuplicateExamDialog
          key={duplicating.id}
          open
          examId={duplicating.id}
          mapel={duplicating.mapel}
          defaultKategori={duplicating.kategori ?? "ulangan_harian"}
          onClose={() => setDuplicating(null)}
        />
      )}
    </section>
  );
}
