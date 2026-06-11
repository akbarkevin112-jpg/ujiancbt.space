"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { EXAM_CATEGORIES, EXAM_CATEGORY_LABELS, type ExamCategory } from "@/types";
import { duplicateExam } from "@/app/actions/exam";

/**
 * Tombol "Duplikat" mandiri (dengan pemilih kategori UH/STS/SAS/Remedial) untuk
 * dipakai di luar ExamList — mis. daftar "Ujian Dibagikan" bagi guru ber-akses
 * edit. Server (duplicateExam) tetap menggerbang izin; salinan jadi milik
 * pengguna yang menduplikat.
 */
export default function DuplicateExamButton({
  examId,
  mapel,
  defaultKategori = "ulangan_harian",
}: {
  examId: string;
  mapel: string;
  defaultKategori?: ExamCategory;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [kategori, setKategori] = useState<ExamCategory>(defaultKategori);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const res = await duplicateExam(examId, kategori);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      if (res?.warning) toast.info(res.warning);
      else toast.success("Ujian berhasil diduplikat.");
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Duplikat</Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-[var(--color-text)]">Duplikat Ujian</h2>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              Menyalin <strong className="text-[var(--color-text)]">{mapel}</strong> beserta seluruh soal &amp; opsinya. Pilih kategori tujuan salinan:
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {EXAM_CATEGORIES.map((cat) => {
                const active = kategori === cat;
                const { short, full } = EXAM_CATEGORY_LABELS[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setKategori(cat)}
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
              Salinan dibuat dengan token baru &amp; menjadi milik Anda. Sesuaikan jadwal &amp; token sebelum dipakai.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="secondary" size="sm" onClick={() => setOpen(false)} disabled={busy}>Batal</Button>
              <Button size="sm" onClick={confirm} loading={busy} disabled={busy}>
                {busy ? "Menduplikat..." : "Duplikat"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
