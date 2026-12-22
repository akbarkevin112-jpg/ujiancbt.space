"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { EXAM_CATEGORIES, EXAM_CATEGORY_LABELS, type ExamCategory } from "@/types";
import { duplicateExam } from "@/app/actions/exam";

interface DuplicateProps {
  examId: string;
  mapel: string;
  defaultKategori?: ExamCategory;
}

/**
 * Dialog duplikat ujian (dengan pemilih kategori UH/STS/SAS/Remedial) untuk
 * dipakai di luar ExamList — mis. daftar "Dibagikan ke saya" bagi guru ber-akses
 * edit. Server (duplicateExam) tetap menggerbang izin; salinan jadi milik
 * pengguna yang menduplikat.
 */
export function DuplicateExamDialog({
  examId,
  mapel,
  defaultKategori = "ulangan_harian",
  open,
  onClose,
}: DuplicateProps & { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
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
      onClose();
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!busy}
      title="Duplikat ujian"
      description={
        <>
          Menyalin <strong className="text-[var(--color-text)]">{mapel}</strong> beserta seluruh soal dan opsinya. Pilih
          kategori salinan.
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Batal
          </Button>
          <Button onClick={confirm} loading={busy}>
            Duplikat
          </Button>
        </>
      }
    >
      <div role="radiogroup" aria-label="Kategori salinan" className="grid grid-cols-2 gap-2">
        {EXAM_CATEGORIES.map((cat) => {
          const active = kategori === cat;
          const { short, full } = EXAM_CATEGORY_LABELS[cat];
          return (
            <button
              key={cat}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setKategori(cat)}
              className={clsx(
                "rounded-[var(--radius-md)] border p-3 text-left transition-colors",
                active
                  ? "border-[var(--color-primary)] bg-[var(--color-info-bg)] ring-1 ring-[var(--color-primary)]"
                  : "border-[var(--color-border-light)] hover:bg-[var(--color-surface-hover)]"
              )}
            >
              <span className="block font-semibold">{short}</span>
              <span className="mt-0.5 block text-[13px] text-[var(--color-text-muted)]">{full}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-[var(--color-text-muted)]">
        Salinan mendapat token baru dan menjadi milik Anda. Sesuaikan jadwal dan token sebelum dipakai.
      </p>
    </Modal>
  );
}

/** Tombol "Duplikat" mandiri yang membuka DuplicateExamDialog. */
export default function DuplicateExamButton(props: DuplicateProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Duplikat
      </Button>
      {open && <DuplicateExamDialog {...props} open onClose={() => setOpen(false)} />}
    </>
  );
}
