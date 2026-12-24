"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  importRoster,
  deleteRosterStudent,
  deleteRosterClass,
  type RosterData,
} from "@/app/actions/roster";
import { parseRosterNames } from "@/lib/roster";

const FIELD =
  "w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-[15px] outline-none focus:border-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60";

export default function RosterManager({ initial, locked = false }: { initial: RosterData; locked?: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const classes = initial.classes;
  // Kelas yang sedang dibuka; null = form kelas baru.
  const [selected, setSelected] = useState<string | null>(classes[0]?.kelas ?? null);
  const [newKelas, setNewKelas] = useState("");
  const [names, setNames] = useState("");
  const [urutUlang, setUrutUlang] = useState(false);
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteClass, setPendingDeleteClass] = useState<string | null>(null);

  // Kelas terpilih bisa hilang setelah dihapus; jatuhkan ke kelas pertama.
  const current = classes.find((c) => c.kelas === selected) ?? null;
  const isNew = current === null;
  const targetKelas = isNew ? newKelas.trim() : current.kelas;
  const previewCount = parseRosterNames(names).length;

  const openClass = (kelas: string | null) => {
    setSelected(kelas);
    setNames("");
    setUrutUlang(false);
  };

  const handleImport = () => {
    if (locked) {
      toast.error("Fitur roster tersedia mulai paket Basic. Upgrade paket untuk mengaktifkannya.");
      return;
    }
    const kelas = targetKelas;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("kelas", kelas);
      fd.set("names", names);
      fd.set("urutUlang", urutUlang ? "1" : "0");
      const res = await importRoster(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const added = res.added ?? 0;
      const skipped = res.skipped ?? 0;
      const renumbered = res.renumbered ?? 0;
      const parts: string[] = [];
      if (added > 0) parts.push(`${added} siswa ditambahkan ke kelas ${kelas}`);
      if (renumbered > 0) parts.push(`nomor absen ${renumbered} siswa diperbarui`);
      toast.success(
        parts.length > 0
          ? `${parts.join(", ")}${skipped > 0 && added > 0 ? ` (${skipped} nama sudah ada)` : ""}.`
          : `Tidak ada perubahan (${skipped} nama sudah ada).`
      );
      setNames("");
      setUrutUlang(false);
      setNewKelas("");
      setSelected(kelas);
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
      openClass(classes.find((c) => c.kelas !== target)?.kelas ?? null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {!initial.supported && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning-fg)]">
          Fitur roster belum aktif di database. Jalankan migrasi <code>migration_e2_roster.sql</code> di Supabase agar roster bisa disimpan.
        </div>
      )}

      {locked && (
        <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-info-bg)] px-4 py-3 text-sm">
          <span aria-hidden="true" className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--color-info-fg)]" />
          <div>
            <p className="font-semibold text-[var(--color-text)]">Roster peserta tersedia mulai paket Basic</p>
            <p className="mt-0.5 text-[var(--color-text-muted)]">
              Standarkan nama siswa per kelas, kunci peserta ujian ke daftar, dan rekap nilai bebas salah ketik. Upgrade paket untuk
              mengaktifkannya.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        {/* Daftar kelas */}
        <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 py-[18px] lg:w-[260px] lg:shrink-0">
          <div className="flex items-start justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-semibold">Kelas</h2>
              <p className="text-sm text-[var(--color-text-muted)]">
                {classes.length} kelas · {initial.total} siswa
              </p>
            </div>
            <TutorialLink id="E2" label="Panduan" />
          </div>
          <nav aria-label="Kelas" className="mt-3 flex flex-col gap-0.5">
            {classes.map((c) => {
              const active = !isNew && c.kelas === current.kelas;
              return (
                <button
                  key={c.kelas}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => openClass(c.kelas)}
                  className={clsx(
                    "flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-3.5 py-2.5 text-left text-[15px]",
                    active
                      ? "bg-[var(--color-info-bg)] font-semibold text-[var(--color-primary-light)]"
                      : "hover:bg-[var(--color-surface-hover)]"
                  )}
                >
                  <span className="min-w-0 truncate">{c.kelas}</span>
                  <span className="shrink-0 text-[13px] font-normal tabular-nums text-[var(--color-text-muted)]">
                    {c.students.length} siswa
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-current={isNew ? "true" : undefined}
              onClick={() => openClass(null)}
              disabled={locked}
              className={clsx(
                "mt-1 flex items-center gap-2 rounded-[var(--radius-md)] px-3.5 py-2.5 text-left text-[15px] font-medium disabled:opacity-50",
                isNew
                  ? "bg-[var(--color-info-bg)] text-[var(--color-primary-light)]"
                  : "text-[var(--color-primary-light)] hover:bg-[var(--color-surface-hover)]"
              )}
            >
              <Icon name="plus" size={16} />
              Tambah kelas
            </button>
          </nav>
        </section>

        {/* Kelas terpilih */}
        <section className="min-w-0 flex-1 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)]">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">{isNew ? "Kelas baru" : current.kelas}</h2>
              <p className="text-sm text-[var(--color-text-muted)]">
                {isNew
                  ? classes.length === 0
                    ? "Belum ada roster. Tanpa roster, ujian tetap bisa berjalan dengan peserta bebas."
                    : "Ketik nama kelas, lalu tempel daftar siswanya."
                  : `${current.students.length} siswa`}
              </p>
            </div>
            {!isNew && (
              <Button type="button" size="sm" variant="danger" onClick={() => setPendingDeleteClass(current.kelas)}>
                Hapus kelas
              </Button>
            )}
          </div>

          <div className="space-y-3 border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] px-5 py-4">
            {isNew && (
              <div className="max-w-[280px] space-y-1.5">
                <label htmlFor="roster-kelas" className="block text-sm font-semibold">
                  Nama kelas <span className="text-[var(--color-danger-fg)]">*</span>
                </label>
                <input
                  id="roster-kelas"
                  value={newKelas}
                  onChange={(e) => setNewKelas(e.target.value)}
                  placeholder="Contoh: XII IPA 1"
                  disabled={locked}
                  className={FIELD}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="roster-names" className="block text-sm font-semibold">
                {isNew ? "Daftar siswa" : `Tambah siswa ke ${current.kelas}`}
                {previewCount > 0 && <span className="font-normal text-[var(--color-text-muted)]"> · {previewCount} nama</span>}
              </label>
              <textarea
                id="roster-names"
                value={names}
                onChange={(e) => setNames(e.target.value)}
                rows={isNew ? 6 : 3}
                placeholder={"Tempel daftar nama, satu nama per baris. Bisa langsung disalin dari Excel.\n1. Andi Saputra\n2. Budi Santoso"}
                disabled={locked}
                className={FIELD}
              />
              <p className="text-[13px] text-[var(--color-text-muted)]">
                Urutan daftar menjadi nomor absen. Nomor di depan nama (mis. <code>1. Andi Saputra</code>, atau kolom No dan Nama dari
                Excel) dipakai apa adanya. Nama yang sudah ada dilewati.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {!isNew ? (
                <label className="flex items-start gap-2 text-sm text-[var(--color-text-muted)]">
                  <input
                    type="checkbox"
                    checked={urutUlang}
                    onChange={(e) => setUrutUlang(e.target.checked)}
                    disabled={locked}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                  />
                  <span>
                    <span className="font-semibold text-[var(--color-text)]">Atur ulang nomor absen</span> sesuai urutan daftar ini.
                    Nama yang tidak ada di daftar ditaruh di belakang.
                  </span>
                </label>
              ) : (
                <span />
              )}
              <Button
                type="button"
                size="sm"
                icon={<Icon name="plus" size={16} />}
                onClick={handleImport}
                loading={pending && deletingId === null && pendingDeleteClass === null}
                disabled={locked || !targetKelas || previewCount === 0}
              >
                {isNew ? "Simpan kelas" : "Tambahkan"}
              </Button>
            </div>
          </div>

          {!isNew &&
            (current.students.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-[var(--color-text-muted)]">Belum ada siswa di kelas ini.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-[15px]">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
                      <th scope="col" className="w-[110px] whitespace-nowrap px-5 py-2.5 font-semibold">No. absen</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">Nama siswa</th>
                      <th scope="col" className="w-[80px] px-5 py-2.5 text-right font-semibold">
                        <span className="sr-only">Aksi</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.students.map((s) => (
                      <tr key={s.id} className="border-b border-[var(--color-border)] last:border-b-0">
                        <td className="px-5 py-2.5 font-semibold tabular-nums">{typeof s.no_absen === "number" ? s.no_absen : "—"}</td>
                        <td className="px-3 py-2.5">{s.nama}</td>
                        <td className="px-5 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(s.id)}
                            disabled={deletingId === s.id}
                            aria-label={`Hapus ${s.nama}`}
                            title={`Hapus ${s.nama}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-fg)] disabled:opacity-40"
                          >
                            <Icon name="x" size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </section>
      </div>

      <ConfirmDialog
        open={pendingDeleteClass !== null}
        title={`Hapus kelas ${pendingDeleteClass ?? ""}?`}
        description="Seluruh nama siswa pada kelas ini akan dihapus dari roster. Ujian yang sudah berjalan tidak terpengaruh."
        confirmLabel="Ya, hapus"
        tone="danger"
        loading={pending && pendingDeleteClass !== null}
        onConfirm={handleDeleteClass}
        onCancel={() => setPendingDeleteClass(null)}
      />
    </div>
  );
}
