"use client";

import clsx from "clsx";
import MathText from "@/components/ui/MathText";
import type { FullExamQuestion } from "@/types";

/** Isi soal di kartu: opsi + kunci terlihat langsung, sesuai jenisnya. */
export default function QuestionBody({ question }: { question: FullExamQuestion }) {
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
              key ? "border-[var(--color-success-fg)]/50 bg-[var(--color-success-bg)]" : "border-[var(--color-border)]"
            )}
          >
            {!matrix && (
              <span
                className={clsx(
                  "flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
                  key ? "bg-[#1f7a4f] text-white" : "bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]"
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
              <span className={clsx("text-[13px]", option.is_correct ? "font-semibold text-[var(--color-success-fg)]" : "font-medium text-[var(--color-danger-fg)]")}>
                {option.is_correct ? "Benar" : "Salah"}
              </span>
            ) : (
              key && <span className="text-[13px] font-semibold text-[var(--color-success-fg)]">Kunci</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const TYPE_LABEL: Record<string, string> = {
  pilihan_ganda: "Pilihan ganda",
  ganda_kompleks: "Ganda kompleks",
  essay: "Essay",
  benar_salah: "Benar / salah",
  isian_singkat: "Isian singkat",
  menjodohkan: "Menjodohkan",
  matriks: "Matriks benar/salah",
};

/** Nama jenis soal untuk dibaca orang ("Pilihan ganda", dst.). */
export function questionTypeLabel(jenis?: string | null) {
  return (jenis && TYPE_LABEL[jenis]) || "Soal";
}
