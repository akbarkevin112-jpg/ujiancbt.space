"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import type { Exam, ExamCategory, ExamFolder } from "@/types";
import { EXAM_CATEGORY_LABELS, EXAM_CATEGORIES } from "@/types";
import { deleteExam, bulkDeleteExams, bulkSetExamCategory, bulkSetExamArchived, bulkSetExamFolder, duplicateExam, setExamActive } from "@/app/actions/exam";
import { NO_FOLDER, countByFolder, matchesFolder } from "@/lib/exam-folders";
import { Fragment, useMemo, useState, useTransition } from "react";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form-field";
import { DropdownMenu, DropdownItem } from "@/components/ui/dropdown-menu";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import Icon from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import ExamAccessModal from "./ExamAccessModal";
import BulkExamAccessModal from "./BulkExamAccessModal";
import { getExamEffectiveEndMs } from "@/lib/exam-timing";
import ExamFolderManager from "./ExamFolderManager";
import type { PendingGradingCounts } from "@/lib/pending-grading";

interface ExamListProps {
  exams: Exam[];
  basePath: string;
  /** Gating paket: berbagi & akses edit ujian (Pro+). Default true. */
  canShareExam?: boolean;
  /** Folder ujian sekolah (mis. "ASAS 2026"); dibuat admin, terlihat semua guru. */
  folders?: ExamFolder[];
  /** Admin sekolah: tampilkan pilihan "Kelola folder". */
  canManageFolders?: boolean;
  /** id ujian → jumlah siswa yang menunggu koreksi essay. */
  pendingGrading?: PendingGradingCounts;
  /** Buka dengan saringan "Perlu koreksi" aktif (?koreksi=1 dari dashboard). */
  initialNeedsGrading?: boolean;
  /**
   * "exams" (bawaan): dikelompokkan menurut tahap ujian.
   * "bank": bank soal terpusat — satu daftar, tombol utamanya Kelola soal.
   */
  variant?: "exams" | "bank";
}

const NO_PENDING_GRADING: PendingGradingCounts = {};

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border-light)] accent-[var(--color-primary)]";

const SELECT_CLASS =
  "h-9 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-2.5 text-sm text-[var(--color-text)] outline-none transition-colors hover:border-[var(--color-text-muted)] focus:border-[var(--color-primary)]";

/* Tahap ujian. Urutan = urutan tampil: yang perlu ditindak sekarang di atas. */
type Stage = "berlangsung" | "koreksi" | "akan" | "selesai" | "nonaktif";

/** Warna baris judul tiap tahap: hijau berjalan, merah perlu dikoreksi, biru menunggu, abu sisanya. */
const STAGE_HEAD: Record<Stage, string> = {
  berlangsung: "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
  koreksi: "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  akan: "bg-[var(--color-info-bg)] text-[var(--color-info-fg)]",
  selesai: "bg-[var(--color-surface-light)] text-[var(--color-text)]",
  nonaktif: "bg-[var(--color-surface-light)] text-[var(--color-text-muted)]",
};

const STAGES: Array<{ key: Stage; title: string}> = [
  { key: "berlangsung", title: "Sedang berlangsung" },
  { key: "koreksi", title: "Perlu koreksi essay" },
  { key: "akan", title: "Akan datang" },
  { key: "selesai", title: "Selesai" },
  { key: "nonaktif", title: "Nonaktif" },
];

/** Ujian selesai biasanya menumpuk; tampilkan sebagian dulu. */
const FINISHED_PREVIEW = 5;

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

const MANAGE_FOLDERS = "__kelola__";

/* Saringan jadwal: tab di atas daftar. */
type TimeFilter = "all" | "active" | "upcoming" | "finished";

const TIME_FILTERS: Array<{ key: TimeFilter; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "active", label: "Berjalan" },
  { key: "upcoming", label: "Belum mulai" },
  { key: "finished", label: "Selesai" },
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

