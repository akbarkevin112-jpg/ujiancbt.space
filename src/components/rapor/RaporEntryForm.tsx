"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { SkeletonLine } from "@/components/ui/loading-state";
import { useToast } from "@/components/ui/toast";
import { getRaporEntry, upsertRaporEntry } from "@/app/actions/rapor";
import { KEASRAMAAN_INDIKATOR, PREDIKAT_OPTIONS } from "@/lib/rapor/constants";
import type { RaporIndikatorNilai, RaporNilai } from "@/types";

const inputCls =
  "w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]";

const KEPUTUSAN_SUGGESTIONS = [
  "Naik ke kelas berikutnya",
  "Tinggal di kelas yang sama",
  "Lulus",
];

// Warna predikat saat dipilih (token tema).
const PREDIKAT_TONE: Record<string, string> = {
  A: "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
  B: "border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-primary-light)]",
  C: "border-[var(--color-warning)] bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]",
  D: "border-[var(--color-danger)] bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
};

function PredikatPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex shrink-0 gap-1">
      {PREDIKAT_OPTIONS.map((p) => {
        const active = value === p;
        return (
          <button
            key={p}
            type="button"
            onClick={() => onChange(active ? "" : p)}
            aria-pressed={active}
            className={`h-8 w-8 rounded-lg border text-sm font-bold transition-colors ${
              active
                ? PREDIKAT_TONE[p]
                : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"
            }`}
          >
            {p}
          </button>
        );
      })}
    </div>
  );
}

function FieldLabel({ children }: { children: string }) {
  return <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{children}</label>;
}

