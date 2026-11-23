"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ExamFolder } from "@/types";
import { FOLDER_NAME_MAX } from "@/lib/exam-folders";
import { createExamFolder, renameExamFolder, deleteExamFolder } from "@/app/actions/exam-folders";
import Modal from "@/components/ui/modal";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";

interface ExamFolderManagerProps {
  open: boolean;
  onClose: () => void;
  folders: ExamFolder[];
  /** Jumlah ujian per id folder (dari daftar ujian yang terlihat admin). */
  counts: Record<string, number>;
}

/**
 * Modal admin sekolah: buat, ganti nama, dan hapus folder ujian (mis. "ASAS 2026").
 * Folder terlihat semua guru di sekolah itu; menghapus folder tidak menghapus ujiannya.
 */
export default function ExamFolderManager({ open, onClose, folders, counts }: ExamFolderManagerProps) {
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreate = () => {
    const nama = newName.trim();
    if (!nama) return;
    startTransition(async () => {
      const res = await createExamFolder(nama);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Folder "${res.folder?.nama ?? nama}" dibuat.`);
      setNewName("");
      router.refresh();
    });
  };

  const startRename = (folder: ExamFolder) => {
    setConfirmDeleteId(null);
    setEditingId(folder.id);
    setEditName(folder.nama);
  };

  const handleRename = (id: string) => {
    const nama = editName.trim();
    if (!nama) return;
    startTransition(async () => {
      const res = await renameExamFolder(id, nama);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Nama folder diperbarui.");
      setEditingId(null);
      router.refresh();
    });
  };

  const handleDelete = (folder: ExamFolder) => {
    startTransition(async () => {
      const res = await deleteExamFolder(folder.id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Folder "${folder.nama}" dihapus. Ujian di dalamnya tetap ada.`);
      setConfirmDeleteId(null);
      router.refresh();
    });
  };

  return (
    <Modal
      open={open}
      onClose={isPending ? () => {} : onClose}
      dismissible={!isPending}
      title="Kelola Folder Ujian"
      description="Folder mengelompokkan ujian semua mapel, mis. ASAS 2026. Folder terlihat oleh semua guru di sekolah ini."
      footer={
        <Button variant="secondary" size="sm" onClick={onClose} disabled={isPending}>
          Tutup
        </Button>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleCreate();
        }}
        className="flex gap-2"
      >
        <Input
          type="text"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          maxLength={FOLDER_NAME_MAX}
          placeholder="Nama folder baru, mis. ASAS 2026"
          aria-label="Nama folder baru"
          disabled={isPending}
        />
        <Button type="submit" size="sm" loading={isPending && !editingId && !confirmDeleteId} disabled={isPending || !newName.trim()}>
          Tambah
        </Button>
      </form>

      {folders.length === 0 ? (
        <p className="mt-5 rounded-lg border border-dashed border-[var(--color-border)] px-4 py-6 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada folder. Buat folder pertama di atas, lalu guru bisa memilihnya saat membuat atau mengedit ujian.
        </p>
      ) : (
        <ul className="mt-5 max-h-[50vh] divide-y divide-[var(--color-border)] overflow-y-auto rounded-lg border border-[var(--color-border)]">
          {folders.map((folder) => {
            const count = counts[folder.id] ?? 0;
            const isEditing = editingId === folder.id;
            const isConfirming = confirmDeleteId === folder.id;
            return (
              <li key={folder.id} className="bg-[var(--color-surface)] px-3 py-2.5">
                {isEditing ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      handleRename(folder.id);
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      type="text"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      maxLength={FOLDER_NAME_MAX}
                      aria-label={`Nama baru untuk folder ${folder.nama}`}
                      disabled={isPending}
                      autoFocus
                    />
                    <Button type="submit" size="sm" loading={isPending} disabled={isPending || !editName.trim()}>
                      Simpan
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)} disabled={isPending}>
                      Batal
                    </Button>
                  </form>
                ) : isConfirming ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 text-sm text-[var(--color-text)]">
                      Hapus folder <strong>{folder.nama}</strong>?{" "}
                      <span className="text-[var(--color-text-muted)]">
                        {count > 0 ? `${count} ujian di dalamnya tidak terhapus, hanya keluar dari folder.` : "Folder ini kosong."}
                      </span>
                    </p>
                    <Button type="button" variant="danger" size="sm" onClick={() => handleDelete(folder)} loading={isPending} disabled={isPending}>
                      Ya, Hapus
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={isPending}>
                      Batal
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <FolderIcon />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-text)]">{folder.nama}</span>
                    <span className="shrink-0 text-xs text-[var(--color-text-muted)]">{count} ujian</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => startRename(folder)} disabled={isPending}>
                      Ubah nama
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="!text-[var(--color-danger-fg)]"
                      onClick={() => {
                        setEditingId(null);
                        setConfirmDeleteId(folder.id);
                      }}
                      disabled={isPending}
                    >
                      Hapus
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

export function FolderIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={`${className} shrink-0 text-[var(--color-text-muted)]`} aria-hidden="true">
      <path d="M3.75 3A1.75 1.75 0 0 0 2 4.75v10.5c0 .966.784 1.75 1.75 1.75h12.5A1.75 1.75 0 0 0 18 15.25v-8.5A1.75 1.75 0 0 0 16.25 5h-4.836a.25.25 0 0 1-.177-.073L9.823 3.513A1.75 1.75 0 0 0 8.586 3H3.75Z" />
    </svg>
  );
}
