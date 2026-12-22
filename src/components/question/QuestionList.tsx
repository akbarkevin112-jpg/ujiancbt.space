"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { autoDistributeScores, bulkDeleteQuestions, deleteQuestion, duplicateQuestion, updateQuestionBobot, updateQuestionTerikat, bulkSetGabungHalaman, bulkSetBobotManual, bulkSetKunciNomor } from "@/app/actions/question";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import clsx from "clsx";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";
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

type QuestionFilter = QuestionType | "all" | "nokey";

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
  { value: "all", label: "Semua jenis" },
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
      toast.success("Bobot soal ini kembali otomatis. Tekan Jadikan 100 untuk membagi ulang.");
    });
  };

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)]">
      <label className="inline-flex items-center gap-1.5">
        Bobot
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
          title="Ubah bobot langsung di sini. Bobot yang diubah tidak ikut dibagi saat Jadikan 100."
          className="focus-ring h-7 w-12 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] text-center text-sm font-semibold tabular-nums text-[var(--color-text)] disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </label>
      {ok && <Icon name="check" size={14} strokeWidth={2.4} />}
      {manual && (
        <button
          type="button"
          onClick={unpin}
          disabled={pending}
          title="Bobot manual: tidak diubah saat Jadikan 100. Klik untuk menjadikan otomatis lagi."
          className="text-[13px] underline decoration-dotted underline-offset-2 hover:text-[var(--color-text)] disabled:opacity-50"
        >
          manual
        </button>
      )}
    </span>
  );
}

function getKeyMissing(question: FullExamQuestion) {
  if (question.jenis_soal === "essay") return false;
  return !(question.options?.some((option) => option.is_correct) ?? false);
}

