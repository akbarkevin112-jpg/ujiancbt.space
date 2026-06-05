"use client";

import { useEffect, useState, useTransition } from "react";
import Modal from "@/components/ui/modal";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  getAssignableTeachers,
  getExamAccess,
  setExamAccess,
  getExamEditAccess,
  setExamEditAccess,
  type GrantedTeacher,
} from "@/app/actions/exam-access";

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]";

export default function ExamAccessModal({
  examId,
  examMapel,
  open,
  onClose,
  variant = "rekap",
}: {
  examId: string;
  examMapel: string;
  open: boolean;
  onClose: () => void;
  /** "rekap" = akses lihat/monitor/nilai. "edit" = boleh ubah ujian + soal. */
  variant?: "rekap" | "edit";
}) {
  const toast = useToast();
  const isEdit = variant === "edit";
  const loadCurrent = isEdit ? getExamEditAccess : getExamAccess;
  const saveAccess = isEdit ? setExamEditAccess : setExamAccess;
  const [loading, setLoading] = useState(true);
  const [teachers, setTeachers] = useState<GrantedTeacher[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, startSave] = useTransition();

  // Catatan: komponen di-remount via `key` tiap kali dibuka (lihat ExamList),
  // jadi state awal (loading=true) sudah benar tanpa setState sinkron di efek.
  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([getAssignableTeachers(examId), loadCurrent(examId)])
      .then(([assignable, current]) => {
        if (!active) return;
        if (assignable.error || current.error) {
          setLoadError(assignable.error || current.error || "Gagal memuat data");
          return;
        }
        setTeachers(assignable.data || []);
        setSelected(new Set((current.data || []).map((g) => g.teacher_id)));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, examId, loadCurrent]);

  const allSelected = teachers.length > 0 && teachers.every((t) => selected.has(t.teacher_id));
  const toggleAll = () =>
    setSelected((prev) => (prev.size === teachers.length ? new Set() : new Set(teachers.map((t) => t.teacher_id))));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleSave = () => {
    startSave(async () => {
      const res = await saveAccess(examId, [...selected]);
      if (res?.error) toast.error(res.error);
      else {
        const noun = isEdit ? "edit" : "rekap";
        toast.success(
          selected.size > 0
            ? `Akses ${noun} diberikan ke ${selected.size} guru.`
            : `Semua akses ${noun} dicabut.`
        );
        onClose();
      }
    });
  };

  return (
    <Modal
      open={open}
      onClose={isSaving ? () => {} : onClose}
      dismissible={!isSaving}
      size="md"
      title={isEdit ? "Atur Akses Edit" : "Atur Akses Rekap"}
      description={
        isEdit
          ? `Pilih guru yang boleh MENGUBAH pengaturan ujian & kelola soal "${examMapel}". Mereka TIDAK bisa menghapus ujian, kelola kode SEB, atau hapus log siswa.`
          : `Pilih guru yang boleh melihat & mengelola rekap (lihat, ekspor, monitor, nilai essay) ujian "${examMapel}". Mereka tidak bisa mengubah/menghapus ujian.`
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={isSaving}>
            Batal
          </Button>
          <Button size="sm" onClick={handleSave} loading={isSaving} disabled={loading || !!loadError}>
            Simpan
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">Memuat daftar guru…</p>
      ) : loadError ? (
        <p className="rounded-lg bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger-fg)]">{loadError}</p>
      ) : teachers.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada guru lain di sekolah ini untuk dibagikan.
        </p>
      ) : (
        <div>
          <label className="mb-1 flex cursor-pointer items-center gap-3 border-b border-[var(--color-border)] px-2 pb-2 text-sm font-semibold text-[var(--color-text)]">
            <input type="checkbox" className={CHECKBOX_CLASS} checked={allSelected} onChange={toggleAll} />
            Pilih semua ({teachers.length})
          </label>
        <div className="max-h-72 space-y-1 overflow-y-auto pt-1">
          {teachers.map((t) => (
            <label
              key={t.teacher_id}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-[var(--color-surface)]"
            >
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                checked={selected.has(t.teacher_id)}
                onChange={() => toggle(t.teacher_id)}
              />
              <span className="text-sm text-[var(--color-text)]">{t.full_name}</span>
            </label>
          ))}
        </div>
        </div>
      )}
    </Modal>
  );
}