export default function RaporEntryForm({
  rosterId,
  nama,
  kelas,
  semester,
  onClose,
  onSaved,
}: {
  rosterId: string;
  nama: string;
  kelas: string;
  semester: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<"akademik" | "keasramaan">("akademik");
  const [akademik, setAkademik] = useState<Record<string, string>>({});
  const [nilai, setNilai] = useState<RaporNilai[]>([]);
  const [indikator, setIndikator] = useState<RaporIndikatorNilai[]>([]);

  useEffect(() => {
    let active = true;
    getRaporEntry(rosterId, semester).then((res) => {
      if (!active) return;
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memuat isi rapor");
        onClose();
        return;
      }
      const e = res.entry;
      setAkademik({
        akademik_keputusan: e?.akademik_keputusan ?? "",
        akademik_catatan_tambahan: e?.akademik_catatan_tambahan ?? "",
        akademik_catatan_wali_kelas: e?.akademik_catatan_wali_kelas ?? "",
        wali_kelas_nama: e?.wali_kelas_nama ?? "",
        keasramaan_catatan: e?.keasramaan_catatan ?? "",
        wali_asuh_nama: e?.wali_asuh_nama ?? "",
        wali_asrama_nama: e?.wali_asrama_nama ?? "",
      });
      const savedNilai = e?.akademik_nilai ?? [];
      setNilai(savedNilai.length > 0 ? savedNilai : [{ mapel: "", nilai: "", deskripsi: "" }]);
      const saved = new Map((e?.keasramaan_indikator ?? []).map((i) => [i.indikator, i]));
      setIndikator(
        KEASRAMAAN_INDIKATOR.map((name) => ({
          indikator: name,
          predikat: saved.get(name)?.predikat ?? "",
          deskripsi: saved.get(name)?.deskripsi ?? "",
        }))
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rosterId, semester]);

  const setAk = (key: string, v: string) => setAkademik((a) => ({ ...a, [key]: v }));
  const setInd = (idx: number, patch: Partial<RaporIndikatorNilai>) =>
    setIndikator((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const setNilaiRow = (idx: number, patch: Partial<RaporNilai>) =>
    setNilai((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const addNilaiRow = () => setNilai((prev) => [...prev, { mapel: "", nilai: "", deskripsi: "" }]);
  const removeNilaiRow = (idx: number) =>
    setNilai((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));

  const indikatorTerisi = useMemo(() => indikator.filter((i) => i.predikat).length, [indikator]);
  const nilaiTerisi = useMemo(() => nilai.filter((n) => n.mapel.trim()).length, [nilai]);

  const handleSave = () => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("roster_id", rosterId);
      fd.set("semester", semester);
      for (const [k, v] of Object.entries(akademik)) fd.set(k, v);
      fd.set("akademik_nilai", JSON.stringify(nilai));
      fd.set("keasramaan_indikator", JSON.stringify(indikator));
      const res = await upsertRaporEntry(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Rapor ${nama} (${semester}) tersimpan.`);
      onSaved();
    });
  };

  const tabBtn = (id: "akademik" | "keasramaan", label: string, badge: string) => {
    const active = tab === id;
    return (
      <button
        type="button"
        onClick={() => setTab(id)}
        className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
          active
            ? "border-[var(--color-primary)] text-[var(--color-primary-light)]"
            : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        }`}
      >
        {label}
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
            active ? "bg-[var(--color-primary)]/15 text-[var(--color-primary-light)]" : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)]"
          }`}
        >
          {badge}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
      <div className="my-4 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold">Isi Rapor</h2>
            <p className="truncate text-xs text-[var(--color-text-muted)]">{nama} · {kelas} · {semester}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-md p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="space-y-3 px-5 py-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonLine key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-1 border-b border-[var(--color-border)] px-3">
              {tabBtn("akademik", "Akademik", `${nilaiTerisi} mapel`)}
              {tabBtn("keasramaan", "Keasramaan", `${indikatorTerisi}/${indikator.length}`)}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {tab === "akademik" ? (
                <div className="space-y-5">
                  {/* Nilai per mapel */}
                  <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]/40 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold">Nilai Mata Pelajaran</h3>
                      <span className="text-xs text-[var(--color-text-muted)]">{nilaiTerisi} terisi</span>
                    </div>

                    <div className="mb-1.5 hidden grid-cols-[1fr_72px_1.4fr_28px] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)] sm:grid">
                      <span>Mata Pelajaran</span>
                      <span className="text-center">Nilai</span>
                      <span>Deskripsi</span>
                      <span />
                    </div>

                    <div className="space-y-2">
                      {nilai.map((row, i) => (
                        <div key={i} className="grid grid-cols-[1fr_72px_1.4fr_28px] items-center gap-2">
                          <input
                            value={row.mapel}
                            onChange={(e) => setNilaiRow(i, { mapel: e.target.value })}
                            placeholder="mis. Matematika"
                            className={inputCls}
                            aria-label={`Mata pelajaran baris ${i + 1}`}
                          />
                          <input
                            value={row.nilai}
                            onChange={(e) => setNilaiRow(i, { nilai: e.target.value })}
                            placeholder="0-100"
                            className={`${inputCls} text-center`}
                            aria-label={`Nilai baris ${i + 1}`}
                          />
                          <input
                            value={row.deskripsi}
                            onChange={(e) => setNilaiRow(i, { deskripsi: e.target.value })}
                            placeholder="Deskripsi capaian (opsional)"
                            className={inputCls}
                            aria-label={`Deskripsi baris ${i + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => removeNilaiRow(i)}
                            disabled={nilai.length <= 1}
                            aria-label={`Hapus baris ${i + 1}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-fg)] disabled:opacity-30"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={addNilaiRow}
                      className="mt-3 w-full rounded-lg border border-dashed border-[var(--color-border)] py-2 text-xs font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-surface-light)]"
                    >
                      + Tambah Mata Pelajaran
                    </button>
                  </section>

                  {/* Keputusan & catatan */}
                  <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]/40 p-4">
                    <h3 className="text-sm font-bold">Keputusan &amp; Catatan</h3>
                    <div>
                      <FieldLabel>Keputusan Kenaikan Kelas/Kelulusan</FieldLabel>
                      <input
                        list="keputusan-opsi"
                        value={akademik.akademik_keputusan ?? ""}
                        onChange={(e) => setAk("akademik_keputusan", e.target.value)}
                        placeholder="mis. Naik ke kelas XI"
                        className={inputCls}
                      />
                      <datalist id="keputusan-opsi">
                        {KEPUTUSAN_SUGGESTIONS.map((o) => (
                          <option key={o} value={o} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <FieldLabel>Catatan Tambahan</FieldLabel>
                      <textarea
                        rows={2}
                        value={akademik.akademik_catatan_tambahan ?? ""}
                        onChange={(e) => setAk("akademik_catatan_tambahan", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <FieldLabel>Catatan Wali Kelas</FieldLabel>
                      <textarea
                        rows={3}
                        value={akademik.akademik_catatan_wali_kelas ?? ""}
                        onChange={(e) => setAk("akademik_catatan_wali_kelas", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:max-w-xs">
                      <FieldLabel>Nama Wali Kelas</FieldLabel>
                      <input
                        value={akademik.wali_kelas_nama ?? ""}
                        onChange={(e) => setAk("wali_kelas_nama", e.target.value)}
                        placeholder="Tanda tangan rapor"
                        className={inputCls}
                      />
                    </div>
                  </section>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Indikator */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold">Indikator Sikap &amp; Perilaku</h3>
                      <span className="text-xs text-[var(--color-text-muted)]">{indikatorTerisi}/{indikator.length} dinilai</span>
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)]">Pilih predikat (A terbaik → D), deskripsi opsional.</p>
                    {indikator.map((it, i) => (
                      <div key={it.indikator} className="rounded-xl border border-[var(--color-border)] p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold">{it.indikator}</p>
                          <PredikatPicker value={it.predikat} onChange={(v) => setInd(i, { predikat: v })} />
                        </div>
                        <input
                          value={it.deskripsi}
                          onChange={(e) => setInd(i, { deskripsi: e.target.value })}
                          placeholder="Deskripsi (opsional)"
                          className={`${inputCls} mt-2`}
                        />
                      </div>
                    ))}
                  </section>

                  {/* Catatan asrama */}
                  <section className="space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)]/40 p-4">
                    <h3 className="text-sm font-bold">Catatan &amp; Penanggung Jawab Asrama</h3>
                    <div>
                      <FieldLabel>Catatan Wali Asrama</FieldLabel>
                      <textarea
                        rows={3}
                        value={akademik.keasramaan_catatan ?? ""}
                        onChange={(e) => setAk("keasramaan_catatan", e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <FieldLabel>Nama Wali Asuh</FieldLabel>
                        <input
                          value={akademik.wali_asuh_nama ?? ""}
                          onChange={(e) => setAk("wali_asuh_nama", e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <FieldLabel>Nama Wali Asrama</FieldLabel>
                        <input
                          value={akademik.wali_asrama_nama ?? ""}
                          onChange={(e) => setAk("wali_asrama_nama", e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </section>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] px-5 py-3">
              <span className="hidden text-xs text-[var(--color-text-muted)] sm:block">
                Akademik &amp; Keasramaan tersimpan bersama saat menekan Simpan.
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                  Batal
                </Button>
                <Button type="button" onClick={handleSave} loading={pending}>
                  Simpan Rapor
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