function getTimeStatus(exam: Pick<Exam, "waktu_mulai" | "waktu_selesai" | "durasi_per_siswa">): "upcoming" | "active" | "finished" {
  const now = Date.now();
  const start = new Date(exam.waktu_mulai).getTime();
  // Mode durasi per siswa: masih berjalan sampai waktu_selesai + durasi.
  const end = getExamEffectiveEndMs(exam);
  if (now < start) return "upcoming";
  if (now > end) return "finished";
  return "active";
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

/**
 * Tahap ujian. Essay yang belum dinilai lebih penting daripada status nonaktif:
 * ujian yang sudah selesai lalu dimatikan tetap muncul di "Perlu koreksi".
 */
function stageOf(exam: Exam, pending: number): Stage {
  const time = getTimeStatus(exam);
  if (time === "active" && !isDeactivated(exam)) return "berlangsung";
  if (pending > 0) return "koreksi";
  if (isDeactivated(exam)) return "nonaktif";
  if (time === "upcoming") return "akan";
  return "selesai";
}

/* ─── Jadwal ─────────────────────────────────────────────── */

const TZ = "Asia/Jakarta";
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dateFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

function Schedule({ exam }: { exam: Exam }) {
  const start = new Date(exam.waktu_mulai);
  const end = new Date(exam.waktu_selesai);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return <span className="text-[var(--color-text-muted)]">Belum dijadwalkan</span>;
  }
  const sameDay = dayKeyFmt.format(start) === dayKeyFmt.format(end);
  const isToday = dayKeyFmt.format(new Date()) === dayKeyFmt.format(start);
  const startDay = isToday ? "Hari ini" : dateFmt.format(start);
  return (
    <div className="tabular-nums">
      {sameDay ? (
        <>
          <div>{startDay}</div>
          <div className="text-[13px] text-[var(--color-text-muted)]">
            {timeFmt.format(start)}–{timeFmt.format(end)}
          </div>
        </>
      ) : (
        <>
          <div className="whitespace-nowrap">
            {startDay}, {timeFmt.format(start)}
          </div>
          <div className="whitespace-nowrap text-[13px] text-[var(--color-text-muted)]">
            s/d {dateFmt.format(end)}, {timeFmt.format(end)}
          </div>
        </>
      )}
      {exam.durasi_per_siswa ? (
        <div className="text-[13px] text-[var(--color-text-muted)]">{exam.durasi_per_siswa} menit/siswa</div>
      ) : null}
    </div>
  );
}

/* Kode yang dibacakan ke siswa/pengawas: teks mono yang bisa diklik untuk disalin. */
function CodeCopy({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard diblokir peramban: biarkan guru menyalin manual.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "Tersalin" : `Salin ${label}`}
      aria-label={copied ? `${label} tersalin` : `Salin ${label} ${value}`}
      className="focus-ring inline-flex items-center gap-1 rounded-[var(--radius-sm)] text-[13px] text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
    >
      {label}
      <span className="font-mono font-semibold text-[var(--color-text)]">{value}</span>
      <Icon name={copied ? "check" : "copy"} size={13} />
    </button>
  );
}

/* ─── Tombol utama & menu ⋯ per baris ───────────────────── */

type ActionKey = "monitor" | "grade" | "questions" | "edit" | "results" | "activate";

function primaryActionOf(exam: Exam, stage: Stage, archivedView: boolean, variant: "exams" | "bank"): ActionKey {
  const internal = exam.tipe_ujian === "internal";
  if (variant === "bank") return internal ? "questions" : "edit";
  if (archivedView) return "results";
  switch (stage) {
    case "berlangsung":
      return "monitor";
    case "koreksi":
      return "grade";
    case "akan":
      return internal ? "questions" : "edit";
    case "nonaktif":
      return "activate";
    case "selesai":
    default:
      return "results";
  }
}

const ACTION_LABELS: Record<ActionKey, string> = {
  monitor: "Pantau",
  grade: "Koreksi essay",
  questions: "Kelola soal",
  edit: "Pengaturan",
  results: "Hasil",
  activate: "Aktifkan",
};

function PrimaryAction({
  action,
  href,
  onActivate,
  busy,
}: {
  action: ActionKey;
  href: string;
  onActivate: () => void;
  busy: boolean;
}) {
  if (action === "activate") {
    return (
      <Button size="sm" variant="success" onClick={onActivate} disabled={busy}>
        Aktifkan
      </Button>
    );
  }
  const variant = action === "monitor" ? "primary" : action === "grade" ? "danger" : "soft";
  return (
    <Link href={href}>
      <Button size="sm" variant={variant} icon={action === "monitor" ? <Icon name="eye" size={15} /> : undefined} tabIndex={-1}>
        {ACTION_LABELS[action]}
      </Button>
    </Link>
  );
}

