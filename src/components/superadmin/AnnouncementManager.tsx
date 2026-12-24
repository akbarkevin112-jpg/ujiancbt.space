"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { createAnnouncement, setAnnouncementActive, deleteAnnouncement } from "@/app/actions/announcements";
import type { PlatformAnnouncement } from "@/types";

const inputCls =
  "w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]";

export default function AnnouncementManager({ initial }: { initial: PlatformAnnouncement[] }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [judul, setJudul] = useState("");
  const [isi, setIsi] = useState("");
  const [level, setLevel] = useState("info");
  const [target, setTarget] = useState("all");
  const [expires, setExpires] = useState("");

  const submit = () => {
    startTransition(async () => {
      const res = await createAnnouncement({
        judul,
        isi,
        level,
        target,
        expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Pengumuman dibuat.");
      setJudul("");
      setIsi("");
      setExpires("");
      router.refresh();
    });
  };

  const toggle = (a: PlatformAnnouncement) =>
    startTransition(async () => {
      const res = await setAnnouncementActive(a.id, !a.aktif);
      if (res.error) toast.error(res.error);
      else router.refresh();
    });

  const remove = (a: PlatformAnnouncement) =>
    startTransition(async () => {
      const res = await deleteAnnouncement(a.id);
      if (res.error) toast.error(res.error);
      else {
        toast.success("Pengumuman dihapus.");
        router.refresh();
      }
    });

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Pengumuman Platform</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Banner yang tampil di dashboard sekolah (admin/guru). Beda dari chat broadcast.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <input value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Judul" className={`${inputCls} sm:col-span-2`} />
        <textarea value={isi} onChange={(e) => setIsi(e.target.value)} rows={2} placeholder="Isi pengumuman…" className={`${inputCls} sm:col-span-2`} />
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Level</label>
          <Select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="info">Info</option>
            <option value="warning">Peringatan</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Target</label>
          <Select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="all">Semua (admin + guru)</option>
            <option value="admin">Admin saja</option>
            <option value="teacher">Guru saja</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Berlaku sampai (opsional)</label>
          <Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="button" onClick={submit} loading={pending} disabled={!judul.trim() || !isi.trim()}>
          Terbitkan
        </Button>
      </div>

      {initial.length > 0 && (
        <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] pt-2">
          {initial.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant={a.level === "warning" ? "warning" : "info"}>{a.level}</Badge>
                  <span className="truncate text-sm font-semibold">{a.judul}</span>
                  {!a.aktif && <Badge variant="neutral">nonaktif</Badge>}
                </div>
                <p className="truncate text-xs text-[var(--color-text-muted)]">
                  {a.target} · {a.isi}
                  {a.expires_at ? ` · s/d ${new Date(a.expires_at).toLocaleDateString("id-ID")}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <Button type="button" size="sm" variant="secondary" onClick={() => toggle(a)} disabled={pending}>
                  {a.aktif ? "Nonaktifkan" : "Aktifkan"}
                </Button>
                <Button type="button" size="sm" variant="ghost" className="text-[var(--color-danger-fg)]" onClick={() => remove(a)} disabled={pending}>
                  Hapus
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
