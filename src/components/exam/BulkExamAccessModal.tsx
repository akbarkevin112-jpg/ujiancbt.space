"use client";

import { useEffect, useState, useTransition } from "react";
import Modal from "@/components/ui/modal";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  getInstitutionTeachers,
  bulkSetExamAccess,
  bulkRevokeExamAccess,
  type GrantedTeacher,
} from "@/app/actions/exam-access";

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]";

type Mode = "give" | "revoke";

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
  const [mode, setMode] = useState<Mode>("give");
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
    if (selected.size === 0) {
      toast.error("Pilih minimal satu guru.");
      return;
    }
    startSave(async () => {
      const ids = [...selected];
      const res =
        mode === "give"
          ? await bulkSetExamAccess(examIds, ids)
          : await bulkRevokeExamAccess(examIds, ids);
      if (res?.error) toast.error(res.error);
      else {
        toast.success(
          mode === "give"
            ? `${ids.length} guru diberi akses ke ${res.applied ?? examIds.length} ujian.`
            : `Akses ${ids.length} guru dicabut dari ${res.applied ?? examIds.length} ujian.`
        );
        onDone?.();
        onClose();
      }
    });
  };

  const tabCls = (active: boolean) =>
    `flex-1 rounded-[var(--radius-md)] px-3 py-1.5 text-xs font-semibold transition-colors ${
      active
        ? "bg-gradient-brand text-white shadow-token-sm"
        : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
    }`;

  return (
    <Modal
      open={open}
      onClose={isSaving ? () => {} : onClose}
      dismissible={!isSaving}
      size="md"
      title={`Atur Akses Rekap — ${examIds.length} ujian`}
      description={
        mode === "give"
          ? "Guru yang dicentang akan DIBERI akses rekap (lihat, ekspor, monitor, nilai essay) ke semua ujian terpilih. Akses yang sudah ada tidak dihapus."
          : "Guru yang dicentang akan DICABUT akses rekapnya dari semua ujian terpilih."
      }
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={isSaving}>
            Batal
          </Button>
          <Button
            variant={mode === "revoke" ? "danger" : "primary"}
            size="sm"
            onClick={handleSave}
            loading={isSaving}
            disabled={loading}
          >
            {mode === "give" ? "Beri Akses" : "Cabut Akses"}
          </Button>
        </>
      }
    >
      {/* Mode beri / cabut */}
      <div className="mb-3 flex rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
        <button type="button" className={tabCls(mode === "give")} onClick={() => setMode("give")}>
          Beri akses
        </button>
        <button type="button" className={tabCls(mode === "revoke")} onClick={() => setMode("revoke")}>
          Cabut akses
        </button>
      </div>

      {loading ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">Memuat daftar guru…</p>
      ) : teachers.length === 0 ? (
        <p className="py-6 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada guru lain di sekolah ini.
        </p>
      ) : (
        <>
          <label className="mb-1 flex cursor-pointer items-center gap-3 border-b border-[var(--color-border)] px-2 pb-2 text-sm font-semibold text-[var(--color-text)]">
            <input type="checkbox" className={CHECKBOX_CLASS} checked={allSelected} onChange={toggleAll} />
            Pilih semua ({teachers.length})
          </label>
          <div className="max-h-64 space-y-1 overflow-y-auto pt-1">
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
        </>
      )}
    </Modal>
  );
}