interface RowHandlers {
  basePath: string;
  canShareExam: boolean;
  busy: boolean;
  deletingId: string | null;
  onRequestDelete: (exam: Exam) => void;
  onToggleArchive: (exam: Exam) => void;
  onManageAccess: (exam: Exam) => void;
  onManageEditAccess: (exam: Exam) => void;
  onDuplicate: (exam: Exam) => void;
  onToggleActive: (exam: Exam) => void;
}

/* Semua aksi selain tombol utama. Yang jarang/berisiko di bawah; Hapus paling akhir. */
function RowMenu({
  exam,
  primary,
  pending,
  showMonitor,
  h,
}: {
  exam: Exam;
  primary: ActionKey;
  pending: number;
  /** Tampilkan Pantau di menu (bila tombolnya tidak ada di baris). */
  showMonitor: boolean;
  h: RowHandlers;
}) {
  const base = `${h.basePath}/${exam.id}`;
  const internal = exam.tipe_ujian === "internal";
  const archived = isArchived(exam);
  return (
    <DropdownMenu label={`Aksi lain untuk ${exam.mapel}`}>
      {showMonitor && <DropdownItem href={`${base}/monitor`}>Pantau (Live Monitor)</DropdownItem>}
      {internal && primary !== "questions" && <DropdownItem href={`${base}/questions`}>Kelola soal</DropdownItem>}
      {primary !== "results" && <DropdownItem href={`${base}/results`}>Hasil</DropdownItem>}
      {pending > 0 && primary !== "grade" && <DropdownItem href={`${base}/grade`}>Koreksi essay</DropdownItem>}
      {primary !== "edit" && <DropdownItem href={`${base}/edit`}>Pengaturan</DropdownItem>}
      <DropdownItem onClick={() => h.onDuplicate(exam)}>Duplikat</DropdownItem>
      {h.canShareExam && (
        <>
          <DropdownItem onClick={() => h.onManageAccess(exam)}>Atur akses rekap</DropdownItem>
          <DropdownItem onClick={() => h.onManageEditAccess(exam)}>Atur akses edit</DropdownItem>
        </>
      )}
      {primary !== "activate" && (
        <DropdownItem
          tone={isDeactivated(exam) ? "default" : "danger"}
          onClick={() => h.onToggleActive(exam)}
          disabled={h.busy}
        >
          {isDeactivated(exam) ? "Aktifkan" : "Nonaktifkan"}
        </DropdownItem>
      )}
      <DropdownItem onClick={() => h.onToggleArchive(exam)} disabled={h.busy}>
        {archived ? "Pulihkan dari arsip" : "Arsipkan"}
      </DropdownItem>
      <DropdownItem tone="danger" onClick={() => h.onRequestDelete(exam)} disabled={h.deletingId === exam.id}>
        Hapus
      </DropdownItem>
    </DropdownMenu>
  );
}

/* Keterangan baris: hal yang perlu ditindak dulu, lalu kode untuk siswa & pengawas. */
function RowNote({ exam, stage, pending }: { exam: Exam; stage: Stage; pending: number }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {pending > 0 && (
        <>
          <Badge variant="danger" className="whitespace-normal!">{pending} siswa belum dinilai</Badge>
          {stage === "koreksi" && (
            <span className="text-[13px] text-[var(--color-text-muted)]">nilai mereka masih sementara</span>
          )}
        </>
      )}
      {stage === "nonaktif" && <span className="text-[13px] text-[var(--color-text-muted)]">Siswa belum bisa masuk</span>}
      {stage !== "koreksi" && (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          <CodeCopy label="token" value={exam.token} />
          <CodeCopy label="pengawas" value={exam.proctor_pin || ""} />
        </div>
      )}
    </div>
  );
}

function examMeta(exam: Exam, folderNames: Map<string, string>): string {
  const parts: string[] = [EXAM_CATEGORY_LABELS[examCategory(exam)].full];
  if (exam.tipe_ujian !== "internal") parts.push("Link eksternal");
  if (exam.folder_id && folderNames.has(exam.folder_id)) parts.push(folderNames.get(exam.folder_id)!);
  if (exam.peserta_mode === "roster") parts.push("Roster");
  if (isArchived(exam)) parts.push("Diarsipkan");
  return parts.join(" · ");
}

