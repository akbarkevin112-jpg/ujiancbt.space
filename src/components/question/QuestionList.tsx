"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { autoDistributeScores, bulkDeleteQuestions, deleteQuestion, duplicateQuestion, updateQuestionBobot, updateQuestionTerikat, bulkSetGabungHalaman, bulkSetBobotManual, bulkSetKunciNomor } from "@/app/actions/question";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import Modal from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import MathText from "@/components/ui/MathText";
import { formatPoin } from "@/lib/utils";
import { planScoreDistribution, type DistributionMode } from "@/lib/bobot-distribution";
import type { Exam, FullExamQuestion, QuestionType } from "@/types";

interface QuestionListProps {
  questions: FullExamQuestion[];
  exam: Exam;
  basePath: string;
}

type QuestionFilter = QuestionType | "all";

const questionTypeMeta: Record<QuestionType, { label: string; short: string; tone: "info" | "success" | "warning" | "purple" | "neutral" }> = {
  pilihan_ganda: { label: "Pilihan Ganda", short: "PG", tone: "info" },
  ganda_kompleks: { label: "Ganda Kompleks", short: "GK", tone: "purple" },
  essay: { label: "Essay", short: "ESS", tone: "warning" },
  benar_salah: { label: "Benar / Salah", short: "B/S", tone: "neutral" },
  isian_singkat: { label: "Isian Singkat", short: "IS", tone: "success" },
  menjodohkan: { label: "Menjodohkan", short: "MJD", tone: "purple" },
  matriks: { label: "Matriks Benar/Salah", short: "MTX", tone: "info" },
};

const filterOptions: Array<{ value: QuestionFilter; label: string }> = [
  { value: "all", label: "Semua Jenis" },
  { value: "pilihan_ganda", label: "Pilihan Ganda" },
  { value: "ganda_kompleks", label: "Ganda Kompleks" },
  { value: "essay", label: "Essay" },
  { value: "benar_salah", label: "Benar / Salah" },
  { value: "isian_singkat", label: "Isian Singkat" },
  { value: "menjodohkan", label: "Menjodohkan" },
  { value: "matriks", label: "Matriks Benar/Salah" },
];

function stripText(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const TONE_SUCCESS = "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]";
const TONE_WARNING = "border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]";
const TONE_DANGER = "border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]";

function getScoreTone(totalBobot: number) {
  const rounded = Math.round(totalBobot * 100) / 100;
  if (Math.abs(rounded - 100) < 0.01) return TONE_SUCCESS;
  if (rounded < 100) return TONE_WARNING;
  return TONE_DANGER;
}

/** Editor bobot inline di kartu soal — ubah cepat tanpa buka form Edit. */
function BobotEditor({
  questionId,
  examId,
  initial,
  manual,
}: {
  questionId: string;
  examId: string;
  initial: number;
  manual: boolean;
}) {
  const toast = useToast();
  const [value, setValue] = useState(formatPoin(initial));
  const [pending, startTransition] = useTransition();
  const [ok, setOk] = useState(false);
  // Catatan: komponen di-remount lewat `key` (mengandung bobot) saat data server
  // berubah, jadi nilai awal selalu segar tanpa perlu useEffect.

  const commit = () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0 || n > 100) {
      toast.error("Bobot harus antara 0 dan 100.");
      setValue(formatPoin(initial));
      return;
    }
    const rounded = Math.round(n * 100) / 100;
    if (rounded === initial) {
      setValue(formatPoin(initial));
      return;
    }
    startTransition(async () => {
      const res = await updateQuestionBobot(questionId, rounded, examId);
      if (res?.error) {
        toast.error(res.error);
        setValue(formatPoin(initial));
        return;
      }
      setOk(true);
      setTimeout(() => setOk(false), 1200);
    });
  };

  const unpin = () => {
    startTransition(async () => {
      const res = await bulkSetBobotManual(examId, [questionId], false);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Bobot soal ini kembali otomatis. Tekan Set Total 100 untuk membagi ulang.");
    });
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border py-1 pl-1.5 pr-2.5 text-xs font-semibold text-[var(--color-text-muted)] ${
        manual
          ? "border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)]"
          : "border-[var(--color-border)] bg-[var(--color-surface)]"
      }`}
      title={
        manual
          ? "Bobot manual: tidak diubah oleh Set Total 100."
          : "Ubah bobot soal langsung di sini. Bobot yang Anda ubah tidak diubah oleh Set Total 100."
      }
    >
      <input
        type="number"
        min="0.1"
        step="0.1"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onWheel={(e) => e.currentTarget.blur()}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        disabled={pending}
        aria-label="Bobot soal"
        className="w-12 rounded bg-transparent text-center text-sm font-bold text-[var(--color-text)] outline-none focus:bg-[var(--color-surface-light)] disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      poin
      {ok && <span className="text-[var(--color-success-fg)]">✓</span>}
      {manual && (
        <button
          type="button"
          onClick={unpin}
          disabled={pending}
          title="Bobot manual (tidak diubah Set Total 100). Klik untuk menjadikan otomatis lagi."
          className="ml-1 rounded-full bg-[var(--color-warning)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--color-warning-fg)] hover:bg-[var(--color-warning)]/25 disabled:opacity-50"
        >
          📌 Manual
        </button>
      )}
    </span>
  );
}

/** Toggle "kunci nomor": soal tetap di nomor aslinya saat soal diacak. */
function KunciNomorToggle({
  questionId,
  examId,
  initial,
  nomor,
}: {
  questionId: string;
  examId: string;
  initial: boolean;
  nomor: number;
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !initial;
    startTransition(async () => {
      const res = await bulkSetKunciNomor(examId, [questionId], next);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(next ? `Soal ${nomor} tetap di nomor ${nomor} saat soal diacak.` : "Kunci nomor dilepas.");
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      title="Kunci nomor: soal ini tetap di nomor aslinya untuk semua siswa walau Acak Soal aktif. Soal lain diacak di sekitarnya."
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
        initial
          ? "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
          : "border-dashed border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-success)]/40 hover:text-[var(--color-success-fg)]"
      }`}
    >
      {initial ? `🔒 Tetap no. ${nomor}` : "+ Kunci nomor"}
    </button>
  );
}

