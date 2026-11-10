"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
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

export default function RosterManager({ initial, locked = false }: { initial: RosterData; locked?: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [kelas, setKelas] = useState("");
  const [names, setNames] = useState("");
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteClass, setPendingDeleteClass] = useState<string | null>(null);

  const previewCount = parseRosterNames(names).length;

  const handleImport = () => {
    if (locked) {
      toast.error("Fitur roster tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.");
      return;
    }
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
      <TutorialLink id="E2" label="Panduan roster" />
      {!initial.supported && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning-fg)]">
          Fitur roster belum aktif di database. Jalankan migrasi <code>migration_e2_roster.sql</code> di Supabase agar roster bisa disimpan.
        </div>
      )}

      {locked && (
        <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 px-4 py-3 text-sm">
          <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary-light)]" aria-hidden="true">
            <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1zm3 8V5.5a3 3 0 1 0-6 0V9h6z" clipRule="evenodd" />
          </svg>
          <div>
            <p className="font-semibold text-[var(--color-text)]">Roster peserta terkunci di paket gratis</p>
            <p className="mt-0.5 text-[var(--color-text-muted)]">
              Standarkan nama siswa per kelas, kunci peserta ujian ke daftar, &amp; bebas typo di rekap —
              tersedia mulai paket <span className="font-semibold">Basic</span>. Upgrade paket untuk mengaktifkannya.
            </p>
          </div>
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
              disabled={locked}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60"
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
              disabled={locked}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            onClick={handleImport}
            loading={pending && deletingId === null && pendingDeleteClass === null}
            disabled={locked || !kelas.trim() || previewCount === 0}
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
