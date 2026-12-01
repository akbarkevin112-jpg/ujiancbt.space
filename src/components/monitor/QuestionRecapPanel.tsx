/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import MathText from "@/components/ui/MathText";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  regradeExamFromKeys,
  setQuestionsExcluded,
  type QuestionRecapItem,
  type QuestionRecapPayload,
} from "@/app/actions/question-recap";

const TYPE_LABEL: Record<string, string> = {
  pilihan_ganda: "Pilihan Ganda",
  ganda_kompleks: "Ganda Kompleks",
  benar_salah: "Benar / Salah",
  isian_singkat: "Isian Singkat",
  essay: "Essay",
  menjodohkan: "Menjodohkan",
  matriks: "Matriks B/S",
};
const letter = (i: number) => String.fromCharCode(65 + i);

function difficulty(persen: number, totalSiswa: number): { label: string; cls: string } {
  if (totalSiswa === 0) return { label: "—", cls: "text-[var(--color-text-muted)]" };
  if (persen >= 70) return { label: "Mudah", cls: "text-[var(--color-success-fg)]" };
  if (persen >= 40) return { label: "Sedang", cls: "text-[var(--color-warning-fg)]" };
  return { label: "Sulit", cls: "text-[var(--color-danger-fg)]" };
}

function OptionPreview({ item }: { item: QuestionRecapItem }) {
  const jenis = item.jenis_soal;
  if (jenis === "essay") {
    return <p className="text-xs italic text-[var(--color-text-muted)]">Dinilai manual (essay).</p>;
  }
  if (jenis === "isian_singkat") {
    const acc = item.options.map((o) => o.teks).filter(Boolean).join(" / ");
    return <p className="text-xs text-[var(--color-success-fg)]">Jawaban diterima: {acc || "—"}</p>;
  }
  if (jenis === "menjodohkan") {
    return (
      <div className="space-y-1">
        {item.options.map((o, i) => {
          const [left = "", right = ""] = (o.teks || "").split("|||");
          return (
            <div key={i} className="flex items-center gap-2 text-xs">
              <MathText as="span" text={left} className="flex-1" />
              <span className="text-[var(--color-text-muted)]">→</span>
              <span className="flex-1 font-semibold text-[var(--color-success-fg)]">{right}</span>
            </div>
          );
        })}
      </div>
    );
  }
  if (jenis === "matriks") {
    return (
      <div className="space-y-1">
        {item.options.map((o, i) => (
          <div key={i} className="flex items-center justify-between gap-2 text-xs">
            <MathText as="span" text={o.teks || ""} className="flex-1" />
            <span className={`font-semibold ${o.is_correct ? "text-[var(--color-success-fg)]" : "text-[var(--color-text-muted)]"}`}>
              {o.is_correct ? "Benar" : "Salah"}
            </span>
          </div>
        ))}
      </div>
    );
  }
  // pilihan_ganda / ganda_kompleks / benar_salah
  return (
    <div className="space-y-1.5">
      {item.options.map((o, i) => (
        <div
          key={i}
          className={`flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs ${
            o.is_correct
              ? "border-[var(--color-success)]/40 bg-[var(--color-success-bg)]"
              : "border-[var(--color-border)] bg-[var(--color-surface)]"
          }`}
        >
          <span className="shrink-0 font-semibold text-[var(--color-text-muted)]">{letter(i)}.</span>
          <span className="min-w-0 flex-1">
            {o.teks && <MathText text={o.teks} />}
            {o.gambar && <img src={o.gambar} alt="" className="mt-1 max-h-24 rounded border border-[var(--color-border)] bg-white object-contain" />}
          </span>
          {o.is_correct && <span className="shrink-0 font-bold text-[var(--color-success-fg)]">✓</span>}
        </div>
      ))}
    </div>
  );
}

function QuestionRow({
  item,
  totalSiswa,
  canManage,
  checked,
  onToggle,
  onRestore,
  restoring,
}: {
  item: QuestionRecapItem;
  totalSiswa: number;
  canManage: boolean;
  checked: boolean;
  onToggle: () => void;
  onRestore: () => void;
  restoring: boolean;
}) {
  const [open, setOpen] = useState(false);
  const diff = difficulty(item.persenBenar, totalSiswa);

  return (
    <div className={`rounded-lg border ${item.excluded ? "border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/40 opacity-80" : "border-[var(--color-border)] bg-[var(--color-surface-light)]"}`}>
      <div className="flex items-center gap-3 p-3">
        {canManage && !item.excluded && (
          <input type="checkbox" checked={checked} onChange={onToggle} className="h-4 w-4 shrink-0 accent-[var(--color-primary)]" aria-label={`Pilih soal ${item.order}`} />
        )}
        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-gradient-brand px-2 text-xs font-bold text-white">{item.order}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
            <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5 font-semibold">{TYPE_LABEL[item.jenis_soal] ?? item.jenis_soal}</span>
            <span>Bobot {item.bobot}</span>
            <span>·</span>
            <span>Benar {item.benar}/{totalSiswa} ({item.persenBenar}%)</span>
            <span className={`font-semibold ${diff.cls}`}>{diff.label}</span>
            {item.excluded && (
              <span className="rounded-full bg-[var(--color-danger-bg)] px-2 py-0.5 font-bold text-[var(--color-danger-fg)]">Dikecualikan</span>
            )}
          </div>
          <button type="button" onClick={() => setOpen((v) => !v)} className="mt-1 line-clamp-1 text-left text-sm text-[var(--color-text)] hover:text-[var(--color-primary-light)]">
            <MathText as="span" html text={(item.teks_soal || "(tanpa teks)").replace(/<br\/>/g, " ")} />
          </button>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} className="shrink-0 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
          {open ? "Tutup" : "Preview"}
        </button>
        {canManage && item.excluded && (
          <button type="button" onClick={onRestore} disabled={restoring} className="shrink-0 rounded-md border border-[var(--color-success)]/40 px-2 py-1 text-xs font-semibold text-[var(--color-success-fg)] hover:bg-[var(--color-success-bg)] disabled:opacity-50">
            Pulihkan
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-3 border-t border-[var(--color-border)] p-3">
          <MathText as="div" html text={item.teks_soal || ""} className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text)] [&_.cbt-table]:my-2" />
          {item.gambar && <img src={item.gambar} alt="" className="max-h-60 w-fit rounded-lg border border-[var(--color-border)] bg-white object-contain" />}
          <OptionPreview item={item} />
        </div>
      )}
    </div>
  );
}