/** Toggle "terikat dengan soal sebelumnya" inline di kartu (tanpa buka form Edit). */
function TerikatToggle({
  questionId,
  examId,
  initial,
}: {
  questionId: string;
  examId: string;
  initial: boolean;
}) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !initial;
    startTransition(async () => {
      const res = await updateQuestionTerikat(questionId, next, examId);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        next ? "Soal ditandai terikat dengan soal sebelumnya." : "Tanda terikat dilepas."
      );
    });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      title="Ikat ke soal sebelumnya agar tetap satu rangkaian saat soal diacak (stimulus berseri)."
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
        initial
          ? "border-[var(--color-info)]/30 bg-[var(--color-info-bg)] text-[var(--color-info-fg)]"
          : "border-dashed border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-info)]/40 hover:text-[var(--color-info-fg)]"
      }`}
    >
      {initial ? "🔗 Terikat" : "+ Terikat"}
    </button>
  );
}

/** Badge read-only: soal ini bagian dari halaman gabungan (rentang nomor tampil). Bukan interaktif — atur lewat centang + tombol "Gabungkan"/"Pisahkan" di atas daftar. */
function GabungHalamanBadge({ start, end }: { start: number; end: number }) {
  return (
    <span
      title="Soal ini tergabung dalam satu halaman ujian bersama soal lain (tata letak saja, tanpa banner 'saling berkaitan')."
      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-accent)]/30 bg-[var(--color-accent-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-accent-fg)]"
    >
      📄 Halaman {start}–{end}
    </span>
  );
}

function getKeyStatus(question: FullExamQuestion) {
  if (question.jenis_soal === "essay") {
    return { label: "Manual", tone: TONE_WARNING };
  }

  const correctCount = question.options?.filter((option) => option.is_correct).length ?? 0;
  if (correctCount > 0) {
    return { label: `${correctCount} kunci`, tone: TONE_SUCCESS };
  }

  return { label: "Belum ada kunci", tone: TONE_DANGER };
}

/** Ringkasan kunci jawaban untuk ditampilkan langsung di kartu soal. */
function getAnswerKeyDisplay(question: FullExamQuestion): { label: string; value: string; muted?: boolean } {
  const opts = question.options ?? [];

  if (question.jenis_soal === "essay") {
    return { label: "Kunci", value: "Dinilai manual", muted: true };
  }

  if (question.jenis_soal === "isian_singkat") {
    const answers = opts.map((o) => o.teks_pilihan?.trim()).filter(Boolean) as string[];
    return answers.length
      ? { label: "Jawaban", value: answers.join("  /  ") }
      : { label: "Kunci", value: "Belum ada", muted: true };
  }

  if (question.jenis_soal === "menjodohkan") {
    const pairs = opts
      .map((o) => {
        const [l, r] = (o.teks_pilihan ?? "").split("|||");
        return l && r ? `${l.trim()} → ${r.trim()}` : null;
      })
      .filter(Boolean) as string[];
    return pairs.length
      ? { label: "Pasangan", value: pairs.join("   •   ") }
      : { label: "Kunci", value: "Belum ada", muted: true };
  }

  // pilihan_ganda / ganda_kompleks / benar_salah
  const correct = opts
    .map((o, i) => ({ ...o, letter: String.fromCharCode(65 + i) }))
    .filter((o) => o.is_correct);
  if (correct.length === 0) return { label: "Kunci", value: "Belum ada", muted: true };
  return {
    label: "Kunci",
    value: correct.map((o) => `${o.letter}. ${o.teks_pilihan?.trim() || "(gambar)"}`).join("    "),
  };
}

function countByType(questions: FullExamQuestion[], type: QuestionType) {
  return questions.filter((question) => question.jenis_soal === type).length;
}

export default function QuestionList({ questions, exam, basePath }: QuestionListProps) {
  const toast = useToast();
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState<QuestionFilter>("all");
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [confirmAutoDist, setConfirmAutoDist] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const totalBobot = questions.reduce((sum, question) => sum + question.bobot, 0);
  const lockedCount = questions.filter((question) => question.kunci_nomor).length;
  const distribution = useMemo(
    () =>
      planScoreDistribution(
        questions.map((q) => ({ id: q.id, bobot: q.bobot, bobot_manual: q.bobot_manual })),
        "keep_manual"
      ),
    [questions]
  );
  const manualCount = countByType(questions, "essay");
  const keyedCount = questions.filter((question) =>
    question.jenis_soal === "essay" || question.options?.some((option) => option.is_correct)
  ).length;

  const filteredQuestions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return questions.filter((question) => {
      const matchesType = activeType === "all" || question.jenis_soal === activeType;
      if (!matchesType) return false;
      if (!normalizedQuery) return true;

      const text = stripText(question.teks_soal).toLowerCase();
      const options = (question.options || [])
        .map((option) => option.teks_pilihan)
        .join(" ")
        .toLowerCase();

      return text.includes(normalizedQuery) || options.includes(normalizedQuery);
    });
  }, [activeType, query, questions]);

  // Kelompok "Gabung Halaman" (untuk badge read-only di tiap kartu): rentang
  // nomor tampil (1-based) per soal yang tergabung. Grup = 2+ soal berurutan
  // dengan gabung_halaman_sebelumnya berantai.
  const gabungGroups = useMemo(() => {
    const map = new Map<string, { start: number; end: number }>();
    let i = 0;
    while (i < questions.length) {
      let j = i + 1;
      while (j < questions.length && questions[j].gabung_halaman_sebelumnya) j++;
      if (j - i >= 2) {
        for (let k = i; k < j; k++) map.set(questions[k].id, { start: i + 1, end: j });
      }
      i = j;
    }
    return map;
  }, [questions]);

  async function confirmDeleteQuestion() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setIsProcessing(`del-${id}`);
    try {
      await deleteQuestion(id, exam.id);
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast.success("Soal berhasil dihapus.");
    } catch {
      toast.error("Gagal menghapus soal.");
    } finally {
      setIsProcessing(null);
      setPendingDeleteId(null);
    }
  }

  async function handleDuplicate(id: string) {
    setIsProcessing(`dup-${id}`);
    try {
      const result = await duplicateQuestion(id, exam.id);
      if (result?.error) {
        toast.error(result.error);
      } else {
        toast.success("Soal berhasil diduplikat dan ditambahkan di bagian bawah.");
      }
    } catch {
      toast.error("Gagal menduplikat soal.");
    } finally {
      setIsProcessing(null);
    }
  }

  async function runAutoDistribute(mode: DistributionMode) {
    setIsProcessing(mode === "all" ? "auto-dist-all" : "auto-dist");
    const result = await autoDistributeScores(exam.id, mode);
    if (result?.error) {
      toast.error(result.error);
    } else {
      toast.success(
        mode === "all"
          ? "Semua bobot diratakan menjadi total 100."
          : "Total bobot menjadi 100. Bobot manual tidak diubah."
      );
      setConfirmAutoDist(false);
    }
    setIsProcessing(null);
  }

  async function handleBulkFlag(kind: "kunci-on" | "kunci-off" | "bobot-auto") {
    const ids = [...selected];
    if (ids.length === 0) return;
    setIsProcessing(kind);
    try {
      const res =
        kind === "bobot-auto"
          ? await bulkSetBobotManual(exam.id, ids, false)
          : await bulkSetKunciNomor(exam.id, ids, kind === "kunci-on");
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        kind === "kunci-on"
          ? `${ids.length} soal dikunci di nomor aslinya.`
          : kind === "kunci-off"
            ? `Kunci nomor dilepas dari ${ids.length} soal.`
            : `${ids.length} soal kembali berbobot otomatis. Tekan Set Total 100 untuk membagi ulang.`
      );
      clearSelection();
    } catch {
      toast.error("Gagal memperbarui soal terpilih.");
    } finally {
      setIsProcessing(null);
    }
  }

  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const clearSelection = () => setSelected(new Set());

  const allFilteredSelected =
    filteredQuestions.length > 0 && filteredQuestions.every((q) => selected.has(q.id));

  const toggleSelectAllFiltered = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filteredQuestions.forEach((q) => next.delete(q.id));
      else filteredQuestions.forEach((q) => next.add(q.id));
      return next;
    });

  async function confirmBulkDeleteQuestions() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setIsProcessing("bulk-del");
    try {
      const res = await bulkDeleteQuestions(ids, exam.id);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`${res.deleted ?? ids.length} soal berhasil dihapus.`);
      clearSelection();
    } catch {
      toast.error("Gagal menghapus soal terpilih.");
    } finally {
      setIsProcessing(null);
      setConfirmBulkDelete(false);
    }
  }

  // Soal terpilih HARUS berurutan (tanpa ada nomor yang terlewat) untuk bisa
  // digabungkan jadi satu halaman — kembalikan indeks di `questions` (urut
  // tampil) bila valid, null bila tidak (terpilih < 2 atau ada yang bolong).
  const selectedContiguousIndices = useMemo(() => {
    if (selected.size < 2) return null;
    const indices = [...selected]
      .map((id) => questions.findIndex((q) => q.id === id))
      .filter((idx) => idx !== -1)
      .sort((a, b) => a - b);
    if (indices.length !== selected.size) return null;
    const isContiguous = indices.every((idx, i) => i === 0 || idx === indices[i - 1] + 1);
    return isContiguous ? indices : null;
  }, [selected, questions]);

  async function handleGabungkan() {
    if (!selectedContiguousIndices) return;
    const orderedIds = selectedContiguousIndices.map((idx) => questions[idx].id);
    const updates: { id: string; value: boolean }[] = orderedIds.map((id, i) => ({ id, value: i > 0 }));
    // Lepaskan soal SETELAH rentang ini dari kelompok lama, biar batas grup
    // baru bersih (tidak diam-diam ikut menyambung ke soal sesudahnya).
    const afterIdx = selectedContiguousIndices[selectedContiguousIndices.length - 1] + 1;
    if (afterIdx < questions.length && questions[afterIdx].gabung_halaman_sebelumnya) {
      updates.push({ id: questions[afterIdx].id, value: false });
    }
    setIsProcessing("gabung");
    try {
      const res = await bulkSetGabungHalaman(exam.id, updates);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`${orderedIds.length} soal digabung jadi satu halaman.`);
      clearSelection();
    } catch {
      toast.error("Gagal menggabungkan soal.");
    } finally {
      setIsProcessing(null);
    }
  }

  async function handlePisahkan() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setIsProcessing("pisah");
    try {
      const res = await bulkSetGabungHalaman(exam.id, ids.map((id) => ({ id, value: false })));
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`${ids.length} soal dipisahkan dari halaman gabungan.`);
      clearSelection();
    } catch {
      toast.error("Gagal memisahkan soal.");
    } finally {
      setIsProcessing(null);
    }
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Soal" value={questions.length} />
        <MetricCard label="Total Bobot" value={formatPoin(totalBobot)} tone={getScoreTone(totalBobot)} />
        <MetricCard label="Kunci Siap" value={`${keyedCount}/${questions.length}`} />
        <MetricCard label="Perlu Manual" value={manualCount} />
      </section>

      <section className="z-20 rounded-lg xl:sticky xl:top-20 border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-lg shadow-black/5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px] xl:w-[560px]">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari teks soal atau opsi..."
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)]/60 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <select
              value={activeType}
              onChange={(event) => setActiveType(event.target.value as QuestionFilter)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm font-semibold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            >
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmAutoDist(true)}
              disabled={isProcessing?.startsWith("auto-dist") || questions.length === 0}
              loading={isProcessing?.startsWith("auto-dist") ?? false}
            >
              Set Total 100
            </Button>
            <Link href={`${basePath}/questions/import`} className="inline-flex">
              <Button type="button" variant="secondary" className="w-full">
                Import Soal
              </Button>
            </Link>
            <Link href={`${basePath}/questions/create`} className="inline-flex">
              <Button type="button" className="w-full">
                Buat Soal
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span>Menampilkan {filteredQuestions.length} dari {questions.length} soal</span>
          <span className="text-[var(--color-border)]">/</span>
          <span>PG {countByType(questions, "pilihan_ganda")}</span>
          <span>GK {countByType(questions, "ganda_kompleks")}</span>
          <span>Essay {manualCount}</span>
          {lockedCount > 0 && (
            <span
              className="text-[var(--color-success-fg)]"
              title={exam.acak_soal ? "Soal ini tetap di nomor aslinya saat diacak." : "Berlaku bila Acak Soal diaktifkan di pengaturan ujian."}
            >
              🔒 {lockedCount} nomor terkunci{exam.acak_soal ? "" : " (Acak Soal belum aktif)"}
            </span>
          )}
          <span className="ml-auto"><TutorialLink id="B3" label="Panduan jenis soal" /></span>
        </div>
      </section>

      {selected.size > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="font-semibold text-[var(--color-danger-fg)]">{selected.size} soal dipilih</span>
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className="font-semibold text-[var(--color-text-muted)] underline-offset-2 hover:text-[var(--color-text)] hover:underline"
            >
              {allFilteredSelected ? "Batalkan pilihan tampilan" : `Pilih semua (${filteredQuestions.length})`}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="font-semibold text-[var(--color-text-muted)] underline-offset-2 hover:text-[var(--color-text)] hover:underline"
            >
              Bersihkan
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleGabungkan}
              disabled={!selectedContiguousIndices || isProcessing === "gabung"}
              loading={isProcessing === "gabung"}
              title={
                selectedContiguousIndices
                  ? "Gabungkan soal terpilih jadi satu halaman saat ujian"
                  : "Pilih minimal 2 soal yang berurutan (tanpa nomor terlewat) untuk digabungkan"
              }
            >
              📄 Gabungkan
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handlePisahkan}
              disabled={isProcessing === "pisah"}
              loading={isProcessing === "pisah"}
              title="Lepaskan soal terpilih dari halaman gabungan (kembali satu soal per halaman)"
            >
              Pisahkan
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleBulkFlag("kunci-on")}
              disabled={isProcessing === "kunci-on"}
              loading={isProcessing === "kunci-on"}
              title="Soal terpilih tetap di nomor aslinya saat soal diacak"
            >
              🔒 Kunci nomor
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleBulkFlag("kunci-off")}
              disabled={isProcessing === "kunci-off"}
              loading={isProcessing === "kunci-off"}
              title="Lepas kunci nomor dari soal terpilih"
            >
              Lepas kunci
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleBulkFlag("bobot-auto")}
              disabled={isProcessing === "bobot-auto"}
              loading={isProcessing === "bobot-auto"}
              title="Lepas tanda bobot manual: bobot soal terpilih ikut dibagi saat Set Total 100"
            >
              Bobot otomatis
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => setConfirmBulkDelete(true)}
              loading={isProcessing === "bulk-del"}
            >
              Hapus terpilih ({selected.size})
            </Button>
          </div>
        </section>
      )}

      {questions.length === 0 ? (
        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
          <EmptyState
            title="Belum ada soal"
            description="Mulai dari buat soal manual atau import bank soal dari dokumen."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href={`${basePath}/questions/create`}>
                  <Button type="button">Buat Soal</Button>
                </Link>
                <Link href={`${basePath}/questions/import`}>
                  <Button type="button" variant="secondary">Import Soal</Button>
                </Link>
              </div>
            }
          />
        </section>
      ) : filteredQuestions.length === 0 ? (
        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
          <EmptyState
            title="Tidak ada soal yang cocok"
            description="Ubah kata kunci pencarian atau filter jenis soal."
          />
        </section>
      ) : (
        <section className="space-y-3">
          {filteredQuestions.map((question) => {
            const originalIndex = questions.findIndex((item) => item.id === question.id);
            const meta = questionTypeMeta[question.jenis_soal] ?? questionTypeMeta.pilihan_ganda;
            const keyStatus = getKeyStatus(question);
            const answerKey = getAnswerKeyDisplay(question);
            const isExpanded = expandedQuestionId === question.id;
            const plainText = stripText(question.teks_soal);

            return (
              <article
                key={question.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 transition-colors hover:border-[var(--color-primary-light)]/60"
              >
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selected.has(question.id)}
                        onChange={() => toggleSelect(question.id)}
                        aria-label={`Pilih soal ${originalIndex + 1}`}
                        title="Pilih untuk aksi massal"
                        className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                      />
                      <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[var(--color-surface)] px-2 text-xs font-bold text-[var(--color-text)]">
                        {originalIndex + 1}
                      </span>
                      <Badge variant={meta.tone}>{meta.short}</Badge>
                      <BobotEditor
                        key={`bobot-${question.id}-${question.bobot}-${question.bobot_manual ? 1 : 0}`}
                        questionId={question.id}
                        examId={exam.id}
                        initial={question.bobot}
                        manual={Boolean(question.bobot_manual)}
                      />
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${keyStatus.tone}`}>
                        {keyStatus.label}
                      </span>
                      {originalIndex > 0 && (
                        <TerikatToggle
                          key={`terikat-${question.id}-${question.terikat_sebelumnya ? 1 : 0}`}
                          questionId={question.id}
                          examId={exam.id}
                          initial={Boolean(question.terikat_sebelumnya)}
                        />
                      )}
                      {gabungGroups.has(question.id) && (
                        <GabungHalamanBadge {...gabungGroups.get(question.id)!} />
                      )}
                      {(exam.acak_soal || question.kunci_nomor) && (
                        <KunciNomorToggle
                          key={`kunci-${question.id}-${question.kunci_nomor ? 1 : 0}`}
                          questionId={question.id}
                          examId={exam.id}
                          initial={Boolean(question.kunci_nomor)}
                          nomor={originalIndex + 1}
                        />
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[var(--color-text)]">
                      {meta.label}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--color-text-muted)]">
                      {plainText ? <MathText text={plainText} /> : "Soal tanpa teks"}
                    </p>

                    {question.gambar && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={question.gambar}
                        alt="Gambar pendukung soal"
                        className="mt-3 max-h-44 w-fit rounded-lg border border-[var(--color-border)] bg-white object-contain"
                      />
                    )}

                    {/* Kunci jawaban (preview langsung) */}
                    <div className="mt-3 flex flex-wrap items-baseline gap-1.5 text-sm">
                      <span
                        className={`shrink-0 font-semibold ${
                          answerKey.muted ? "text-[var(--color-text-muted)]" : "text-[var(--color-success-fg)]"
                        }`}
                      >
                        {answerKey.label}:
                      </span>
                      <span
                        className={`line-clamp-2 ${
                          answerKey.muted ? "italic text-[var(--color-text-muted)]" : "text-[var(--color-text)]"
                        }`}
                      >
                        <MathText text={answerKey.value} />
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                    {question.jenis_soal !== "essay" && question.options && question.options.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedQuestionId(isExpanded ? null : question.id)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                      >
                        {isExpanded ? "Tutup Opsi" : `${question.options.length} Opsi`}
                      </button>
                    )}
                    <Link
                      href={`${basePath}/questions/${question.id}/edit`}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(question.id)}
                      disabled={isProcessing === `dup-${question.id}`}
                      title="Duplikat soal ini"
                      className="rounded-lg border border-[var(--color-accent)]/30 bg-[var(--color-accent-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-accent-fg)] transition-colors hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isProcessing === `dup-${question.id}` ? "Menduplikat..." : "Duplikat"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(question.id)}
                      disabled={isProcessing === `del-${question.id}`}
                      className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-danger-fg)] transition-colors hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isProcessing === `del-${question.id}` ? "Menghapus..." : "Hapus"}
                    </button>
                  </div>
                </div>

                {isExpanded && question.jenis_soal !== "essay" && question.options && question.options.length > 0 && (
                  <div className="mt-4 grid gap-2 border-t border-[var(--color-border)] pt-4 md:grid-cols-2">
                    {question.options.map((option, optionIndex) => {
                      const letter = String.fromCharCode(65 + optionIndex);
                      return (
                        <div
                          key={option.id || optionIndex}
                          className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
                            option.is_correct
                              ? TONE_SUCCESS
                              : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
                          }`}
                        >
                          <span className="font-bold">{letter}</span>
                          <div className="flex min-w-0 flex-1 flex-col gap-2">
                            {option.gambar && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={option.gambar}
                                alt={`Gambar opsi ${letter}`}
                                className="max-h-28 w-fit rounded-md border border-[var(--color-border)] bg-white object-contain"
                              />
                            )}
                            {option.teks_pilihan && <MathText text={option.teks_pilihan} />}
                          </div>
                          {option.is_correct && <span className="shrink-0 text-xs font-bold">Kunci</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}

          <Link
            href={`${basePath}/questions/create`}
            className="group flex items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-4 text-sm font-semibold text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-brand text-base leading-none text-white transition-transform group-hover:scale-110">
              +
            </span>
            Tambah Soal
          </Link>
        </section>
      )}

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="Hapus soal ini?"
        description="Soal beserta seluruh opsi jawabannya akan dihapus permanen."
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={isProcessing?.startsWith("del-") ?? false}
        onConfirm={confirmDeleteQuestion}
        onCancel={() => setPendingDeleteId(null)}
      />

      <ConfirmDialog
        open={confirmBulkDelete}
        title={`Hapus ${selected.size} soal terpilih?`}
        description="Semua soal terpilih beserta opsinya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan."
        confirmLabel={`Ya, hapus ${selected.size} soal`}
        tone="danger"
        loading={isProcessing === "bulk-del"}
        onConfirm={confirmBulkDeleteQuestions}
        onCancel={() => setConfirmBulkDelete(false)}
      />

      <Modal
        open={confirmAutoDist}
        onClose={() => (isProcessing?.startsWith("auto-dist") ? undefined : setConfirmAutoDist(false))}
        dismissible={!isProcessing?.startsWith("auto-dist")}
        size="md"
        title="Set total bobot jadi 100?"
        description={
          distribution.plan && distribution.plan.manualCount > 0 ? (
            <>
              <b>{distribution.plan.manualCount} soal berbobot manual</b> (total {formatPoin(distribution.plan.manualTotal)} poin) tidak diubah.
              Sisa <b>{formatPoin(distribution.plan.remaining)} poin</b> dibagi rata ke {distribution.plan.autoCount} soal lain
              (±{formatPoin(distribution.plan.remaining / distribution.plan.autoCount)} per soal).
            </>
          ) : distribution.plan ? (
            "Bobot semua soal dibagi rata sehingga totalnya tepat 100 poin."
          ) : (
            <span className="text-[var(--color-danger-fg)]">{distribution.error}</span>
          )
        }
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setConfirmAutoDist(false)} disabled={isProcessing?.startsWith("auto-dist")}>
              Batal
            </Button>
            {(!distribution.plan || distribution.plan.manualCount > 0) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => runAutoDistribute("all")}
                loading={isProcessing === "auto-dist-all"}
                disabled={isProcessing === "auto-dist"}
                title="Ratakan semua soal termasuk yang berbobot manual, lalu lepas tanda manualnya"
              >
                Ratakan semua soal
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => runAutoDistribute("keep_manual")}
              loading={isProcessing === "auto-dist"}
              disabled={!distribution.plan || isProcessing === "auto-dist-all"}
            >
              Ya, Set Total 100
            </Button>
          </>
        }
      />
    </div>
  );
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <div className={`rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 ${tone ?? ""}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}
