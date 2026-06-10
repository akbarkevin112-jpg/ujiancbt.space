/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { SkeletonLine } from "@/components/ui/loading-state";
import { useToast } from "@/components/ui/toast";
import { getRaporStudentProfile, upsertRaporStudentProfile } from "@/app/actions/rapor";
import { STUDENT_IDENTITY_FIELDS } from "@/lib/rapor/constants";
import type { RaporStudentProfile } from "@/types";

const inputCls =
  "w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]";

export default function RaporStudentForm({
  rosterId,
  nama,
  kelas,
  onClose,
  onSaved,
}: {
  rosterId: string;
  nama: string;
  kelas: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<Record<string, string>>({});
  const [fotoUrl, setFotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    getRaporStudentProfile(rosterId).then((res) => {
      if (!active) return;
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memuat identitas");
        onClose();
        return;
      }
      const p = res.profile;
      const init: Record<string, string> = {};
      for (const f of STUDENT_IDENTITY_FIELDS)
        init[f.key] = (p?.[f.key as keyof RaporStudentProfile] as string) ?? "";
      setValues(init);
      setFotoUrl(p?.foto_url ?? "");
      setLoading(false);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rosterId]);

  const handleFoto = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Gagal mengunggah foto");
        return;
      }
      setFotoUrl(data.url);
    } catch {
      toast.error("Gagal mengunggah foto");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("roster_id", rosterId);
      for (const f of STUDENT_IDENTITY_FIELDS) fd.set(f.key, values[f.key] ?? "");
      fd.set("foto_url", fotoUrl);
      const res = await upsertRaporStudentProfile(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Identitas ${nama} tersimpan.`);
      onSaved();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
      <div className="my-4 w-full max-w-3xl rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-token-lg">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3">
          <div>
            <h2 className="text-base font-bold">Identitas Peserta Didik</h2>
            <p className="text-xs text-[var(--color-text-muted)]">{nama} · {kelas}</p>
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
            <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
              {/* Foto 3x4 */}
              <div className="flex items-center gap-4">
                <div className="flex h-28 w-[84px] shrink-0 items-center justify-center overflow-hidden rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] text-[10px] text-[var(--color-text-muted)]">
                  {fotoUrl ? <img src={fotoUrl} alt="Foto siswa" className="h-full w-full object-cover" /> : "FOTO 3x4"}
                </div>
                <div className="space-y-1.5">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFoto(f);
                      e.target.value = "";
                    }}
                  />
                  <Button type="button" size="sm" variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}>
                    {fotoUrl ? "Ganti Foto" : "Unggah Foto"}
                  </Button>
                  {fotoUrl && (
                    <button type="button" onClick={() => setFotoUrl("")} className="ml-2 text-xs text-[var(--color-danger-fg)] hover:underline">
                      Hapus
                    </button>
                  )}
                  <p className="text-[11px] text-[var(--color-text-muted)]">PNG/JPG, maks 2MB.</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {STUDENT_IDENTITY_FIELDS.map((f) => (
                  <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2 space-y-1" : "space-y-1"}>
                    <label htmlFor={`id-${f.key}`} className="block text-xs font-semibold text-[var(--color-text-muted)]">
                      {f.label}
                    </label>
                    {f.type === "select" ? (
                      <select
                        id={`id-${f.key}`}
                        value={values[f.key] ?? ""}
                        onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">—</option>
                        {(f.options ?? []).map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea
                        id={`id-${f.key}`}
                        rows={2}
                        value={values[f.key] ?? ""}
                        onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                        className={inputCls}
                      />
                    ) : (
                      <input
                        id={`id-${f.key}`}
                        type={f.type === "date" ? "date" : "text"}
                        value={values[f.key] ?? ""}
                        onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                        className={inputCls}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--color-border)] px-5 py-3">
              <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
                Batal
              </Button>
              <Button type="button" onClick={handleSave} loading={pending}>
                Simpan Identitas
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
