"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import { updatePlatformSettings, type PlatformSettings as PS } from "@/app/actions/platform-settings";

function Toggle({ checked, onChange, label, desc }: { checked: boolean; onChange: (v: boolean) => void; label: string; desc: string }) {
  return (
    <label className="flex items-start justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-[var(--color-text-muted)]">{desc}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
    </label>
  );
}

export default function PlatformSettings({ initial }: { initial: PS }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reg, setReg] = useState(initial.selfRegistrationEnabled);
  const [trial, setTrial] = useState(String(initial.defaultTrialDays));
  const [maintOn, setMaintOn] = useState(initial.maintenance.on);
  const [maintMsg, setMaintMsg] = useState(initial.maintenance.message);

  const save = () =>
    startTransition(async () => {
      const res = await updatePlatformSettings({
        selfRegistrationEnabled: reg,
        defaultTrialDays: Number(trial) || 0,
        maintenance: { on: maintOn, message: maintMsg },
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Pengaturan platform disimpan.");
      router.refresh();
    });

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Pengaturan Platform</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">Kontrol pendaftaran, trial, dan mode pemeliharaan.</p>
      </div>

      <Toggle checked={reg} onChange={setReg} label="Pendaftaran sekolah mandiri" desc="Bila dimatikan, sekolah baru tidak bisa mendaftar sendiri lewat /register." />

      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
        <label className="block text-sm font-semibold">Lama trial default (hari)</label>
        <p className="mb-2 text-xs text-[var(--color-text-muted)]">Tidak dipakai lagi untuk pendaftaran baru (sejak 30 Nov 2026 akun baru langsung Gratis). Trial manual tetap bisa lewat tombol &ldquo;Perpanjang trial&rdquo; di tabel sekolah.</p>
        <Input type="number" value={trial} onChange={(e) => setTrial(e.target.value)} className="sm:max-w-[140px]" />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
        <label className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">Mode pemeliharaan</span>
          <input type="checkbox" checked={maintOn} onChange={(e) => setMaintOn(e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
        </label>
        <p className="mb-2 mt-0.5 text-xs text-[var(--color-text-muted)]">Menampilkan banner peringatan di semua dashboard (tidak memblokir akses).</p>
        <Input value={maintMsg} onChange={(e) => setMaintMsg(e.target.value)} placeholder="Pesan pemeliharaan (opsional)" />
      </div>

      <div className="flex justify-end">
        <Button type="button" onClick={save} loading={pending}>Simpan Pengaturan</Button>
      </div>
    </Card>
  );
}
