"use client";

import { useEffect, useState, useTransition } from "react";
import Modal from "@/components/ui/modal";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  getInstitutionTeachers,
  bulkSetExamAccess,
  type GrantedTeacher,
} from "@/app/actions/exam-access";

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]";

export default function BulkExamAccessModal({
  examIds,
  open,
  onClose,
  onDone,
}: {
  examIds: string[];
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [teachers, setTeachers] = useState<GrantedTeacher[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isSaving, startSave] = useTransition();

  // Di-remount via `key` tiap dibuka → state awal (loading) sudah benar.
  useEffect(() => {
    if (!open) return;
    let active = true;
    getInstitutionTeachers()
      .then((list) => active && setTeachers(list))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [open]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleSave = () => {
    if (selected.size === 0) {
      toast.error("Pilih minimal satu guru.");
      return;
    }
    startSave(async () => {
      const res = await bulkSetExamAccess(examIds, [...selected]);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(`${selected.size} guru diberi akses rekap ke ${res.applied ?? examIds.length} ujian.`);
        onDone?.();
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
      title={`Atur Akses Rekap — ${examIds.length} ujian`}
      description="Guru yang dicentang akan DIBERI akses rekap (lihat, ekspor, monitor, nilai essay) ke semua ujian terpilih. Akses yang sudah ada tidak dihapus."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={isSaving}>
            Batal
          </Button>
          <Button size="sm" onClick={handleSave} loading={isSaving} disabled={loading}>
            Beri Akses
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">Memuat daftar guru…</p>
      ) : teachers.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada guru lain di sekolah ini untuk dibagikan.
        </p>
      ) : (
        <div className="max-h-72 space-y-1 overflow-y-auto">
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
      )}
    </Modal>
  );
}
