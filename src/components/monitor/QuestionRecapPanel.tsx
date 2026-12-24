/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import MathText from "@/components/ui/MathText";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";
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

function difficulty(persen: number, totalSiswa: number): "Mudah" | "Sedang" | "Sulit" | "—" {
  if (totalSiswa === 0) return "—";
  if (persen >= 70) return "Mudah";
  if (persen >= 40) return "Sedang";
  return "Sulit";
}

const PREVIEW_COUNT = 5;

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

const fieldCls =
  "focus-ring h-9 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-[15px] text-[var(--color-text)]";

/** Analisis soal: tiap soal satu baris, aksinya (pratinjau, keluarkan, pulihkan) di baris itu sendiri. */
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
  const [sort, setSort] = useState<"sulit" | "nomor">("sulit");
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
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
      setConfirmIds(null);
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

  const items = useMemo(() => {
    const list = [...recap.items];
    if (sort === "nomor") return list.sort((a, b) => a.order - b.order);
    // Paling sulit dulu; soal yang dikeluarkan di paling bawah.
    return list.sort((a, b) => Number(a.excluded) - Number(b.excluded) || a.persenBenar - b.persenBenar || a.order - b.order);
  }, [recap.items, sort]);
  const visible = showAll ? items : items.slice(0, PREVIEW_COUNT);
  const selectedIds = [...selected];
  const total = recap.totalSiswa;

  return (
    <section className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Analisis soal</h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
            {recap.includedCount} soal dinilai
            {recap.excludedCount > 0 && `, ${recap.excludedCount} dikeluarkan`}. Nilai siswa dihitung ulang otomatis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Urutkan soal" value={sort} onChange={(e) => setSort(e.target.value as "sulit" | "nomor")} className={fieldCls}>
            <option value="sulit">Paling sulit dulu</option>
            <option value="nomor">Nomor soal</option>
          </select>
          {canManage && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setRegradeOpen(true)}
              disabled={pending}
              title="Kunci dibetulkan sesudah siswa mengumpulkan? Nilai ulang soal otomatis dari kunci terbaru."
            >
              Nilai ulang dari kunci
            </Button>
          )}
        </div>
      </div>

      {!recap.supported && (
        <p className="mx-5 mb-3 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger-fg)]">
          Mengeluarkan soal belum aktif. Jalankan <code>migration_exclude_question.sql</code> di Supabase.
        </p>
      )}

      {canManage && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--color-nav)] px-5 py-2.5 text-white">
          <span className="text-sm font-medium">{selectedIds.length} soal dipilih</span>
          <span className="flex gap-2">
            <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-white/80 hover:text-white">
              Batal pilih
            </button>
            <button
              type="button"
              onClick={() => setConfirmIds(selectedIds)}
              className="rounded-[var(--radius-md)] bg-[var(--color-danger)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
            >
              Keluarkan dari penilaian
            </button>
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-[15px]">
          <thead>
            <tr className="text-[13px] text-[var(--color-text-muted)]">
              <th scope="col" className="border-y border-[var(--color-border)] py-2.5 pl-5 pr-3 font-semibold">Soal</th>
              <th scope="col" className="border-y border-[var(--color-border)] px-3 py-2.5 font-semibold">Tingkat</th>
              <th scope="col" className="w-[38%] border-y border-[var(--color-border)] px-3 py-2.5 font-semibold">Dijawab benar</th>
              <th scope="col" className="border-y border-[var(--color-border)] py-2.5 pl-3 pr-5">
                <span className="sr-only">Tindakan</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => {
              const level = difficulty(item.persenBenar, total);
              const open = openId === item.id;
              return (
                <React.Fragment key={item.id}>
                  <tr className="border-b border-[var(--color-border)] last:border-0">
                    <th scope="row" className="py-3 pl-5 pr-3 font-normal">
                      <span className="flex items-center gap-3">
                        {canManage && !item.excluded && (
                          <input
                            type="checkbox"
                            checked={selected.has(item.id)}
                            onChange={() => toggle(item.id)}
                            className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                            aria-label={`Pilih soal ${item.order}`}
                          />
                        )}
                        <span>
                          <span className={clsx("block whitespace-nowrap", item.excluded && "text-[var(--color-text-muted)] line-through")}>
                            Soal {item.order}
                          </span>
                          <span className="block text-[13px] text-[var(--color-text-muted)]">
                            {TYPE_LABEL[item.jenis_soal] ?? item.jenis_soal} · bobot {item.bobot}
                          </span>
                        </span>
                      </span>
                    </th>
                    <td className="px-3 py-3 text-sm">
                      {item.excluded ? (
                        <span className="text-[var(--color-text-muted)]">—</span>
                      ) : (
                        <span className={level === "Sulit" ? "text-[var(--color-danger-fg)]" : "text-[var(--color-text-muted)]"}>{level}</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {item.excluded ? (
                        <span className="text-sm text-[var(--color-text-muted)]">dikeluarkan dari penilaian</span>
                      ) : (
                        <span className="flex items-center gap-2.5">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
                            <span
                              className={clsx("block h-full", level === "Sulit" ? "bg-[var(--color-danger)]" : "bg-[var(--color-primary)]")}
                              style={{ width: `${Math.min(100, Math.max(0, item.persenBenar))}%` }}
                            />
                          </span>
                          <span className="w-14 text-right text-[13px] tabular-nums text-[var(--color-text-muted)]">
                            {item.benar}/{total}
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5">
                      <span className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : item.id)}
                          aria-expanded={open}
                          aria-label={`${open ? "Tutup" : "Lihat"} soal ${item.order}`}
                          className="focus-ring inline-flex h-[34px] w-[34px] items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        {canManage && recap.supported && item.excluded && (
                          <Button size="sm" variant="secondary" onClick={() => run([item.id], false)} disabled={pending}>
                            Pulihkan
                          </Button>
                        )}
                        {canManage && recap.supported && !item.excluded && (
                          <DropdownMenu label={`Aksi untuk soal ${item.order}`}>
                            <DropdownItem tone="danger" onClick={() => setConfirmIds([item.id])}>
                              Keluarkan dari penilaian
                            </DropdownItem>
                          </DropdownMenu>
                        )}
                      </span>
                    </td>
                  </tr>
                  {open && (
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-hover)]">
                      <td colSpan={4} className="space-y-3 px-5 py-4">
                        <MathText
                          as="div"
                          html
                          text={item.teks_soal || "(tanpa teks)"}
                          className="whitespace-pre-wrap text-[15px] leading-relaxed [&_.cbt-table]:my-2"
                        />
                        {item.gambar && (
                          <img src={item.gambar} alt="" className="max-h-60 w-fit rounded-lg border border-[var(--color-border)] bg-white object-contain" />
                        )}
                        <OptionPreview item={item} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {items.length > PREVIEW_COUNT && (
        <div className="border-t border-[var(--color-border)] px-5 py-3">
          <button type="button" onClick={() => setShowAll((v) => !v)} className="text-sm font-medium text-[var(--color-primary-light)] hover:underline">
            {showAll ? "Tampilkan lebih sedikit" : `Lihat semua ${items.length} soal`}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmIds !== null}
        title="Keluarkan soal dari penilaian?"
        description={
          <span>
            {confirmIds?.length ?? 0} soal akan dikeluarkan dari penilaian. Skor & rekap semua siswa <b>dihitung ulang otomatis</b> atas soal yang tersisa.
            Soal tetap aman di tab Soal dan bisa dipulihkan kapan saja.
          </span>
        }
        confirmLabel="Keluarkan"
        tone="danger"
        loading={pending}
        onConfirm={() => confirmIds && run(confirmIds, true)}
        onCancel={() => setConfirmIds(null)}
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
    </section>
  );
}
