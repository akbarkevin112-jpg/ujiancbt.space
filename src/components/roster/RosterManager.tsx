"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import EmptyState from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import {
  importRoster,
  deleteRosterStudent,
  deleteRosterClass,
  type RosterData,
} from "@/app/actions/roster";
import { parseRosterNames } from "@/lib/roster";

export default function RosterManager({ initial }: { initial: RosterData }) {
  const toast = useToast();
  const router = useRouter();
  const [kelas, setKelas] = useState("");
  const [names, setNames] = useState("");
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteClass, setPendingDeleteClass] = useState<string | null>(null);

  const previewCount = parseRosterNames(names).length;

  const handleImport = () => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("kelas", kelas);
      fd.set("names", names);
      const res = await importRoster(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const added = res.added ?? 0;
      const skipped = res.skipped ?? 0;
      toast.success(
        added > 0
          ? `${added} siswa ditambahkan ke kelas ${kelas}${skipped > 0 ? ` (${skipped} duplikat dilewati)` : ""}.`
          : `Tidak ada nama baru (${skipped} duplikat dilewati).`
      );
      setNames("");
      router.refresh();
    });
  };

  const handleDeleteStudent = (id: string) => {
    setDeletingId(id);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      const res = await deleteRosterStudent(fd);
      setDeletingId(null);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  };

  const handleDeleteClass = () => {
    if (!pendingDeleteClass) return;
    const target = pendingDeleteClass;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("kelas", target);
      const res = await deleteRosterClass(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Kelas ${target} dihapus dari roster.`);
      setPendingDeleteClass(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {!initial.supported && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning-fg)]">
          Fitur roster belum aktif di database. Jalankan migrasi <code>migration_e2_roster.sql</code> di Supabase agar roster bisa disimpan.
        </div>
      )}

      {/* Impor */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Tambah Siswa ke Kelas</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Pilih/ketik nama kelas, lalu tempel daftar nama (satu nama per baris). Duplikat
            otomatis dilewati. Roster dipakai untuk ujian bermode &quot;Dari roster&quot; agar rekap nilai bebas typo.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
          <div className="space-y-1.5">
            <label htmlFor="roster-kelas" className="block text-sm font-semibold">
              Kelas <span className="text-[var(--color-danger-fg)]">*</span>
            </label>
            <input
              id="roster-kelas"
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
              placeholder="Contoh: XII IPA 1"
              list="roster-kelas-options"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
            />
            <datalist id="roster-kelas-options">
              {initial.classes.map((c) => (
                <option key={c.kelas} value={c.kelas} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="roster-names" className="block text-sm font-semibold">
              Daftar Nama {previewCount > 0 && <span className="text-[var(--color-text-muted)]">({previewCount} nama)</span>}
            </label>
            <textarea
              id="roster-names"
              value={names}
              onChange={(e) => setNames(e.target.value)}
              rows={6}
              placeholder={"Andi Saputra\nBudi Santoso\nCitra Lestari"}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            onClick={handleImport}
            loading={pending && deletingId === null && pendingDeleteClass === null}
            disabled={!kelas.trim() || previewCount === 0}
          >
            Tambah ke Roster
          </Button>
        </div>
      </Card>

      {/* Daftar per kelas */}
      {initial.classes.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada roster"
            description="Tambahkan daftar siswa per kelas di atas. Tanpa roster, ujian tetap bisa berjalan dengan mode peserta bebas."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {initial.classes.map((cls) => (
            <Card key={cls.kelas} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold">
                  {cls.kelas}{" "}
                  <span className="font-normal text-[var(--color-text-muted)]">· {cls.students.length} siswa</span>
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPendingDeleteClass(cls.kelas)}
                  className="text-[var(--color-danger-fg)]"
                >
                  Hapus kelas
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {cls.students.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] py-1 pl-3 pr-1.5 text-sm"
                  >
                    {s.nama}
                    <button
                      type="button"
                      onClick={() => handleDeleteStudent(s.id)}
                      disabled={deletingId === s.id}
                      aria-label={`Hapus ${s.nama}`}
                      title={`Hapus ${s.nama}`}
                      className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-fg)] disabled:opacity-40"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingDeleteClass !== null}
        title={`Hapus kelas ${pendingDeleteClass ?? ""}?`}
        description="Seluruh nama siswa pada kelas ini akan dihapus dari roster. Ujian yang sudah berjalan tidak terpengaruh."
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={pending && pendingDeleteClass !== null}
        onConfirm={handleDeleteClass}
        onCancel={() => setPendingDeleteClass(null)}
      />
    </div>
  );
}
