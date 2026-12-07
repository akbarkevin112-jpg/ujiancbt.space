"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/utils";
import type { Exam, ExamCategory, ExamFolder } from "@/types";
import { EXAM_CATEGORY_LABELS, EXAM_CATEGORIES } from "@/types";
import { deleteExam, bulkDeleteExams, bulkSetExamCategory, bulkSetExamArchived, bulkSetExamFolder, duplicateExam, setExamActive } from "@/app/actions/exam";
import { NO_FOLDER, countByFolder, matchesFolder } from "@/lib/exam-folders";
import { useMemo, useState, useTransition } from "react";
import { Table, TableHead, TableBody, TableRow, TableCell } from "@/components/ui/table";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form-field";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import ExamAccessModal from "./ExamAccessModal";
import BulkExamAccessModal from "./BulkExamAccessModal";
import ExamStatusBadge from "./ExamStatusBadge";
import { getExamEffectiveEndMs } from "@/lib/exam-timing";
import ExamFolderManager, { FolderIcon } from "./ExamFolderManager";
import type { PendingGradingCounts } from "@/lib/pending-grading";

interface ExamListProps {
  exams: Exam[];
  basePath: string;
  /** Kategori awal dari URL (?kategori=...) untuk filter. */
  initialCategory?: string;
  /** Gating paket: berbagi & akses edit ujian (Pro+). Default true. */
  canShareExam?: boolean;
  /** Folder ujian sekolah (mis. "ASAS 2026"); dibuat admin, terlihat semua guru. */
  folders?: ExamFolder[];
  /** Admin sekolah: tampilkan tombol "Kelola Folder". */
  canManageFolders?: boolean;
  /** id ujian → jumlah siswa yang menunggu koreksi essay. */
  pendingGrading?: PendingGradingCounts;
  /** Buka dengan saringan "Perlu koreksi" aktif (?koreksi=1 dari dashboard). */
  initialNeedsGrading?: boolean;
}

const NO_PENDING_GRADING: PendingGradingCounts = {};

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]";

type ExamFilter = "all" | "active" | "upcoming" | "finished";

type SortKey =
  | "created_desc"
  | "created_asc"
  | "start_desc"
  | "start_asc"
  | "mapel_asc"
  | "mapel_desc";

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: "created_desc", label: "Terbaru dibuat" },
  { key: "created_asc", label: "Terlama dibuat" },
  { key: "start_desc", label: "Waktu mulai: terbaru" },
  { key: "start_asc", label: "Waktu mulai: terlama" },
  { key: "mapel_asc", label: "Mapel: A–Z" },
  { key: "mapel_desc", label: "Mapel: Z–A" },
];

function ms(value: string): number {
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function compareExams(a: Exam, b: Exam, sort: SortKey): number {
  switch (sort) {
    case "created_asc":
      return ms(a.created_at) - ms(b.created_at);
    case "start_desc":
      return ms(b.waktu_mulai) - ms(a.waktu_mulai);
    case "start_asc":
      return ms(a.waktu_mulai) - ms(b.waktu_mulai);
    case "mapel_asc":
      return a.mapel.localeCompare(b.mapel, "id", { sensitivity: "base" });
    case "mapel_desc":
      return b.mapel.localeCompare(a.mapel, "id", { sensitivity: "base" });
    case "created_desc":
    default:
      return ms(b.created_at) - ms(a.created_at);
  }
}

function getExamStatus(exam: Pick<Exam, "waktu_mulai" | "waktu_selesai" | "durasi_per_siswa">): ExamFilter {
  const now = Date.now();
  const start = new Date(exam.waktu_mulai).getTime();
  // Mode durasi per siswa: masih berjalan sampai waktu_selesai + durasi.
  const end = getExamEffectiveEndMs(exam);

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

/* Badge penanda ujian yang memakai roster peserta (nama dikunci ke daftar). */
function RosterBadge() {
  return (
    <Badge variant="success">
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
        <path d="M7 8a3 3 0 100-6 3 3 0 000 6ZM14.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5ZM1.615 16.428a1.224 1.224 0 01-.569-1.175 6.002 6.002 0 0111.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 017 18a9.953 9.953 0 01-5.385-1.572ZM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 00-1.588-3.755 4.502 4.502 0 015.874 2.636.818.818 0 01-.36.98A7.465 7.465 0 0114.5 16Z" />
      </svg>
      Roster
    </Badge>
  );
}

/** Kategori efektif sebuah ujian (default Ulangan Harian bila belum diatur). */
function examCategory(exam: Exam): ExamCategory {
  return exam.kategori ?? "ulangan_harian";
}

/** Apakah ujian sedang diarsipkan (archived_at terisi). */
function isArchived(exam: Exam): boolean {
  return Boolean(exam.archived_at);
}

/** Apakah ujian dinonaktifkan (aktif === false). Default/undefined = aktif. */
function isDeactivated(exam: Exam): boolean {
  return exam.aktif === false;
}

/* Label status aktif/nonaktif ujian (saklar manual pengajar). Dua keadaan:
   Aktif (hijau) = siswa bisa masuk; Nonaktif (merah) = akses siswa diblokir. */
function ActiveBadge({ aktif }: { aktif: boolean }) {
  if (aktif) {
    return (
      <span
        title="Ujian aktif — siswa bisa masuk"
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-success-fg)]"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success-fg)]" aria-hidden />
        Aktif
      </span>
    );
  }
  return (
    <span
      title="Ujian dinonaktifkan — siswa tidak bisa masuk"
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-danger-fg)]"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
        <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" clipRule="evenodd" />
      </svg>
      Nonaktif
    </span>
  );
}

function PencilIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z" />
      <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z" />
    </svg>
  );
}

/* Badge "Perlu koreksi": ada siswa yang essay-nya belum dinilai → ke halaman Koreksi Essay. */
function GradingBadge({ href, count }: { href: string; count: number }) {
  return (
    <Link
      href={href}
      title={`${count} siswa menunggu koreksi essay. Klik untuk mengoreksi.`}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-warning-fg)] transition-opacity hover:opacity-80"
    >
      <PencilIcon className="h-3.5 w-3.5" />
      Perlu koreksi · {count}
    </Link>
  );
}

/* Badge penanda ujian yang sedang diarsipkan. */
function ArchivedBadge() {
  return (
    <span
      title="Ujian ini diarsipkan"
      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
        <path d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-.75.75H2.75A.75.75 0 0 1 2 6.25v-1.5Z" />
        <path fillRule="evenodd" d="M3.5 8.5h13V15A1.5 1.5 0 0 1 15 16.5H5A1.5 1.5 0 0 1 3.5 15V8.5Zm4 2.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
      </svg>
      Arsip
    </span>
  );
}

/* Chip kategori ujian (UH / STS / SAS) — tooltip nama lengkap. */
function CategoryBadge({ kategori }: { kategori: ExamCategory }) {
  const { short, full } = EXAM_CATEGORY_LABELS[kategori];
  return (
    <span
      title={full}
      className="inline-flex items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]"
    >
      {short}
    </span>
  );
}

/* Chip folder ujian (mis. "ASAS 2026"). */
function FolderBadge({ nama }: { nama: string }) {
  return (
    <span
      title={`Folder: ${nama}`}
      className="inline-flex max-w-[12rem] items-center gap-1 rounded-full border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--color-text)]"
    >
      <FolderIcon className="h-3 w-3" />
      <span className="truncate">{nama}</span>
    </span>
  );
}