export default function QuestionRecapPanel({
  examId,
  canManage,
  recap,
}: {
  examId: string;
  canManage: boolean;
  recap: QuestionRecapPayload;
}) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [collapsed, setCollapsed] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [regradeOpen, setRegradeOpen] = useState(false);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = (ids: string[], excluded: boolean) =>
    startTransition(async () => {
      const res = await setQuestionsExcluded(examId, ids, excluded);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(excluded ? `${ids.length} soal dikeluarkan dari penilaian. Skor dihitung ulang.` : "Soal dipulihkan ke penilaian. Skor dihitung ulang.");
      setSelected(new Set());
      setConfirmOpen(false);
      router.refresh();
    });

  const regrade = () =>
    startTransition(async () => {
      const res = await regradeExamFromKeys(examId);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.changed
          ? `Nilai ${res.changed} jawaban diperbarui sesuai kunci terbaru. Skor ${res.sessions} siswa dihitung ulang.`
          : "Semua nilai sudah sesuai kunci terbaru."
      );
      setRegradeOpen(false);
      router.refresh();
    });

  const selectedIds = [...selected];

  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div>
          <h3 className="text-sm font-bold">Soal di Penilaian</h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            {recap.includedCount} dinilai
            {recap.excludedCount > 0 && ` · ${recap.excludedCount} dikecualikan`}
            {" · "}preview & keluarkan soal cacat (skor otomatis dihitung ulang)
          </p>
        </div>
        <span className="text-[var(--color-text-muted)]">{collapsed ? "▶" : "▼"}</span>
      </button>

      {!collapsed && (
        <div className="space-y-3 border-t border-[var(--color-border)] p-4">
          {!recap.supported && (
            <div className="rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-3 py-2 text-xs text-[var(--color-warning-fg)]">
              Fitur belum aktif. Jalankan <code>migration_exclude_question.sql</code> di Supabase agar bisa mengeluarkan soal dari penilaian.
            </div>
          )}

          {canManage && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
              <span className="text-xs text-[var(--color-text-muted)]">
                Kunci dibetulkan sesudah siswa mengumpulkan? Nilai ulang soal otomatis (PG, isian, menjodohkan) dari kunci terbaru.
              </span>
              <button
                type="button"
                onClick={() => setRegradeOpen(true)}
                disabled={pending}
                className="shrink-0 rounded-md border border-[var(--color-border)] px-3 py-1.5 text-xs font-bold text-[var(--color-text)] hover:bg-[var(--color-surface-light)] disabled:opacity-50"
              >
                Nilai ulang dari kunci
              </button>
            </div>
          )}

          {canManage && selectedIds.length > 0 && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2">
              <span className="text-sm font-semibold text-[var(--color-danger-fg)]">{selectedIds.length} soal dipilih</span>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="rounded-md bg-[var(--color-danger-fg)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
              >
                Hapus dari penilaian ({selectedIds.length})
              </button>
            </div>
          )}

          <div className="space-y-2">
            {recap.items.map((item) => (
              <QuestionRow
                key={item.id}
                item={item}
                totalSiswa={recap.totalSiswa}
                canManage={canManage}
                checked={selected.has(item.id)}
                onToggle={() => toggle(item.id)}
                onRestore={() => run([item.id], false)}
                restoring={pending}
              />
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Hapus soal dari penilaian?"
        description={
          <span>
            {selectedIds.length} soal akan dikeluarkan dari penilaian. Skor & rekap semua siswa <b>dihitung ulang otomatis</b> atas soal yang tersisa.
            Soal tetap aman di Kelola Soal dan bisa dipulihkan kapan saja.
          </span>
        }
        confirmLabel="Hapus dari penilaian"
        tone="danger"
        loading={pending}
        onConfirm={() => run(selectedIds, true)}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmDialog
        open={regradeOpen}
        title="Nilai ulang dari kunci terbaru?"
        description={
          <span>
            Jawaban siswa untuk soal otomatis (pilihan ganda, isian singkat, menjodohkan, dll.) akan <b>dinilai ulang</b> memakai kunci yang
            tersimpan sekarang, lalu skor semua siswa yang sudah selesai dihitung ulang. Nilai esai yang Anda isi manual tidak berubah.
          </span>
        }
        confirmLabel="Nilai ulang"
        loading={pending}
        onConfirm={regrade}
        onCancel={() => setRegradeOpen(false)}
      />
    </div>
  );
}
