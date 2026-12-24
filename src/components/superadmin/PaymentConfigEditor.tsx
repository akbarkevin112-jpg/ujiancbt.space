"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_PAYMENT_CONFIG,
  waDigits,
  type PaymentConfig,
  type BankAccount,
  type EwalletAccount,
} from "@/lib/payment-config";
import { updatePaymentConfig } from "@/app/actions/payment-config";

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1 block text-[11px] font-medium text-[var(--color-text-muted)]">{children}</span>;
}

export default function PaymentConfigEditor({ initial }: { initial: PaymentConfig }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cfg, setCfg] = useState<PaymentConfig>(initial);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (p: Partial<PaymentConfig>) => setCfg((c) => ({ ...c, ...p }));
  const patchBank = (i: number, p: Partial<BankAccount>) =>
    setCfg((c) => ({ ...c, banks: c.banks.map((b, idx) => (idx === i ? { ...b, ...p } : b)) }));
  const patchEwallet = (i: number, p: Partial<EwalletAccount>) =>
    setCfg((c) => ({ ...c, ewallets: c.ewallets.map((e, idx) => (idx === i ? { ...e, ...p } : e)) }));

  const addBank = () => patch({ banks: [...cfg.banks, { bank: "", accountNumber: "", accountName: "" }] });
  const removeBank = (i: number) => patch({ banks: cfg.banks.filter((_, idx) => idx !== i) });
  const addEwallet = () => patch({ ewallets: [...cfg.ewallets, { provider: "", number: "", name: "" }] });
  const removeEwallet = (i: number) => patch({ ewallets: cfg.ewallets.filter((_, idx) => idx !== i) });

  const onPickQris = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Gagal mengunggah QRIS.");
        return;
      }
      patch({ qrisImageUrl: data.url });
    } catch {
      toast.error("Gagal mengunggah QRIS.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = () =>
    startTransition(async () => {
      const res = await updatePaymentConfig(cfg);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Konfigurasi pembayaran disimpan.");
      router.refresh();
    });

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Pembayaran Manual &amp; WhatsApp</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Rekening, QRIS, e-wallet, dan nomor WhatsApp yang ditampilkan ke sekolah saat mengajukan langganan.
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => { setCfg(DEFAULT_PAYMENT_CONFIG); toast.info("Dikembalikan ke default (belum disimpan)."); }}>
          Kembalikan default
        </Button>
      </div>

      {/* WhatsApp + instruksi */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <FieldLabel>Nomor WhatsApp (format 62…)</FieldLabel>
          <Input
            inputMode="numeric"
            value={cfg.whatsappNumber}
            onChange={(e) => patch({ whatsappNumber: waDigits(e.target.value) })}
            placeholder="6287718003215"
          />
        </label>
      </div>
      <label className="block">
        <FieldLabel>Instruksi pembayaran</FieldLabel>
        <textarea
          value={cfg.instructions}
          onChange={(e) => patch({ instructions: e.target.value })}
          rows={3}
          className="w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:outline-none"
        />
      </label>

      {/* Rekening bank */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Rekening Bank</h3>
          <Button type="button" size="sm" variant="ghost" onClick={addBank}>+ Tambah bank</Button>
        </div>
        {cfg.banks.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">Belum ada rekening bank.</p>}
        {cfg.banks.map((b, i) => (
          <div key={i} className="grid items-end gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 sm:grid-cols-[1fr_1.2fr_1.3fr_auto]">
            <label className="block"><FieldLabel>Bank</FieldLabel><Input value={b.bank} onChange={(e) => patchBank(i, { bank: e.target.value })} placeholder="BCA" /></label>
            <label className="block"><FieldLabel>No. rekening / VA</FieldLabel><Input value={b.accountNumber} onChange={(e) => patchBank(i, { accountNumber: e.target.value })} placeholder="1234567890" /></label>
            <label className="block"><FieldLabel>Atas nama</FieldLabel><Input value={b.accountName} onChange={(e) => patchBank(i, { accountName: e.target.value })} placeholder="Nama pemilik" /></label>
            <Button type="button" size="sm" variant="ghost" className="!text-[var(--color-danger-fg)]" onClick={() => removeBank(i)}>Hapus</Button>
          </div>
        ))}
      </section>

      {/* QRIS */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">QRIS</h3>
        <div className="flex flex-wrap items-center gap-4">
          {cfg.qrisImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cfg.qrisImageUrl} alt="QRIS" className="h-28 w-28 rounded-[var(--radius-md)] border border-[var(--color-border)] object-contain" />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)]">Belum ada QRIS</div>
          )}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
                {cfg.qrisImageUrl ? "Ganti QRIS" : "Unggah QRIS"}
              </Button>
              {cfg.qrisImageUrl && (
                <Button type="button" variant="ghost" size="sm" className="!text-[var(--color-danger-fg)]" onClick={() => patch({ qrisImageUrl: "" })}>Hapus</Button>
              )}
            </div>
            <Input value={cfg.qrisImageUrl} onChange={(e) => patch({ qrisImageUrl: e.target.value })} placeholder="atau tempel URL gambar QRIS" />
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => void onPickQris(e.target.files?.[0])}
            />
          </div>
        </div>
      </section>

      {/* E-wallet */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">E-wallet</h3>
          <Button type="button" size="sm" variant="ghost" onClick={addEwallet}>+ Tambah e-wallet</Button>
        </div>
        {cfg.ewallets.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">Belum ada e-wallet.</p>}
        {cfg.ewallets.map((w, i) => (
          <div key={i} className="grid items-end gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3 sm:grid-cols-[1fr_1.2fr_1.3fr_auto]">
            <label className="block"><FieldLabel>Provider</FieldLabel><Input value={w.provider} onChange={(e) => patchEwallet(i, { provider: e.target.value })} placeholder="DANA" /></label>
            <label className="block"><FieldLabel>Nomor</FieldLabel><Input value={w.number} onChange={(e) => patchEwallet(i, { number: e.target.value })} placeholder="0877…" /></label>
            <label className="block"><FieldLabel>Atas nama</FieldLabel><Input value={w.name} onChange={(e) => patchEwallet(i, { name: e.target.value })} placeholder="Nama pemilik" /></label>
            <Button type="button" size="sm" variant="ghost" className="!text-[var(--color-danger-fg)]" onClick={() => removeEwallet(i)}>Hapus</Button>
          </div>
        ))}
      </section>

      <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
        <Button type="button" onClick={save} loading={pending}>Simpan</Button>
      </div>
    </Card>
  );
}