export default function ExamList({
  exams,
  basePath,
  canShareExam = true,
  folders = [],
  canManageFolders = false,
  pendingGrading = NO_PENDING_GRADING,
  initialNeedsGrading = false,
  variant = "exams",
}: ExamListProps) {
  const toast = useToast();
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Exam | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  // Saringan "Perlu koreksi" (dari tautan dashboard ?koreksi=1).
  const [needsGradingOnly, setNeedsGradingOnly] = useState(initialNeedsGrading);
  // Kategori mengikuti URL (?kategori=) supaya sama dengan dropdown Ujian di menu samping.
  const kategoriParam = useSearchParams().get("kategori");
  const categoryFilter: ExamCategory | "all" =
    kategoriParam && (EXAM_CATEGORIES as string[]).includes(kategoriParam) ? (kategoriParam as ExamCategory) : "all";
  // Ganti URL tanpa memuat ulang data; semua ujian sudah ada di laman ini.
  const setCategoryFilter = (next: ExamCategory | "all") => {
    const params = new URLSearchParams(window.location.search);
    if (next === "all") params.delete("kategori");
    else params.set("kategori", next);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };
  // Filter folder: "all", NO_FOLDER, atau id folder. Folder yang baru dihapus → kembali ke "all".
  const [folderFilterRaw, setFolderFilter] = useState<string>("all");
  const folderFilter =
    folderFilterRaw === "all" || folderFilterRaw === NO_FOLDER || folders.some((f) => f.id === folderFilterRaw)
      ? folderFilterRaw
      : "all";
  const [folderManagerOpen, setFolderManagerOpen] = useState(false);
  const folderNames = useMemo(() => new Map(folders.map((f) => [f.id, f.nama])), [folders]);
  // Buat-baru membawa kategori & folder aktif → pra-pilih di form.
  const createParams = new URLSearchParams();
  if (categoryFilter !== "all") createParams.set("kategori", categoryFilter);
  if (folderNames.has(folderFilter)) createParams.set("folder", folderFilter);
  const createQuery = createParams.toString();
  const createHref = createQuery ? `${basePath}/create?${createQuery}` : `${basePath}/create`;
  const [sort, setSort] = useState<SortKey>("created_desc");
  // Tampilan arsip: false = daftar aktif (default), true = hanya ujian arsip.
  const [showArchived, setShowArchived] = useState(false);
  const [showAllFinished, setShowAllFinished] = useState(false);
  // Pilih banyak ujian -> aksi massal (hapus / pindah kategori / arsip).
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Pindah kategori → lepas centang, agar aksi massal tidak mengenai ujian yang tak terlihat.
  const [selectionCategory, setSelectionCategory] = useState(categoryFilter);
  if (selectionCategory !== categoryFilter) {
    setSelectionCategory(categoryFilter);
    setSelected(new Set());
  }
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
  const pendingOf = (exam: Exam) => (exam.tipe_ujian === "internal" ? pendingGrading[exam.id] ?? 0 : 0);

  // Ujian yang menunggu koreksi tapi tersimpan di arsip (untuk pesan "kosong").
  const archivedGradingCount = useMemo(
    () => exams.filter((e) => isArchived(e) && e.tipe_ujian === "internal" && (pendingGrading[e.id] ?? 0) > 0).length,
    [exams, pendingGrading]
  );

  // Angka pada tombol "Perlu koreksi": ujian di tampilan & kategori ini yang essay-nya belum dinilai.
  const gradingCount = useMemo(
    () =>
      exams.filter(
        (e) =>
          (showArchived ? isArchived(e) : !isArchived(e)) &&
          (categoryFilter === "all" || examCategory(e) === categoryFilter) &&
          e.tipe_ujian === "internal" &&
          (pendingGrading[e.id] ?? 0) > 0
      ).length,
    [exams, pendingGrading, categoryFilter, showArchived]
  );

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
      const matchesArchive = showArchived ? isArchived(exam) : !isArchived(exam);
      const matchesQuery =
        exam.mapel.toLowerCase().includes(q) ||
        exam.token.toLowerCase().includes(q) ||
        (exam.tipe_ujian && exam.tipe_ujian.toLowerCase().includes(q));
      const matchesCategory = categoryFilter === "all" || examCategory(exam) === categoryFilter;
      const matchesGrading =
        !needsGradingOnly || (exam.tipe_ujian === "internal" && (pendingGrading[exam.id] ?? 0) > 0);
      const matchesTime = timeFilter === "all" || getTimeStatus(exam) === timeFilter;
      return (
        matchesArchive && matchesQuery && matchesTime && matchesCategory && matchesGrading && matchesFolder(exam, folderFilter)
      );
    });
    return filtered.sort((a, b) => compareExams(a, b, sort));
  }, [exams, searchQuery, categoryFilter, sort, showArchived, folderFilter, needsGradingOnly, pendingGrading, timeFilter]);

  // Kelompok tampil. Arsip & bank soal: satu daftar tanpa pengelompokan tahap.
  const grouped = variant === "exams" && !showArchived;
  const groups = useMemo(() => {
    if (!grouped) return [{ key: null as Stage | null, title: "", items: visibleExams }];
    const buckets = new Map<Stage, Exam[]>();
    for (const exam of visibleExams) {
      const stage = stageOf(exam, exam.tipe_ujian === "internal" ? pendingGrading[exam.id] ?? 0 : 0);
      const list = buckets.get(stage) ?? [];
      list.push(exam);
      buckets.set(stage, list);
    }
    return STAGES.filter((s) => buckets.has(s.key)).map((s) => ({
      key: s.key as Stage | null,
      title: s.title,
      items: buckets.get(s.key)!,
    }));
  }, [grouped, visibleExams, pendingGrading]);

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

  // Nonaktifkan / aktifkan ujian (kill-switch akses siswa).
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

  const handlers: RowHandlers = {
    basePath,
    canShareExam,
    busy: isBulkProcessing,
    deletingId: isDeleting,
    onRequestDelete: setPendingDelete,
    onToggleArchive: (e) => handleArchive([e.id], !isArchived(e)),
    onManageAccess: setAccessExam,
    onManageEditAccess: setEditAccessExam,
    onDuplicate: openDuplicate,
    onToggleActive: handleToggleActive,
  };

  const switchArchiveView = (next: boolean) => {
    setShowArchived(next);
    clearSelection();
  };

  // Ujian selesai dipotong hanya bila tidak sedang mencari atau menyaring "Selesai".
  const canTruncateFinished = searchQuery.trim() === "" && timeFilter !== "finished";
  const truncateFinished = !showAllFinished && canTruncateFinished;

  function rowsOf(group: (typeof groups)[number]) {
    if (group.key === "selesai" && truncateFinished) return group.items.slice(0, FINISHED_PREVIEW);
    return group.items;
  }

  function renderRow(exam: Exam, stage: Stage | null) {
    const pending = pendingOf(exam);
    const effectiveStage = stage ?? stageOf(exam, pending);
    const primary = primaryActionOf(exam, effectiveStage, showArchived, variant);
    const base = `${basePath}/${exam.id}`;
    const primaryHref = `${base}/${primary === "activate" ? "edit" : primary}`;
    const titleHref = exam.tipe_ujian === "internal" ? `${base}/questions` : `${base}/edit`;
    const actions = (
      <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <PrimaryAction
          action={primary}
          href={primaryHref}
          onActivate={() => handleToggleActive(exam)}
          busy={isBulkProcessing}
        />
        {variant === "exams" && primary !== "monitor" && (
          <Link href={`${base}/monitor`}>
            <Button size="sm" variant="secondary" tabIndex={-1}>
              Pantau
            </Button>
          </Link>
        )}
        <RowMenu exam={exam} primary={primary} pending={pending} showMonitor={variant === "bank"} h={handlers} />
      </div>
    );
    const title = (
      <div className="flex min-w-0 items-start gap-3">
        <input
          type="checkbox"
          checked={selected.has(exam.id)}
          onChange={() => toggleSelect(exam.id)}
          aria-label={`Pilih ujian ${exam.mapel}`}
          className={clsx("mt-1", CHECKBOX_CLASS)}
        />
        <div className="min-w-0">
          <Link href={titleHref} className="font-semibold text-[var(--color-text)] hover:text-[var(--color-primary-light)] hover:underline">
            {exam.mapel}
          </Link>
          {variant === "exams" && (
            <span
              title={isDeactivated(exam) ? "Ujian dinonaktifkan: siswa tidak bisa masuk" : "Ujian aktif: siswa bisa masuk sesuai jadwal"}
              className={clsx(
                "ml-2 inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]",
                isDeactivated(exam) ? "text-[var(--color-danger-fg)]" : "text-[var(--color-success-fg)]"
              )}
            >
              <span
                aria-hidden="true"
                className={clsx("h-[7px] w-[7px] rounded-full", isDeactivated(exam) ? "bg-[var(--color-danger)]" : "bg-[var(--color-success)]")}
              />
              {isDeactivated(exam) ? "Nonaktif" : "Aktif"}
            </span>
          )}
          <p className="mt-0.5 text-[13px] text-[var(--color-text-muted)]">{examMeta(exam, folderNames)}</p>
        </div>
      </div>
    );

    return {
      desktop: (
        <tr key={exam.id}>
          <th scope="row" className="border-b border-[var(--color-border)] py-3 pl-5 pr-3.5 text-left align-middle font-normal">
            {title}
          </th>
          <td className="border-b border-[var(--color-border)] px-3.5 py-3 align-middle">
            <Schedule exam={exam} />
          </td>
          <td className="border-b border-[var(--color-border)] px-3.5 py-3 align-middle">
            <RowNote exam={exam} stage={effectiveStage} pending={pending} />
          </td>
          <td className="border-b border-[var(--color-border)] py-3 pl-3.5 pr-5 text-right align-middle">{actions}</td>
        </tr>
      ),
      mobile: (
        <li key={exam.id} className="space-y-3 border-b border-[var(--color-border)] px-4 py-4">
          {title}
          <div className="grid grid-cols-2 gap-3 pl-7 text-sm">
            <Schedule exam={exam} />
            <RowNote exam={exam} stage={effectiveStage} pending={pending} />
          </div>
          <div className="pl-7">{actions}</div>
        </li>
      ),
    };
  }

  const listCount = visibleExams.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        {variant === "exams" && (
          <div role="group" aria-label="Saring jadwal" className="flex rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-0.5">
            {TIME_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={timeFilter === item.key}
                onClick={() => {
                  setTimeFilter(item.key);
                  clearSelection();
                }}
                className={clsx(
                  "focus-ring whitespace-nowrap rounded-[var(--radius-sm)] px-2.5 py-1.5 text-sm transition-colors sm:px-3",
                  timeFilter === item.key
                    ? "bg-[var(--color-primary)] font-semibold text-white"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        {(gradingCount > 0 || needsGradingOnly) && (
          <button
            type="button"
            aria-pressed={needsGradingOnly}
            onClick={() => {
              setNeedsGradingOnly((v) => !v);
              clearSelection();
            }}
            className={clsx(
              "focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-sm font-medium text-[var(--color-danger-fg)]",
              needsGradingOnly
                ? "border-[var(--color-danger)] bg-[var(--color-danger-bg)]"
                : "border-[var(--color-danger)]/40 bg-[var(--color-surface)] hover:bg-[var(--color-danger-bg)]"
            )}
          >
            Perlu koreksi ({gradingCount})
            {needsGradingOnly && <Icon name="x" size={14} />}
          </button>
        )}
        <span className="flex flex-wrap gap-2.5 sm:ml-auto">
          {canManageFolders && (
            <Button size="sm" variant="secondary" onClick={() => setFolderManagerOpen(true)}>
              {folders.length > 0 ? "Kelola folder" : "Buat folder"}
            </Button>
          )}
          <Button size="sm" variant="secondary" aria-pressed={showArchived} onClick={() => switchArchiveView(!showArchived)}>
            {showArchived ? "Lihat ujian aktif" : `Arsip${archivedCount > 0 ? ` (${archivedCount})` : ""}`}
          </Button>
        </span>
      </div>

      {/* Saringan: satu baris, tanpa tombol "Buat ujian" kedua (sudah di menu samping). */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-token-sm">
        <div className="relative w-full sm:w-64">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[var(--color-text-muted)]">
            <Icon name="search" size={16} />
          </span>
          <Input
            type="text"
            className="!py-2 pl-9"
            placeholder="Cari mapel atau token"
            aria-label="Cari ujian"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as ExamCategory | "all");
          }}
          aria-label="Saring kategori"
          className={SELECT_CLASS}
        >
          <option value="all">Semua kategori</option>
          {EXAM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {EXAM_CATEGORY_LABELS[cat].full}
            </option>
          ))}
        </select>

        {folders.length > 0 && (
          <select
            value={folderFilter}
            onChange={(e) => {
              if (e.target.value === MANAGE_FOLDERS) {
                setFolderManagerOpen(true);
                return;
              }
              setFolderFilter(e.target.value);
              clearSelection();
            }}
            aria-label="Saring folder"
            className={clsx(SELECT_CLASS, "max-w-[14rem]")}
          >
            <option value="all">Semua folder ({folderCountTotal})</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.nama} ({folderCounts[folder.id] ?? 0})
              </option>
            ))}
            <option value={NO_FOLDER}>Tanpa folder ({folderCounts[NO_FOLDER] ?? 0})</option>
            {canManageFolders && <option value={MANAGE_FOLDERS}>Kelola folder…</option>}
          </select>
        )}

        <label className="ml-auto flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
          Urutkan
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={SELECT_CLASS}>
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {exams.length === 0 ? (
        <EmptyState
          title="Belum ada ujian"
          description="Mulai dengan membuat ujian pertama Anda."
          action={
            <Link href={createHref}>
              <Button size="sm">Buat ujian pertama</Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          {showArchived && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-5 py-3">
              <h2 className="text-base font-semibold">Arsip ujian</h2>
              <button
                type="button"
                onClick={() => switchArchiveView(false)}
                className="text-sm font-medium text-[var(--color-primary-light)] hover:underline"
              >
                Kembali ke daftar ujian
              </button>
            </div>
          )}

          {listCount === 0 ? (
            <p className="px-5 py-12 text-center text-[var(--color-text-muted)]">
              {needsGradingOnly
                ? !showArchived && archivedGradingCount > 0
                  ? "Ujian yang menunggu koreksi ada di arsip. Klik tombol Arsip untuk melihatnya."
                  : "Tidak ada ujian yang menunggu koreksi essay di tampilan ini."
                : showArchived
                  ? "Belum ada ujian yang diarsipkan."
                  : folderFilter !== "all"
                    ? "Belum ada ujian di folder ini. Pilih folder saat membuat/mengedit ujian, atau centang ujian lalu pakai menu Folder."
                    : "Tidak ada ujian yang cocok dengan saringan atau pencarian."}
            </p>
          ) : (
            <>
              {/* Desktop: tabel dengan baris judul per tahap */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[860px] text-left text-[15px]">
                  <thead>
                    <tr className="text-[13px] text-[var(--color-text-muted)]">
                      <th scope="col" className="w-[40%] border-b border-[var(--color-border-light)] py-2.5 pl-5 pr-3.5 font-semibold">
                        <span className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={toggleSelectAll}
                            aria-label="Pilih semua ujian yang tampil"
                            className={CHECKBOX_CLASS}
                          />
                          Ujian
                        </span>
                      </th>
                      <th scope="col" className="w-[18%] border-b border-[var(--color-border-light)] px-3.5 py-2.5 font-semibold">Jadwal</th>
                      <th scope="col" className="w-[24%] border-b border-[var(--color-border-light)] px-3.5 py-2.5 font-semibold">Keterangan</th>
                      <th scope="col" className="border-b border-[var(--color-border-light)] py-2.5 pl-3.5 pr-5 text-right font-semibold">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => (
                      <Fragment key={group.key ?? "semua"}>
                        {group.key && (
                          <tr>
                            <th
                              colSpan={4}
                              scope="colgroup"
                              className={clsx(
                                "border-b border-[var(--color-border)] px-5 py-2 text-left text-[15px] font-bold",
                                STAGE_HEAD[group.key]
                              )}
                            >
                              {group.title}{" "}
                              <span className="font-medium opacity-80">({group.items.length})</span>
                              {group.key === "selesai" && group.items.length > FINISHED_PREVIEW && canTruncateFinished && (
                                <button
                                  type="button"
                                  onClick={() => setShowAllFinished((v) => !v)}
                                  className="float-right text-sm font-normal text-[var(--color-primary-light)] hover:underline"
                                >
                                  {showAllFinished ? "Tampilkan lebih sedikit" : `Lihat ${group.items.length - FINISHED_PREVIEW} lainnya`}
                                </button>
                              )}
                            </th>
                          </tr>
                        )}
                        {rowsOf(group).map((exam) => renderRow(exam, group.key).desktop)}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile: kartu bertumpuk, kelompok yang sama */}
              <div className="md:hidden">
                {groups.map((group) => (
                  <section key={group.key ?? "semua"} aria-label={group.title || "Daftar ujian"}>
                    {group.key && (
                      <h3
                        className={clsx(
                          "flex items-baseline justify-between gap-2 border-b border-[var(--color-border)] px-4 py-2 text-[15px] font-bold",
                          STAGE_HEAD[group.key]
                        )}
                      >
                        <span>
                          {group.title} <span className="font-medium opacity-80">({group.items.length})</span>
                        </span>
                        {group.key === "selesai" && group.items.length > FINISHED_PREVIEW && canTruncateFinished && (
                          <button
                            type="button"
                            onClick={() => setShowAllFinished((v) => !v)}
                            className="text-sm font-normal text-[var(--color-primary-light)]"
                          >
                            {showAllFinished ? "Lebih sedikit" : `Lihat ${group.items.length - FINISHED_PREVIEW} lainnya`}
                          </button>
                        )}
                      </h3>
                    )}
                    <ul>{rowsOf(group).map((exam) => renderRow(exam, group.key).mobile)}</ul>
                  </section>
                ))}
              </div>
            </>
          )}

          <p className="px-5 py-3 text-sm text-[var(--color-text-muted)]">
            {listCount} ujian
            {!showArchived && archivedCount > 0 && (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={() => switchArchiveView(true)}
                  className="font-medium text-[var(--color-primary-light)] hover:underline"
                >
                  {archivedCount} di arsip
                </button>
              </>
            )}
          </p>
        </div>
      )}

      {/* Aksi massal: muncul hanya saat ada yang dicentang, menempel di bawah layar. */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Aksi untuk ujian yang dipilih"
          className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-[var(--radius-xl)] bg-[var(--color-nav)] px-4 py-2.5 text-white shadow-token-lg"
        >
          <strong className="mr-1 font-semibold">{selected.size} dipilih</strong>
          {!showArchived && (
            <select
              value=""
              onChange={(e) => e.target.value && handleBulkCategory(e.target.value as ExamCategory)}
              disabled={isBulkProcessing}
              aria-label="Pindahkan ujian terpilih ke kategori"
              className="h-8 rounded-[var(--radius-md)] border border-white/25 bg-[var(--color-nav)] px-2 text-sm text-white disabled:opacity-50"
            >
              <option value="">Pindah kategori…</option>
              {EXAM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EXAM_CATEGORY_LABELS[cat].full}
                </option>
              ))}
            </select>
          )}
          {!showArchived && folders.length > 0 && (
            <select
              value=""
              onChange={(e) => handleBulkFolder(e.target.value)}
              disabled={isBulkProcessing}
              aria-label="Pindahkan ujian terpilih ke folder"
              className="h-8 max-w-[12rem] rounded-[var(--radius-md)] border border-white/25 bg-[var(--color-nav)] px-2 text-sm text-white disabled:opacity-50"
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
          <button
            type="button"
            onClick={() => handleArchive([...selected], !showArchived)}
            disabled={isBulkProcessing}
            className="h-8 rounded-[var(--radius-md)] border border-white/25 px-3 text-sm font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
          >
            {showArchived ? "Pulihkan" : "Arsipkan"}
          </button>
          {canShareExam && (
            <button
              type="button"
              onClick={() => setBulkAccessOpen(true)}
              disabled={isBulkProcessing}
              className="h-8 rounded-[var(--radius-md)] border border-white/25 px-3 text-sm font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
            >
              Atur akses rekap
            </button>
          )}
          <button
            type="button"
            onClick={() => setBulkDeleteOpen(true)}
            disabled={isBulkProcessing}
            className="h-8 rounded-[var(--radius-md)] bg-[var(--color-danger)] px-3 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            Hapus
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={isBulkProcessing}
            className="ml-auto px-2 py-1 text-sm text-[var(--color-nav-text)] hover:text-white disabled:opacity-50"
          >
            Batal pilih
          </button>
        </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dup-title"
            className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-token-lg"
          >
            <h2 id="dup-title" className="text-lg font-semibold text-[var(--color-text)]">Duplikat ujian</h2>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Menyalin <strong className="font-semibold text-[var(--color-text)]">{dupExam.mapel}</strong> beserta seluruh soal & opsinya. Pilih kategori tujuan salinan:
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
                    aria-pressed={active}
                    className={clsx(
                      "rounded-[var(--radius-md)] border p-3 text-left transition-colors",
                      active
                        ? "border-[var(--color-primary)] bg-[var(--color-info-bg)]"
                        : "border-[var(--color-border-light)] bg-[var(--color-surface)] hover:border-[var(--color-text-muted)]"
                    )}
                  >
                    <span className={clsx("block text-sm font-semibold", active ? "text-[var(--color-primary-light)]" : "text-[var(--color-text)]")}>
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
