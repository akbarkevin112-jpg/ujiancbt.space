"use client";

import { useEffect, useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { getRaporEntry, upsertRaporEntry } from "@/app/actions/rapor";
import { KEASRAMAAN_INDIKATOR, PREDIKAT_OPTIONS } from "@/lib/rapor/constants";
import type { RaporIndikatorNilai, RaporNilai } from "@/types";

const inputCls =
  "w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]";

const AKADEMIK_FIELDS: { key: string; label: string; type: "text" | "textarea"; placeholder?: string }[] = [
  { key: "akademik_keputusan", label: "Keputusan Kenaikan Kelas/Kelulusan", type: "text", placeholder: "mis. Naik ke kelas XI" },
  { key: "akademik_catatan_tambahan", label: "Catatan Tambahan", type: "textarea" },
  { key: "akademik_catatan_wali_kelas", label: "Catatan Wali Kelas", type: "textarea" },
  { key: "wali_kelas_nama", label: "Nama Wali Kelas", type: "text" },
];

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
      // Nilai per mapel: pakai yang tersimpan, atau satu baris kosong untuk mulai.
      const savedNilai = e?.akademik_nilai ?? [];
      setNilai(savedNilai.length > 0 ? savedNilai : [{ mapel: "", nilai: "", deskripsi: "" }]);
      // Gabungkan 11 indikator tetap dengan nilai tersimpan (cocokkan by nama).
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

  const setInd = (idx: number, patch: Partial<RaporIndikatorNilai>) =>
    setIndikator((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const setNilaiRow = (idx: number, patch: Partial<RaporNilai>) =>
    setNilai((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const addNilaiRow = () => setNilai((prev) => [...prev, { mapel: "", nilai: "", deskripsi: "" }]);
  const removeNilaiRow = (idx: number) =>
    setNilai((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));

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

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
      <div className="my-4 w-full max-w-3xl rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3">
          <div>
            <h2 className="text-base font-bold">Isi Rapor</h2>
            <p className="text-xs text-[var(--color-text-muted)]">{nama} · {kelas} · {semester}</p>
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
          <div className="px-5 py-10 text-center text-sm text-[var(--color-text-muted)]">Memuat…</div>
        ) : (
          <>
            <div className="max-h-[70vh] space-y-6 overflow-y-auto px-5 py-4">
              {/* Akademik */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-[var(--color-primary-light)]">Rapor Akademik</h3>

                {/* Nilai per mapel */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--color-text-muted)]">Nilai per Mata Pelajaran</p>
                  <div className="space-y-2">
                    {nilai.map((row, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <input
                          value={row.mapel}
                          onChange={(e) => setNilaiRow(i, { mapel: e.target.value })}
                          placeholder="Mata Pelajaran"
                          className={`${inputCls} flex-[2]`}
                          aria-label={`Mata pelajaran baris ${i + 1}`}
                        />
                        <input
                          value={row.nilai}
                          onChange={(e) => setNilaiRow(i, { nilai: e.target.value })}
                          placeholder="Nilai"
                          className={`${inputCls} w-20 shrink-0`}
                          aria-label={`Nilai baris ${i + 1}`}
                        />
                        <input
                          value={row.deskripsi}
                          onChange={(e) => setNilaiRow(i, { deskripsi: e.target.value })}
                          placeholder="Deskripsi (opsional)"
                          className={`${inputCls} flex-[3]`}
                          aria-label={`Deskripsi baris ${i + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeNilaiRow(i)}
                          disabled={nilai.length <= 1}
                          aria-label={`Hapus baris ${i + 1}`}
                          className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-fg)] disabled:opacity-40"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={addNilaiRow}
                    className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline"
                  >
                    + Tambah mata pelajaran
                  </button>
                </div>

                {AKADEMIK_FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <label htmlFor={`ak-${f.key}`} className="block text-xs font-semibold text-[var(--color-text-muted)]">
                      {f.label}
                    </label>
                    {f.type === "textarea" ? (
                      <textarea
                        id={`ak-${f.key}`}
                        rows={2}
                        value={akademik[f.key] ?? ""}
                        onChange={(e) => setAkademik((a) => ({ ...a, [f.key]: e.target.value }))}
                        className={inputCls}
                      />
                    ) : (
                      <input
                        id={`ak-${f.key}`}
                        value={akademik[f.key] ?? ""}
                        placeholder={f.placeholder}
                        onChange={(e) => setAkademik((a) => ({ ...a, [f.key]: e.target.value }))}
                        className={inputCls}
                      />
                    )}
                  </div>
                ))}
              </section>

              {/* Keasramaan */}
              <section className="space-y-3">
                <h3 className="text-sm font-bold text-[var(--color-primary-light)]">Rapor Keasramaan — Indikator Sikap &amp; Perilaku</h3>
                <div className="space-y-2">
                  {indikator.map((it, i) => (
                    <div key={it.indikator} className="rounded-lg border border-[var(--color-border)] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium">{it.indikator}</p>
                        <select
                          value={it.predikat}
                          onChange={(e) => setInd(i, { predikat: e.target.value })}
                          className="shrink-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-sm outline-none focus:border-[var(--color-primary-light)]"
                          aria-label={`Predikat ${it.indikator}`}
                        >
                          <option value="">—</option>
                          {PREDIKAT_OPTIONS.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                      <input
                        value={it.deskripsi}
                        onChange={(e) => setInd(i, { deskripsi: e.target.value })}
                        placeholder="Deskripsi (opsional)"
                        className={`${inputCls} mt-2`}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <label htmlFor="ke-catatan" className="block text-xs font-semibold text-[var(--color-text-muted)]">Catatan Wali Asrama</label>
                  <textarea
                    id="ke-catatan"
                    rows={2}
                    value={akademik.keasramaan_catatan ?? ""}
                    onChange={(e) => setAkademik((a) => ({ ...a, keasramaan_catatan: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="ke-asuh" className="block text-xs font-semibold text-[var(--color-text-muted)]">Nama Wali Asuh</label>
                    <input
                      id="ke-asuh"
                      value={akademik.wali_asuh_nama ?? ""}
                      onChange={(e) => setAkademik((a) => ({ ...a, wali_asuh_nama: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="ke-asrama" className="block text-xs font-semibold text-[var(--color-text-muted)]">Nama Wali Asrama</label>
                    <input
                      id="ke-asrama"
                      value={akademik.wali_asrama_nama ?? ""}
                      onChange={(e) => setAkademik((a) => ({ ...a, wali_asrama_nama: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>
              </section>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--color-border)] px-5 py-3">
              <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                Batal
              </Button>
              <Button type="button" onClick={handleSave} loading={pending}>
                Simpan Rapor
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
