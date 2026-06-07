"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { importRaporExcel, upsertRaporSchoolProfile } from "@/app/actions/rapor";
import RaporStudentForm from "@/components/rapor/RaporStudentForm";
import RaporEntryForm from "@/components/rapor/RaporEntryForm";
import RaporPreview from "@/components/rapor/RaporPreview";
import PenilaianPanel from "@/components/rapor/PenilaianPanel";
import RaporOverviewPanel from "@/components/rapor/RaporOverviewPanel";
import { SCHOOL_PROFILE_FIELDS, SEMESTER_OPTIONS } from "@/lib/rapor/constants";
import { PENILAIAN_CATEGORIES, ALL_KELAS, type PenilaianKategori } from "@/lib/rapor/penilaian-config";
import type { RaporSchoolProfile, RaporStudentRow } from "@/types";

interface RaporManagerProps {
  role: "admin" | "teacher";
  basePath: string;
  schoolName: string;
  schoolProfile: RaporSchoolProfile | null;
  schoolSupported: boolean;
  rosterSupported: boolean;
  classes: string[];
  students: RaporStudentRow[];
  selectedKelas: string;
  selectedSemester: string;
  canManage: boolean;
  canExport: boolean;
}

const inputCls =
  "w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60";

function StatusBadge({ ok, labelOk, labelNo }: { ok: boolean; labelOk: string; labelNo: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        ok
          ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
          : "bg-[var(--color-surface)] text-[var(--color-text-muted)] border border-[var(--color-border)]"
      }`}
    >
      {ok ? "✓ " : "○ "}
      {ok ? labelOk : labelNo}
    </span>
  );
}

export default function RaporManager({
  role,
  basePath,
  schoolName,
  schoolProfile,
  schoolSupported,
  rosterSupported,
  classes,
  students,
  selectedKelas,
  selectedSemester,
  canManage,
  canExport,
}: RaporManagerProps) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [importing, setImporting] = useState(false);
  const [editing, setEditing] = useState<RaporStudentRow | null>(null);
  const [editingEntry, setEditingEntry] = useState<RaporStudentRow | null>(null);
  const [ringkasKeasramaan, setRingkasKeasramaan] = useState(false);
  const [preview, setPreview] = useState<{ student?: { rosterId: string; nama: string }; kelas?: string } | null>(null);
  const [tab, setTab] = useState<"ringkasan" | "identitas" | PenilaianKategori>("identitas");
  const importRef = useRef<HTMLInputElement>(null);

  const isAdmin = role === "admin";
  const [school, setSchool] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of SCHOOL_PROFILE_FIELDS) {
      init[f.key] = (schoolProfile?.[f.key as keyof RaporSchoolProfile] as string) ?? "";
    }
    return init;
  });

  const navigate = (kelas: string, semester: string) => {
    const params = new URLSearchParams();
    if (kelas) params.set("kelas", kelas);
    if (semester) params.set("semester", semester);
    router.push(`${basePath}?${params.toString()}`);
  };

  const dl = (type: "akademik" | "keasramaan", opts: { student?: string; kelas?: string }) => {
    const p = new URLSearchParams({ type, semester: selectedSemester });
    if (opts.student) p.set("student", opts.student);
    if (opts.kelas) p.set("kelas", opts.kelas);
    if (type === "keasramaan" && ringkasKeasramaan) p.set("padat", "1");
    return `/api/rapor/export?${p.toString()}`;
  };

  const linkBtn =
    "rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-surface-light)]";

  const handleSaveSchool = () => {
    startTransition(async () => {
      const fd = new FormData();
      for (const f of SCHOOL_PROFILE_FIELDS) fd.set(f.key, school[f.key] ?? "");
      const res = await upsertRaporSchoolProfile(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Identitas sekolah tersimpan.");
      router.refresh();
    });
  };

  const handleImport = async (file: File) => {
    if (!canManage) {
      toast.error("Panel rapor tersedia mulai paket Basic.");
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await importRaporExcel(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const a = res.added ?? 0;
      const u = res.updated ?? 0;
      const s = res.skipped ?? 0;
      toast.success(`Impor selesai: ${a} ditambah, ${u} diperbarui${s > 0 ? `, ${s} dilewati` : ""}.`);
      router.refresh();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {(!schoolSupported || !rosterSupported) && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning-fg)]">
          {!rosterSupported ? (
            <>Roster belum aktif. Jalankan <code>migration_e2_roster.sql</code> lalu isi roster siswa terlebih dahulu.</>
          ) : (
            <>Fitur rapor belum aktif di database. Jalankan <code>migration_rapor.sql</code> di Supabase agar data rapor bisa disimpan.</>
          )}
        </div>
      )}

      {!canManage && (
        <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 px-4 py-3 text-sm">
          <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary-light)]" aria-hidden="true">
            <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1zm3 8V5.5a3 3 0 1 0-6 0V9h6z" clipRule="evenodd" />
          </svg>
          <div>
            <p className="font-semibold text-[var(--color-text)]">Panel rapor terkunci di paket gratis</p>
            <p className="mt-0.5 text-[var(--color-text-muted)]">
              Cetak rapor akademik &amp; keasramaan resmi tersedia mulai paket{" "}
              <span className="font-semibold">Basic</span>. Upgrade paket untuk mengaktifkannya.
            </p>
          </div>
        </div>
      )}

      {/* Identitas Sekolah */}
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Identitas Satuan Pendidikan</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Data sekolah ({schoolName}) dipakai pada kop &amp; halaman identitas di semua rapor.
              {!isAdmin && " Hanya admin yang dapat mengubahnya."}
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {SCHOOL_PROFILE_FIELDS.map((f) => (
            <div key={f.key} className={f.type === "textarea" ? "md:col-span-2 space-y-1.5" : "space-y-1.5"}>
              <label htmlFor={`school-${f.key}`} className="block text-sm font-semibold">
                {f.label}
              </label>
              {f.type === "textarea" ? (
                <textarea
                  id={`school-${f.key}`}
                  value={school[f.key]}
                  onChange={(e) => setSchool((s) => ({ ...s, [f.key]: e.target.value }))}
                  rows={2}
                  disabled={!isAdmin}
                  className={inputCls}
                />
              ) : (
                <input
                  id={`school-${f.key}`}
                  value={school[f.key]}
                  onChange={(e) => setSchool((s) => ({ ...s, [f.key]: e.target.value }))}
                  disabled={!isAdmin}
                  className={inputCls}
                />
              )}
            </div>
          ))}
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <Button type="button" onClick={handleSaveSchool} loading={pending}>
              Simpan Identitas Sekolah
            </Button>
          </div>
        )}
      </Card>

      {/* Selector semester + kelas */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Pilih Semester &amp; Kelas</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Daftar siswa diambil dari roster. Lengkapi identitas &amp; isi rapor, lalu ekspor PDF.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="rapor-semester" className="block text-sm font-semibold">Semester</label>
            <select
              id="rapor-semester"
              value={selectedSemester}
              onChange={(e) => navigate(selectedKelas, e.target.value)}
              className={inputCls}
            >
              {SEMESTER_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rapor-kelas" className="block text-sm font-semibold">Kelas</label>
            <select
              id="rapor-kelas"
              value={selectedKelas}
              onChange={(e) => navigate(e.target.value, selectedSemester)}
              className={inputCls}
            >
              <option value="">— Pilih kelas —</option>
              <option value={ALL_KELAS}>Semua kelas</option>
              {classes.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>
        </div>

      </Card>

      {/* Sub-tab kategori */}
      <div className="-mb-2 flex flex-wrap gap-1 overflow-x-auto border-b border-[var(--color-border)]">
        {[{ key: "ringkasan", label: "Ringkasan" }, { key: "identitas", label: "Identitas" }, ...PENILAIAN_CATEGORIES].map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as typeof tab)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "border-[var(--color-primary)] text-[var(--color-primary-light)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "ringkasan" && (
        <RaporOverviewPanel kelas={selectedKelas} semester={selectedSemester} />
      )}

      {tab !== "identitas" && tab !== "ringkasan" && (
        <PenilaianPanel
          kategori={tab}
          kelas={selectedKelas}
          semester={selectedSemester}
          canManage={canManage}
        />
      )}

      {tab === "identitas" && (
        <>
          <Card className="flex flex-wrap items-center gap-3">
            <input
              ref={importRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImport(f);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={importing}
              disabled={!canManage}
              onClick={() => importRef.current?.click()}
            >
              Impor Identitas (Excel)
            </Button>
            <a
              href="/api/rapor/export?template=identitas"
              className="text-sm font-semibold text-[var(--color-primary-light)] hover:underline"
            >
              Unduh template Excel
            </a>
            <span className="text-xs text-[var(--color-text-muted)]">
              Kolom <b>Kelas</b> &amp; <b>Nama</b> wajib. Nama baru otomatis ditambahkan ke roster.
            </span>
          </Card>

      {/* Daftar siswa */}
      {!selectedKelas ? (
        <Card>
          <EmptyState
            title="Pilih kelas"
            description={
              classes.length === 0
                ? "Belum ada kelas di roster. Tambahkan siswa di menu Roster terlebih dahulu."
                : "Pilih kelas di atas untuk melihat daftar siswa dan kelengkapan rapornya."
            }
          />
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <EmptyState
            title={selectedKelas === ALL_KELAS ? "Belum ada siswa" : `Belum ada siswa di kelas ${selectedKelas}`}
            description="Tambahkan siswa di menu Roster."
          />
        </Card>
      ) : (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold">
              {selectedKelas === ALL_KELAS ? "Semua kelas" : `Kelas ${selectedKelas}`}{" "}
              <span className="font-normal text-[var(--color-text-muted)]">· {students.length} siswa · {selectedSemester}</span>
            </h3>
            {canExport && selectedKelas !== ALL_KELAS && (
              <div className="flex flex-col items-end gap-2">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setPreview({ kelas: selectedKelas })} className={linkBtn}>
                    Pratinjau sekelas
                  </button>
                  <a href={dl("akademik", { kelas: selectedKelas })} className={linkBtn}>
                    Unduh Akademik sekelas
                  </a>
                  <a href={dl("keasramaan", { kelas: selectedKelas })} className={linkBtn}>
                    Unduh Keasramaan sekelas
                  </a>
                </div>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                  <input
                    type="checkbox"
                    checked={ringkasKeasramaan}
                    onChange={(e) => setRingkasKeasramaan(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--color-primary)]"
                  />
                  Indikator keasramaan ringkas (1 halaman)
                </label>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-left text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                  <th className="py-2 pr-3 font-semibold">No</th>
                  <th className="py-2 pr-3 font-semibold">Nama</th>
                  <th className="py-2 pr-3 font-semibold">Identitas</th>
                  <th className="py-2 pr-3 font-semibold">Rapor</th>
                  <th className="py-2 pr-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.roster_id} className="border-b border-[var(--color-border)]/60">
                    <td className="py-2 pr-3 text-[var(--color-text-muted)]">{i + 1}</td>
                    <td className="py-2 pr-3 font-medium">{s.nama}</td>
                    <td className="py-2 pr-3">
                      <StatusBadge ok={s.hasProfile} labelOk="Lengkap" labelNo="Belum diisi" />
                    </td>
                    <td className="py-2 pr-3">
                      <StatusBadge ok={s.hasEntry} labelOk="Terisi" labelNo="Belum diisi" />
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={!canManage}
                            onClick={() => setEditing(s)}
                          >
                            Edit Identitas
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={!canManage}
                            onClick={() => setEditingEntry(s)}
                          >
                            Edit Rapor
                          </Button>
                        </div>
                        {canExport && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setPreview({ student: { rosterId: s.roster_id, nama: s.nama } })}
                          >
                            Pratinjau &amp; Unduh
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
        </>
      )}

      {editing && (
        <RaporStudentForm
          rosterId={editing.roster_id}
          nama={editing.nama}
          kelas={editing.kelas}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      {editingEntry && (
        <RaporEntryForm
          rosterId={editingEntry.roster_id}
          nama={editingEntry.nama}
          kelas={editingEntry.kelas}
          semester={selectedSemester}
          onClose={() => setEditingEntry(null)}
          onSaved={() => {
            setEditingEntry(null);
            router.refresh();
          }}
        />
      )}

      {preview && (
        <RaporPreview
          semester={selectedSemester}
          ringkasKeasramaan={ringkasKeasramaan}
          student={preview.student}
          kelas={preview.kelas}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