/** Isi soal di kartu: opsi + kunci terlihat langsung, sesuai jenisnya. */
function QuestionBody({ question }: { question: FullExamQuestion }) {
  const opts = question.options ?? [];
  const jenis = question.jenis_soal;

  if (jenis === "essay") {
    return <p className="mt-2.5 text-sm text-[var(--color-text-muted)]">Dinilai manual di Koreksi essay.</p>;
  }

  if (jenis === "isian_singkat") {
    const answers = opts.map((o) => o.teks_pilihan?.trim()).filter(Boolean) as string[];
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--color-text-muted)]">Jawaban diterima:</span>
        {answers.length > 0 ? (
          answers.map((a, i) => (
            <span key={i} className="rounded-[5px] border border-[var(--color-border-light)] px-2 py-px text-[13px]">
              <MathText text={a} />
            </span>
          ))
        ) : (
          <span className="text-[var(--color-danger-fg)]">belum ada</span>
        )}
      </div>
    );
  }

  if (jenis === "menjodohkan") {
    return (
      <div className="mt-3 grid max-w-[560px] grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-center gap-2 text-[15px]">
        {opts.map((o, i) => {
          const [left = "", right = ""] = (o.teks_pilihan ?? "").split("|||");
          return (
            <div key={o.id || i} className="contents">
              <span className="rounded-[6px] border border-[var(--color-border)] px-3 py-1.5">
                <MathText text={left.trim()} />
              </span>
              <span aria-hidden="true" className="text-center text-[var(--color-text-muted)]">→</span>
              <span className="rounded-[6px] border border-[var(--color-border)] px-3 py-1.5">
                <MathText text={right.trim()} />
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <ul className="mt-3 flex flex-col gap-2">
      {opts.map((option, i) => {
        const letter = String.fromCharCode(65 + i);
        const matrix = jenis === "matriks";
        const key = option.is_correct && !matrix;
        return (
          <li
            key={option.id || i}
            className={clsx(
              "flex items-center gap-3 rounded-[8px] border px-3.5 py-2 text-[15px]",
              key ? "border-[var(--color-info)]/35 bg-[var(--color-info-bg)]" : "border-[var(--color-border)]"
            )}
          >
            {!matrix && (
              <span
                className={clsx(
                  "flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                  key ? "bg-[var(--color-nav)] text-white" : "bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]"
                )}
              >
                {letter}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              {option.gambar && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={option.gambar}
                  alt={`Gambar opsi ${letter}`}
                  className="max-h-24 w-fit rounded-md border border-[var(--color-border)] bg-white object-contain"
                />
              )}
              {option.teks_pilihan && <MathText text={option.teks_pilihan} />}
            </span>
            {matrix ? (
              <span className={clsx("text-[13px]", option.is_correct ? "font-medium" : "text-[var(--color-text-muted)]")}>
                {option.is_correct ? "Benar" : "Salah"}
              </span>
            ) : (
              key && <span className="text-[13px] text-[var(--color-nav)] dark:text-[var(--color-info-fg)]">Kunci</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function countByType(questions: FullExamQuestion[], type: QuestionType) {
  return questions.filter((question) => question.jenis_soal === type).length;
}

export default function QuestionList({ questions, exam, basePath }: QuestionListProps) {
  const toast = useToast();
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState<QuestionFilter>("all");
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

  const filteredQuestions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return questions.filter((question) => {
      const matchesType =
        activeType === "all" ||
        (activeType === "nokey" ? getKeyMissing(question) : question.jenis_soal === activeType);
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
            : `${ids.length} soal kembali berbobot otomatis. Tekan Jadikan 100 untuk membagi ulang.`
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

  async function runSingle(key: string, task: () => Promise<{ error?: string } | void | null | undefined>, success: string) {
    setIsProcessing(key);
    try {
      const res = await task();
      if (res && "error" in res && res.error) toast.error(res.error);
      else toast.success(success);
    } catch {
      toast.error("Gagal memperbarui soal.");
    } finally {
      setIsProcessing(null);
    }
  }

  const fieldCls =
    "focus-ring h-9 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-[15px] text-[var(--color-text)]";
  const bulkBtn =
    "h-8 rounded-[var(--radius-md)] border border-white/25 px-3 text-sm font-medium transition-colors hover:bg-white/10 disabled:opacity-40";
  const roundedTotal = Math.round(totalBobot * 100) / 100;
  const bobotOk = Math.abs(roundedTotal - 100) < 0.01;
  const keylessCount = questions.filter(getKeyMissing).length;
  // Susunan halaman (gabungan) hanya ditampilkan saat daftar tidak disaring.
  const showStructure = !query.trim() && activeType === "all";

  // Kelompokkan soal tampil: soal yang satu halaman dibungkus jadi satu blok.
  const blocks = useMemo(() => {
    const out: Array<{ start: number; end: number; items: FullExamQuestion[] }> = [];
    if (!showStructure) return filteredQuestions.map((q) => {
      const n = questions.indexOf(q) + 1;
      return { start: n, end: n, items: [q] };
    });
    let i = 0;
    while (i < questions.length) {
      const g = gabungGroups.get(questions[i].id);
      const end = g ? g.end : i + 1;
      out.push({ start: i + 1, end, items: questions.slice(i, end) });
      i = end;
    }
    return out;
  }, [filteredQuestions, gabungGroups, questions, showStructure]);

  const renderCard = (question: FullExamQuestion) => {
    const nomor = questions.indexOf(question) + 1;
    const meta = questionTypeMeta[question.jenis_soal] ?? questionTypeMeta.pilihan_ganda;
    const plainText = stripText(question.teks_soal);
    const keyMissing = getKeyMissing(question);
    const busy = isProcessing?.endsWith(question.id) ?? false;
    return (
      <article
        key={question.id}
        className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <input
              type="checkbox"
              checked={selected.has(question.id)}
              onChange={() => toggleSelect(question.id)}
              aria-label={`Pilih soal ${nomor}`}
              className="h-[17px] w-[17px] shrink-0 accent-[var(--color-primary)]"
            />
            <span className="min-w-[34px] text-[22px] font-semibold tabular-nums">{nomor}.</span>
            <span className="whitespace-nowrap rounded-[5px] border border-[var(--color-border-light)] px-2 py-px text-[13px] text-[var(--color-text-muted)]">
              {meta.label}
            </span>
            <BobotEditor
              key={`bobot-${question.id}-${question.bobot}-${question.bobot_manual ? 1 : 0}`}
              questionId={question.id}
              examId={exam.id}
              initial={question.bobot}
              manual={Boolean(question.bobot_manual)}
            />
            {keyMissing && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-danger-fg)]">
                <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
                Belum ada kunci
              </span>
            )}
            {question.kunci_nomor && (
              <span
                className="text-[13px] text-[var(--color-text-muted)]"
                title="Soal ini tetap di nomor aslinya walau soal diacak."
              >
                nomor dikunci{exam.acak_soal ? "" : " (acak soal belum aktif)"}
              </span>
            )}
            {question.terikat_sebelumnya && nomor > 1 && (
              <span
                className="text-[13px] text-[var(--color-text-muted)]"
                title="Tetap berurutan dengan soal sebelumnya saat soal diacak (stimulus berseri)."
              >
                terikat ke soal {nomor - 1}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href={`${basePath}/questions/${question.id}/edit`}
              className="inline-flex h-[34px] items-center rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-sm font-medium hover:bg-[var(--color-surface-hover)]"
            >
              Edit
            </Link>
            <DropdownMenu label={`Aksi lain soal ${nomor}`}>
              <DropdownItem onClick={() => handleDuplicate(question.id)} disabled={busy}>
                Duplikat
              </DropdownItem>
              {nomor > 1 && (
                <DropdownItem
                  disabled={busy}
                  onClick={() =>
                    runSingle(
                      `terikat-${question.id}`,
                      () => updateQuestionTerikat(question.id, !question.terikat_sebelumnya, exam.id),
                      question.terikat_sebelumnya ? "Tanda terikat dilepas." : `Soal ${nomor} terikat ke soal ${nomor - 1}.`
                    )
                  }
                >
                  {question.terikat_sebelumnya ? "Lepas ikatan dengan soal sebelumnya" : "Ikat ke soal sebelumnya"}
                </DropdownItem>
              )}
              {(exam.acak_soal || question.kunci_nomor) && (
                <DropdownItem
                  disabled={busy}
                  onClick={() =>
                    runSingle(
                      `kunci-${question.id}`,
                      () => bulkSetKunciNomor(exam.id, [question.id], !question.kunci_nomor),
                      question.kunci_nomor ? "Kunci nomor dilepas." : `Soal ${nomor} tetap di nomor ${nomor} saat soal diacak.`
                    )
                  }
                >
                  {question.kunci_nomor ? "Lepas kunci nomor" : `Kunci di nomor ${nomor}`}
                </DropdownItem>
              )}
              <DropdownItem tone="danger" onClick={() => setPendingDeleteId(question.id)} disabled={busy}>
                Hapus soal
              </DropdownItem>
            </DropdownMenu>
          </div>
        </div>

        <p className="mt-3 line-clamp-3 text-base leading-relaxed">
          {plainText ? <MathText text={plainText} /> : <span className="text-[var(--color-text-muted)]">Soal tanpa teks</span>}
        </p>
        {question.gambar && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={question.gambar}
            alt="Gambar pendukung soal"
            className="mt-3 max-h-44 w-fit rounded-[6px] border border-[var(--color-border)] bg-white object-contain"
          />
        )}
        <QuestionBody question={question} />
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[var(--color-border)] px-5 py-3.5 text-[15px]">
          <span>
            <strong className="font-semibold">{questions.length} soal</strong>
            {manualCount > 0 && <span className="text-[var(--color-text-muted)]"> · {manualCount} essay dinilai manual</span>}
          </span>
          {questions.length > 0 &&
            (bobotOk ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)]">
                <Icon name="check" size={14} strokeWidth={2.4} />
                Total bobot 100
              </span>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-2.5 text-[var(--color-danger-fg)]">
                <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
                Total bobot {formatPoin(roundedTotal)}, {roundedTotal < 100 ? "kurang" : "lebih"}{" "}
                {formatPoin(Math.abs(Math.round((100 - roundedTotal) * 100) / 100))} dari 100
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setConfirmAutoDist(true)}
                  loading={isProcessing?.startsWith("auto-dist") ?? false}
                >
                  Jadikan 100
                </Button>
              </span>
            ))}
          {keylessCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveType("nokey")}
              className="inline-flex items-center gap-1.5 text-[var(--color-danger-fg)] underline-offset-2 hover:underline"
            >
              <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
              {keylessCount} soal belum ada kunci
            </button>
          )}
          {lockedCount > 0 && (
            <span className="text-sm text-[var(--color-text-muted)]">
              {lockedCount} nomor dikunci{exam.acak_soal ? "" : " (acak soal belum aktif)"}
            </span>
          )}
          <span className="ml-auto">
            <TutorialLink id="B3" label="Panduan jenis soal" />
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative">
              <span className="sr-only">Cari teks soal atau opsi</span>
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari teks soal atau opsi"
                className={clsx(fieldCls, "w-64 pl-9")}
              />
            </label>
            <select
              aria-label="Jenis soal"
              value={activeType}
              onChange={(event) => setActiveType(event.target.value as QuestionFilter)}
              className={fieldCls}
            >
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              {(keylessCount > 0 || activeType === "nokey") && <option value="nokey">Belum ada kunci</option>}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {questions.length > 0 && bobotOk && (
              <DropdownMenu label="Aksi lain untuk semua soal">
                <DropdownItem onClick={() => setConfirmAutoDist(true)}>Bagi ulang bobot jadi 100…</DropdownItem>
              </DropdownMenu>
            )}
            <Link href={`${basePath}/questions/import`} className="inline-flex">
              <Button type="button" variant="secondary">
                Impor dari file
              </Button>
            </Link>
            <Link href={`${basePath}/questions/create`} className="inline-flex">
              <Button type="button" icon={<Icon name="plus" size={16} />}>
                Tulis soal
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {questions.length === 0 ? (
        <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <EmptyState
            title="Belum ada soal"
            description="Tulis soal satu per satu, atau impor sekaligus dari file Word, PDF, atau Excel."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href={`${basePath}/questions/create`}>
                  <Button type="button">Tulis soal</Button>
                </Link>
                <Link href={`${basePath}/questions/import`}>
                  <Button type="button" variant="secondary">
                    Impor dari file
                  </Button>
                </Link>
              </div>
            }
          />
        </section>
      ) : filteredQuestions.length === 0 ? (
        <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
          <EmptyState title="Tidak ada soal yang cocok" description="Ubah kata kunci pencarian atau jenis soal." />
        </section>
      ) : (
        <section className="space-y-3">
          {blocks.map((block, bi) => {
            const next = blocks[bi + 1];
            const content =
              block.items.length > 1 ? (
                <div className="space-y-2.5 border-l-2 border-[var(--color-primary)] pl-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--color-text-muted)]">
                    <span>
                      Soal {block.start}–{block.end} tampil di satu halaman.
                    </span>
                    <button
                      type="button"
                      disabled={isProcessing === `pisah-${block.items[0].id}`}
                      onClick={() =>
                        runSingle(
                          `pisah-${block.items[0].id}`,
                          () => bulkSetGabungHalaman(exam.id, block.items.map((q) => ({ id: q.id, value: false }))),
                          `Soal ${block.start}–${block.end} kembali satu soal per halaman.`
                        )
                      }
                      className="font-medium text-[var(--color-primary-light)] hover:underline disabled:opacity-50"
                    >
                      Pisahkan
                    </button>
                  </div>
                  {block.items.map(renderCard)}
                </div>
              ) : (
                renderCard(block.items[0])
              );
            return (
              <div key={block.items[0].id}>
                {content}
                {showStructure && next && (
                  <div className="group flex h-6 items-center gap-3 text-sm">
                    <span className="flex-1 border-t border-dashed border-transparent group-hover:border-[var(--color-border-light)] group-focus-within:border-[var(--color-border-light)]" />
                    <button
                      type="button"
                      disabled={isProcessing === `gabung-${next.items[0].id}`}
                      onClick={() =>
                        runSingle(
                          `gabung-${next.items[0].id}`,
                          () => bulkSetGabungHalaman(exam.id, [{ id: next.items[0].id, value: true }]),
                          `Soal ${block.end} dan ${next.start} kini satu halaman.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-[var(--color-primary-light)] opacity-0 transition-opacity hover:underline focus:opacity-100 group-hover:opacity-100 disabled:opacity-50"
                    >
                      <Icon name="plus" size={14} />
                      Gabung soal {block.end} dan {next.start} di satu halaman
                    </button>
                    <span className="flex-1 border-t border-dashed border-transparent group-hover:border-[var(--color-border-light)] group-focus-within:border-[var(--color-border-light)]" />
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-sm text-[var(--color-text-muted)]">
              Menampilkan {filteredQuestions.length} dari {questions.length} soal
            </span>
            <Link href={`${basePath}/questions/create`} className="inline-flex">
              <Button type="button" variant="secondary" icon={<Icon name="plus" size={16} />}>
                Tulis soal ke-{questions.length + 1}
              </Button>
            </Link>
          </div>
        </section>
      )}

      {/* Aksi massal: muncul hanya saat ada yang dicentang, menempel di bawah layar. */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Aksi untuk soal yang dipilih"
          className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-[var(--radius-xl)] bg-[var(--color-nav)] px-4 py-2.5 text-white shadow-token-lg"
        >
          <strong className="mr-1 font-semibold">{selected.size} dipilih</strong>
          <button
            type="button"
            onClick={handleGabungkan}
            disabled={!selectedContiguousIndices || isProcessing === "gabung"}
            title={
              selectedContiguousIndices
                ? "Tampilkan soal terpilih di satu halaman saat ujian"
                : "Pilih minimal 2 soal yang berurutan (tanpa nomor terlewat)"
            }
            className={bulkBtn}
          >
            Satu halaman
          </button>
          <button type="button" onClick={handlePisahkan} disabled={isProcessing === "pisah"} className={bulkBtn}>
            Pisahkan
          </button>
          <button
            type="button"
            onClick={() => handleBulkFlag("kunci-on")}
            disabled={isProcessing === "kunci-on"}
            title="Soal terpilih tetap di nomor aslinya saat soal diacak"
            className={bulkBtn}
          >
            Kunci nomor
          </button>
          <button type="button" onClick={() => handleBulkFlag("kunci-off")} disabled={isProcessing === "kunci-off"} className={bulkBtn}>
            Lepas kunci
          </button>
          <button
            type="button"
            onClick={() => handleBulkFlag("bobot-auto")}
            disabled={isProcessing === "bobot-auto"}
            title="Bobot soal terpilih ikut dibagi lagi saat Jadikan 100"
            className={bulkBtn}
          >
            Bobot otomatis
          </button>
          <button
            type="button"
            onClick={() => setConfirmBulkDelete(true)}
            disabled={isProcessing === "bulk-del"}
            className="h-8 rounded-[var(--radius-md)] bg-[var(--color-danger)] px-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            Hapus
          </button>
          <span className="ml-auto flex items-center gap-3 text-sm">
            <button type="button" onClick={toggleSelectAllFiltered} className="text-white/80 hover:text-white">
              {allFilteredSelected ? "Batalkan pilihan tampilan" : `Pilih semua (${filteredQuestions.length})`}
            </button>
            <button type="button" onClick={clearSelection} className="text-white/80 hover:text-white">
              Batal
            </button>
          </span>
        </div>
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
              Ya, jadikan 100
            </Button>
          </>
        }
      />
    </div>
  );
}