/* Tombol filter folder (chip). */
function FolderChip({
  active,
  onClick,
  label,
  count,
  muted = false,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex max-w-[16rem] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text)]"
          : `border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]/60 hover:text-[var(--color-text)] ${
              muted ? "text-[var(--color-text-muted)]" : "text-[var(--color-text)]"
            }`
      }`}
    >
      <span className="truncate">{label}</span>
      {count !== undefined && (
        <span className="rounded-full bg-[var(--color-surface-light)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-text-muted)]">
          {count}
        </span>
      )}
    </button>
  );
}

/* Shared row action menu — kebab with secondary actions */
function RowActions({
  exam,
  basePath,
  canShareExam,
  onRequestDelete,
  onToggleArchive,
  onManageAccess,
  onManageEditAccess,
  onDuplicate,
  onToggleActive,
  isDeleting,
  isArchiving,
}: {
  exam: Exam;
  basePath: string;
  canShareExam: boolean;
  onRequestDelete: (exam: Exam) => void;
  onToggleArchive: (exam: Exam) => void;
  onManageAccess: (exam: Exam) => void;
  onManageEditAccess: (exam: Exam) => void;
  onDuplicate: (exam: Exam) => void;
  onToggleActive: (exam: Exam) => void;
  isDeleting: boolean;
  isArchiving: boolean;
}) {
  const archived = isArchived(exam);
  return (
    <div className="flex items-center justify-end gap-1.5">
      <Link href={`${basePath}/${exam.id}/monitor`}>
        <Button variant="secondary" size="sm">Monitor</Button>
      </Link>
      <DropdownMenu>
        {exam.tipe_ujian === "internal" && (
          <DropdownItem href={`${basePath}/${exam.id}/questions`}>Kelola Soal</DropdownItem>
        )}
        <DropdownItem href={`${basePath}/${exam.id}/results`}>Rekap Hasil</DropdownItem>
        {canShareExam && (
          <>
            <DropdownItem onClick={() => onManageAccess(exam)}>Atur Akses Rekap</DropdownItem>
            <DropdownItem onClick={() => onManageEditAccess(exam)}>Atur Akses Edit</DropdownItem>
          </>
        )}
        <DropdownItem href={`${basePath}/${exam.id}/edit`}>Edit Ujian</DropdownItem>
        <DropdownItem onClick={() => onDuplicate(exam)}>Duplikat Ujian</DropdownItem>
        <DropdownItem
          tone={isDeactivated(exam) ? "default" : "danger"}
          onClick={() => onToggleActive(exam)}
          disabled={isArchiving}
        >
          {isDeactivated(exam) ? "Aktifkan Ujian" : "Nonaktifkan Ujian"}
        </DropdownItem>
        <DropdownItem onClick={() => onToggleArchive(exam)} disabled={isArchiving}>
          {archived ? "Pulihkan dari Arsip" : "Arsipkan Ujian"}
        </DropdownItem>
        <DropdownItem tone="danger" onClick={() => onRequestDelete(exam)} disabled={isDeleting}>
          Hapus Ujian
        </DropdownItem>
      </DropdownMenu>
    </div>
  );
}

export default function ExamList({
  exams,
  basePath,
  initialCategory,
  canShareExam = true,
  folders = [],
  canManageFolders = false,
  pendingGrading = NO_PENDING_GRADING,
  initialNeedsGrading = false,
}: ExamListProps) {
  const toast = useToast();
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Exam | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<ExamFilter>("all");
  // Saringan "Perlu koreksi": hanya ujian yang masih punya essay belum dinilai.
  const [needsGradingOnly, setNeedsGradingOnly] = useState(initialNeedsGrading);
  // Kategori ditentukan oleh URL (?kategori=) dari sub-menu sidebar — bukan
  // filter dalam-laman lagi (laman UH/STS/SAS terpisah).
  const categoryFilter: ExamCategory | "all" =
    initialCategory && (EXAM_CATEGORIES as string[]).includes(initialCategory)
      ? (initialCategory as ExamCategory)
      : "all";
  // Filter folder: "all", NO_FOLDER, atau id folder. Folder yang baru dihapus → kembali ke "all".
  const [folderFilterRaw, setFolderFilter] = useState<string>("all");
  const folderFilter =
    folderFilterRaw === "all" || folderFilterRaw === NO_FOLDER || folders.some((f) => f.id === folderFilterRaw)
      ? folderFilterRaw
      : "all";
  const [folderManagerOpen, setFolderManagerOpen] = useState(false);
  const folderNames = useMemo(() => new Map(folders.map((f) => [f.id, f.nama])), [folders]);
  const showFolderBar = folders.length > 0 || canManageFolders;
  // Buat-baru membawa kategori & folder aktif → pra-pilih di form, lalu kembali ke laman kategori itu.
  const createParams = new URLSearchParams();
  if (categoryFilter !== "all") createParams.set("kategori", categoryFilter);
  if (folderNames.has(folderFilter)) createParams.set("folder", folderFilter);
  const createQuery = createParams.toString();
  const createHref = createQuery ? `${basePath}/create?${createQuery}` : `${basePath}/create`;
  const [sort, setSort] = useState<SortKey>("created_desc");
  // Tampilan arsip: false = daftar aktif (default), true = hanya ujian arsip.
  const [showArchived, setShowArchived] = useState(false);
  // Pilih banyak ujian -> aksi massal (hapus / pindah kategori / arsip).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkProcessing, startBulk] = useTransition();
  const [accessExam, setAccessExam] = useState<Exam | null>(null);
  const [editAccessExam, setEditAccessExam] = useState<Exam | null>(null);
  const [bulkAccessOpen, setBulkAccessOpen] = useState(false);
  // Duplikat ujian → pilih kategori tujuan (UH/STS/SAS/Remedial).
  const [dupExam, setDupExam] = useState<Exam | null>(null);
  const [dupKategori, setDupKategori] = useState<ExamCategory>("ulangan_harian");
  const [isDuplicating, setIsDuplicating] = useState(false);

  const openDuplicate = (exam: Exam) => {
    setDupExam(exam);
    setDupKategori(examCategory(exam));
  };

  async function confirmDuplicate() {
    if (!dupExam) return;
    setIsDuplicating(true);
    try {
      const res = await duplicateExam(dupExam.id, dupKategori);
      if (res?.error) {
        toast.error(res.error);
      } else {
        if (res?.warning) toast.info(res.warning);
        else toast.success(`Ujian "${dupExam.mapel}" diduplikat ke ${EXAM_CATEGORY_LABELS[dupKategori].full}. Sesuaikan token & jadwal salinan sebelum dipakai.`);
        setDupExam(null);
        router.refresh();
      }
    } catch {
      toast.error("Gagal menduplikat ujian. Coba lagi.");
    } finally {
      setIsDuplicating(false);
    }
  }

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

  const archivedCount = useMemo(() => exams.filter(isArchived).length, [exams]);

  // Ujian (sesuai tampilan aktif/arsip & kategori) yang masih punya siswa menunggu koreksi.
  const gradingCounts = useMemo(() => {
    let current = 0;
    let archived = 0;
    for (const exam of exams) {
      if (exam.tipe_ujian !== "internal" || !((pendingGrading[exam.id] ?? 0) > 0)) continue;
      if (categoryFilter !== "all" && examCategory(exam) !== categoryFilter) continue;
      if (isArchived(exam)) archived += 1;
      if (showArchived ? isArchived(exam) : !isArchived(exam)) current += 1;
    }
    return { current, archived };
  }, [exams, pendingGrading, categoryFilter, showArchived]);
  const pendingOf = (exam: Exam) => (exam.tipe_ujian === "internal" ? pendingGrading[exam.id] ?? 0 : 0);

  // Jumlah per folder mengikuti tampilan (aktif/arsip) & kategori yang sedang dibuka.
  const folderCounts = useMemo(
    () =>
      countByFolder(
        exams.filter(
          (exam) =>
            (showArchived ? isArchived(exam) : !isArchived(exam)) &&
            (categoryFilter === "all" || examCategory(exam) === categoryFilter)
        )
      ),
    [exams, showArchived, categoryFilter]
  );
  const folderCountTotal = useMemo(
    () => Object.values(folderCounts).reduce((sum, n) => sum + n, 0),
    [folderCounts]
  );
  // Untuk modal kelola: semua ujian (aktif + arsip) per folder.
  const folderCountsAll = useMemo(() => countByFolder(exams), [exams]);

  const visibleExams = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const filtered = exams.filter((exam) => {
      // Arsip vs aktif (dimensi terpisah dari status waktu).
      const matchesArchive = showArchived ? isArchived(exam) : !isArchived(exam);
      const matchesQuery =
        exam.mapel.toLowerCase().includes(q) ||
        exam.token.toLowerCase().includes(q) ||
        (exam.tipe_ujian && exam.tipe_ujian.toLowerCase().includes(q));
      const matchesFilter = filter === "all" || getExamStatus(exam) === filter;
      const matchesCategory = categoryFilter === "all" || examCategory(exam) === categoryFilter;
      const matchesGrading =
        !needsGradingOnly || (exam.tipe_ujian === "internal" && (pendingGrading[exam.id] ?? 0) > 0);
      return (
        matchesArchive &&
        matchesQuery &&
        matchesFilter &&
        matchesCategory &&
        matchesGrading &&
        matchesFolder(exam, folderFilter)
      );
    });
    return filtered.sort((a, b) => compareExams(a, b, sort));
  }, [exams, searchQuery, filter, categoryFilter, sort, showArchived, folderFilter, needsGradingOnly, pendingGrading]);

  const allVisibleSelected = visibleExams.length > 0 && visibleExams.every((e) => selected.has(e.id));
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSelectAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (visibleExams.every((e) => next.has(e.id))) visibleExams.forEach((e) => next.delete(e.id));
      else visibleExams.forEach((e) => next.add(e.id));
      return next;
    });
  const clearSelection = () => setSelected(new Set());

  const handleBulkCategory = (kategori: ExamCategory) => {
    const ids = [...selected];
    if (ids.length === 0) return;
    startBulk(async () => {
      const res = await bulkSetExamCategory(ids, kategori);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(`${ids.length} ujian dipindah ke ${EXAM_CATEGORY_LABELS[kategori].full}.`);
        clearSelection();
      }
    });
  };
  const handleBulkFolder = (value: string) => {
    const ids = [...selected];
    if (ids.length === 0 || !value) return;
    const folderId = value === NO_FOLDER ? null : value;
    startBulk(async () => {
      const res = await bulkSetExamFolder(ids, folderId);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(
          folderId
            ? `${ids.length} ujian dimasukkan ke folder "${folderNames.get(folderId) ?? ""}".`
            : `${ids.length} ujian dikeluarkan dari folder.`
        );
        clearSelection();
        router.refresh();
      }
    });
  };
  const confirmBulkDelete = () => {
    const ids = [...selected];
    if (ids.length === 0) return;
    startBulk(async () => {
      const res = await bulkDeleteExams(ids);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(`${ids.length} ujian dihapus.`);
        clearSelection();
      }
      setBulkDeleteOpen(false);
    });
  };

  // Arsipkan / pulihkan ujian (dipakai aksi per-baris maupun massal).
  const handleArchive = (ids: string[], archived: boolean) => {
    if (ids.length === 0) return;
    startBulk(async () => {
      const res = await bulkSetExamArchived(ids, archived);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(
          archived
            ? `${ids.length} ujian diarsipkan.`
            : `${ids.length} ujian dipulihkan dari arsip.`
        );
        clearSelection();
      }
    });
  };

  // Nonaktifkan / aktifkan ujian (kill-switch akses siswa). nextAktif = kebalikan
  // status sekarang: sedang nonaktif → aktifkan (true); sedang aktif → matikan (false).
  const handleToggleActive = (exam: Exam) => {
    const nextAktif = isDeactivated(exam);
    startBulk(async () => {
      const res = await setExamActive([exam.id], nextAktif);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          nextAktif
            ? `Ujian "${exam.mapel}" diaktifkan kembali.`
            : `Ujian "${exam.mapel}" dinonaktifkan — siswa tidak bisa masuk.`
        );
        router.refresh();
      }
    });
  };

  const filterItems: Array<{ key: ExamFilter; label: string }> = [
    { key: "all", label: "Semua" },
    { key: "active", label: "Aktif" },
    { key: "upcoming", label: "Belum mulai" },
    { key: "finished", label: "Selesai" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold">{showArchived ? "Arsip Ujian" : "Daftar Ujian"}</h2>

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

          {/* Saringan "Perlu koreksi" — muncul hanya bila ada essay yang belum dinilai */}
          {(gradingCounts.current > 0 || needsGradingOnly) && (
            <button
              type="button"
              onClick={() => {
                setNeedsGradingOnly((v) => !v);
                clearSelection();
              }}
              aria-pressed={needsGradingOnly}
              title={
                needsGradingOnly
                  ? "Tampilkan semua ujian"
                  : "Tampilkan hanya ujian yang jawaban essay-nya belum dikoreksi"
              }
              className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-lg)] border px-3 py-2 text-xs font-semibold transition-colors ${
                needsGradingOnly
                  ? "border-[var(--color-warning)]/60 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
                  : "border-[var(--color-warning)]/30 bg-[var(--color-surface)] text-[var(--color-warning-fg)] hover:bg-[var(--color-warning-bg)]"
              }`}
            >
              <PencilIcon className="h-4 w-4" />
              Perlu koreksi
              <span className="ml-0.5 rounded-full bg-[var(--color-warning)]/20 px-1.5 py-0.5 text-[10px] font-bold">
                {gradingCounts.current}
              </span>
            </button>
          )}

          {/* Toggle Arsip — alihkan antara daftar aktif & arsip */}
          <button
            type="button"
            onClick={() => {
              setShowArchived((v) => !v);
              clearSelection();
            }}
            aria-pressed={showArchived}
            title={showArchived ? "Kembali ke daftar ujian aktif" : "Lihat ujian yang diarsipkan"}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-lg)] border px-3 py-2 text-xs font-semibold transition-colors ${
              showArchived
                ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 text-[var(--color-text)]"
                : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
            }`}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-.75.75H2.75A.75.75 0 0 1 2 6.25v-1.5Z" />
              <path fillRule="evenodd" d="M3.5 8.5h13V15A1.5 1.5 0 0 1 15 16.5H5A1.5 1.5 0 0 1 3.5 15V8.5Zm4 2.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
            </svg>
            {showArchived ? "Lihat Aktif" : "Arsip"}
            {!showArchived && archivedCount > 0 && (
              <span className="ml-0.5 rounded-full bg-[var(--color-surface-light)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-text-muted)]">
                {archivedCount}
              </span>
            )}
          </button>

          {/* Sort */}
          <label className="relative inline-flex items-center">
            <span className="pointer-events-none absolute left-3 text-[var(--color-text-muted)]">
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M2.24 6.8a.75.75 0 0 0 1.06-.04l1.95-2.1v8.59a.75.75 0 0 0 1.5 0V4.66l1.95 2.1a.75.75 0 1 0 1.1-1.02l-3.25-3.5a.75.75 0 0 0-1.1 0L2.2 5.74a.75.75 0 0 0 .04 1.06ZM17.76 13.2a.75.75 0 0 0-1.06.04l-1.95 2.1V6.75a.75.75 0 0 0-1.5 0v8.59l-1.95-2.1a.75.75 0 1 0-1.1 1.02l3.25 3.5a.75.75 0 0 0 1.1 0l3.25-3.5a.75.75 0 0 0-.04-1.06Z" clipRule="evenodd" />
              </svg>
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Urutkan ujian"
              className="appearance-none rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pl-9 pr-8 text-xs font-semibold text-[var(--color-text)] outline-none transition-colors hover:border-[var(--color-border-light)] focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-2.5 text-[var(--color-text-muted)]">
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
              </svg>
            </span>
          </label>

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

          <Link href={createHref}>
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

      {showFolderBar && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter folder ujian">
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-text-muted)]">
            <FolderIcon className="h-3.5 w-3.5" />
            Folder
          </span>
          <FolderChip active={folderFilter === "all"} onClick={() => setFolderFilter("all")} label="Semua" count={folderCountTotal} />
          {folders.map((folder) => (
            <FolderChip
              key={folder.id}
              active={folderFilter === folder.id}
              onClick={() => setFolderFilter(folder.id)}
              label={folder.nama}
              count={folderCounts[folder.id] ?? 0}
            />
          ))}
          {folders.length > 0 && (
            <FolderChip
              active={folderFilter === NO_FOLDER}
              onClick={() => setFolderFilter(NO_FOLDER)}
              label="Tanpa folder"
              count={folderCounts[NO_FOLDER] ?? 0}
              muted
            />
          )}
          {canManageFolders && (
            <button
              type="button"
              onClick={() => setFolderManagerOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
            >
              {folders.length === 0 ? "+ Buat Folder (mis. ASAS 2026)" : "Kelola Folder"}
            </button>
          )}
        </div>
      )}

      {selected.size > 0 && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-4 py-2.5 shadow-token-sm backdrop-blur-sm">
          <span className="text-sm font-bold text-[var(--color-text)]">{selected.size} dipilih</span>
          {!showArchived && (
            <>
              <span className="mx-1 hidden h-5 w-px bg-[var(--color-border)] sm:block" />
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">Pindah ke</span>
              {EXAM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleBulkCategory(cat)}
                  disabled={isBulkProcessing}
                  title={EXAM_CATEGORY_LABELS[cat].full}
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-primary-light)] disabled:opacity-50"
                >
                  {EXAM_CATEGORY_LABELS[cat].short}
                </button>
              ))}
              {folders.length > 0 && (
                <select
                  value=""
                  onChange={(e) => handleBulkFolder(e.target.value)}
                  disabled={isBulkProcessing}
                  aria-label="Pindahkan ujian terpilih ke folder"
                  className="max-w-[12rem] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs font-semibold text-[var(--color-text)] outline-none transition-colors hover:border-[var(--color-primary-light)] disabled:opacity-50"
                >
                  <option value="">Folder…</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.nama}
                    </option>
                  ))}
                  <option value={NO_FOLDER}>Keluarkan dari folder</option>
                </select>
              )}
            </>
          )}
          <span className="mx-1 hidden h-5 w-px bg-[var(--color-border)] sm:block" />
          <button
            type="button"
            onClick={() => handleArchive([...selected], !showArchived)}
            disabled={isBulkProcessing}
            className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-primary-light)] disabled:opacity-50"
          >
            {showArchived ? "Pulihkan" : "Arsipkan"}
          </button>
          {canShareExam && (
            <button
              type="button"
              onClick={() => setBulkAccessOpen(true)}
              disabled={isBulkProcessing}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-primary-light)] disabled:opacity-50"
            >
              Atur Akses Rekap
            </button>
          )}
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            disabled={isBulkProcessing}
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-danger-fg)] transition-colors hover:opacity-80 disabled:opacity-50"
          >
            Hapus
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={isBulkProcessing}
            className="ml-auto rounded-[var(--radius-md)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      )}

      {exams.length === 0 ? (
        <EmptyState
          title="Belum Ada Ujian"
          description="Mulai dengan membuat ujian pertama Anda."
          action={
            <Link href={createHref}>
              <Button size="sm">Buat Ujian Pertama</Button>
            </Link>
          }
        />
      ) : visibleExams.length === 0 ? (
        <div className="py-12 text-center text-[var(--color-text-muted)]">
          {needsGradingOnly
            ? !showArchived && gradingCounts.archived > 0
              ? "Ujian yang menunggu koreksi ada di Arsip. Klik tombol Arsip untuk melihatnya."
              : "Tidak ada ujian yang menunggu koreksi essay di tampilan ini."
            : showArchived
            ? "Belum ada ujian yang diarsipkan."
            : folderFilter !== "all"
              ? "Belum ada ujian di folder ini. Pilih folder saat membuat/mengedit ujian, atau centang ujian lalu pakai menu Folder."
              : "Tidak ada ujian yang cocok dengan filter atau pencarian saat ini."}
        </div>
      ) : (
        <>
          {/* ── Mobile: card list ── */}
          <div className="space-y-3 md:hidden">
            {visibleExams.map((exam) => (
              <div
                key={exam.id}
                className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-token-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selected.has(exam.id)}
                      onChange={() => toggleSelect(exam.id)}
                      aria-label={`Pilih ujian ${exam.mapel}`}
                      className={`mt-1 ${CHECKBOX_CLASS}`}
                    />
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <h3 className="truncate font-semibold">{exam.mapel}</h3>
                        <ActiveBadge aktif={!isDeactivated(exam)} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <ExamStatusBadge waktuMulai={exam.waktu_mulai} waktuSelesai={exam.waktu_selesai} durasiPerSiswa={exam.durasi_per_siswa} />
                        <Badge variant={exam.tipe_ujian === "internal" ? "info" : "purple"}>
                          {exam.tipe_ujian}
                        </Badge>
                        <CategoryBadge kategori={examCategory(exam)} />
                        {exam.folder_id && folderNames.has(exam.folder_id) && (
                          <FolderBadge nama={folderNames.get(exam.folder_id)!} />
                        )}
                        {exam.peserta_mode === "roster" && <RosterBadge />}
                        {isArchived(exam) && <ArchivedBadge />}
                        {pendingOf(exam) > 0 && (
                          <GradingBadge href={`${basePath}/${exam.id}/grade`} count={pendingOf(exam)} />
                        )}
                      </div>
                    </div>
                  </div>
                  <RowActions exam={exam} basePath={basePath} canShareExam={canShareExam} onRequestDelete={setPendingDelete} onToggleArchive={(e) => handleArchive([e.id], !isArchived(e))} onManageAccess={setAccessExam} onManageEditAccess={setEditAccessExam} onDuplicate={openDuplicate} onToggleActive={handleToggleActive} isDeleting={isDeleting === exam.id} isArchiving={isBulkProcessing} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ExamCode label="Masuk" value={exam.token} />
                  <ExamCode label="Pengawas" value={exam.proctor_pin || ""} tone="amber" />
                </div>
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  {formatDateTime(exam.waktu_mulai)} — {formatDateTime(exam.waktu_selesai)}
                  {exam.durasi_per_siswa ? ` · ${exam.durasi_per_siswa} menit/siswa` : ""}
                </p>
              </div>
            ))}
          </div>

          {/* ── Desktop: table ── */}
          <div className="hidden md:block">
            <Table>
              <TableHead>
                <TableCell header className="w-10">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua ujian"
                    className={CHECKBOX_CLASS}
                  />
                </TableCell>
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
                {visibleExams.map((exam) => (
                  <TableRow key={exam.id}>
                    <TableCell className="w-10">
                      <input
                        type="checkbox"
                        checked={selected.has(exam.id)}
                        onChange={() => toggleSelect(exam.id)}
                        aria-label={`Pilih ujian ${exam.mapel}`}
                        className={CHECKBOX_CLASS}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{exam.mapel}</span>
                        <ActiveBadge aktif={!isDeactivated(exam)} />
                        {pendingOf(exam) > 0 && (
                          <GradingBadge href={`${basePath}/${exam.id}/grade`} count={pendingOf(exam)} />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ExamStatusBadge waktuMulai={exam.waktu_mulai} waktuSelesai={exam.waktu_selesai} durasiPerSiswa={exam.durasi_per_siswa} />
                          <Badge variant={exam.tipe_ujian === "internal" ? "info" : "purple"}>
                            {exam.tipe_ujian}
                          </Badge>
                          <CategoryBadge kategori={examCategory(exam)} />
                          {exam.folder_id && folderNames.has(exam.folder_id) && (
                            <FolderBadge nama={folderNames.get(exam.folder_id)!} />
                          )}
                          {exam.peserta_mode === "roster" && <RosterBadge />}
                          {isArchived(exam) && <ArchivedBadge />}
                        </div>
                        <div className="flex gap-2">
                          <ExamCode label="Masuk" value={exam.token} />
                          <ExamCode label="Pengawas" value={exam.proctor_pin || ""} tone="amber" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[var(--color-text-muted)]">
                      <div>{formatDateTime(exam.waktu_mulai)}</div>
                      <div>s/d {formatDateTime(exam.waktu_selesai)}</div>
                      {exam.durasi_per_siswa ? (
                        <div className="text-xs">{exam.durasi_per_siswa} menit/siswa</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="sticky right-0 z-10 bg-[var(--color-surface-light)] text-right shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]">
                      <RowActions exam={exam} basePath={basePath} canShareExam={canShareExam} onRequestDelete={setPendingDelete} onToggleArchive={(e) => handleArchive([e.id], !isArchived(e))} onManageAccess={setAccessExam} onManageEditAccess={setEditAccessExam} onDuplicate={openDuplicate} onToggleActive={handleToggleActive} isDeleting={isDeleting === exam.id} isArchiving={isBulkProcessing} />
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

      <ConfirmDialog
        open={bulkDeleteOpen}
        title={`Hapus ${selected.size} ujian?`}
        description={`${selected.size} ujian terpilih beserta seluruh soal & sesi siswanya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`}
        confirmLabel="Ya, Hapus Semua"
        tone="danger"
        loading={isBulkProcessing}
        onConfirm={confirmBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />

      {canManageFolders && (
        <ExamFolderManager
          open={folderManagerOpen}
          onClose={() => setFolderManagerOpen(false)}
          folders={folders}
          counts={folderCountsAll}
        />
      )}

      <ExamAccessModal
        key={accessExam?.id ?? "none"}
        examId={accessExam?.id ?? ""}
        examMapel={accessExam?.mapel ?? ""}
        open={accessExam !== null}
        onClose={() => setAccessExam(null)}
      />

      <ExamAccessModal
        key={`edit-${editAccessExam?.id ?? "none"}`}
        variant="edit"
        examId={editAccessExam?.id ?? ""}
        examMapel={editAccessExam?.mapel ?? ""}
        open={editAccessExam !== null}
        onClose={() => setEditAccessExam(null)}
      />

      <BulkExamAccessModal
        key={bulkAccessOpen ? "bulk-open" : "bulk-closed"}
        examIds={[...selected]}
        open={bulkAccessOpen}
        onClose={() => setBulkAccessOpen(false)}
        onDone={clearSelection}
      />

      {/* Modal Duplikat Ujian — pilih kategori tujuan (UH/STS/SAS/Remedial) */}
      {dupExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-[var(--color-text)]">Duplikat Ujian</h2>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Menyalin <strong className="text-[var(--color-text)]">{dupExam.mapel}</strong> beserta seluruh soal & opsinya. Pilih kategori tujuan salinan:
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {EXAM_CATEGORIES.map((cat) => {
                const active = dupKategori === cat;
                const { short, full } = EXAM_CATEGORY_LABELS[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDupKategori(cat)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                        : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]/50"
                    }`}
                  >
                    <span className={`block text-sm font-bold ${active ? "text-[var(--color-primary-light)]" : "text-[var(--color-text)]"}`}>
                      {short}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{full}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[var(--color-text-muted)]">
              Salinan dibuat dengan token baru. Sesuaikan jadwal & token sebelum dipakai.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="secondary" size="sm" onClick={() => setDupExam(null)} disabled={isDuplicating}>
                Batal
              </Button>
              <Button size="sm" onClick={confirmDuplicate} loading={isDuplicating} disabled={isDuplicating}>
                {isDuplicating ? "Menduplikat..." : "Duplikat"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
