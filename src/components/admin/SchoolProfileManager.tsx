/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { updateSchoolLogo, type SchoolProfile } from "@/app/actions/school";
import { SCHOOL_BRAND_CHANGED } from "@/components/layout/SchoolBrand";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export default function SchoolProfileManager({ profile }: { profile: SchoolProfile }) {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [logoUrl, setLogoUrl] = useState(profile.logoUrl);
  const [uploading, setUploading] = useState(false);
  const [removing, startRemove] = useTransition();

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      toast.error("Ukuran logo maksimal 2 MB.");
      return;
    }

    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload/image", { method: "POST", body });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) {
        toast.error(result.error ?? "Gagal mengunggah logo.");
        return;
      }
      const saved = await updateSchoolLogo(result.url);
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      setLogoUrl(result.url);
      window.dispatchEvent(new Event(SCHOOL_BRAND_CHANGED));
      toast.success("Logo sekolah tersimpan.");
    } catch {
      toast.error("Gagal mengunggah logo. Periksa koneksi lalu coba lagi.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () =>
    startRemove(async () => {
      const saved = await updateSchoolLogo(null);
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      setLogoUrl(null);
      window.dispatchEvent(new Event(SCHOOL_BRAND_CHANGED));
      toast.success("Logo sekolah dihapus.");
    });

  return (
    <div className="space-y-6">
      <Card>
        <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Nama Sekolah</p>
        <p className="mt-1 text-lg font-bold">{profile.nama}</p>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">Paket aktif: {profile.planLabel}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Logo Sekolah</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">Tampil di menu aplikasi dan di layar ujian siswa.</p>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            {logoUrl ? (
              <img src={logoUrl} alt={`Logo ${profile.nama}`} className="h-full w-full object-contain p-2" />
            ) : (
              <span className="text-xs text-[var(--color-text-muted)]">Belum ada logo</span>
            )}
          </div>

          <div className="space-y-2">
            {profile.canUseLogo ? (
              <>
                <input ref={fileInput} id="school_logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="hidden" onChange={handleFile} />
                <Button type="button" onClick={() => fileInput.current?.click()} loading={uploading}>
                  {logoUrl ? "Ganti Logo" : "Unggah Logo"}
                </Button>
                <p className="text-xs text-[var(--color-text-muted)]">PNG, JPG, WEBP, GIF, atau BMP, maksimal 2 MB. Paling bagus berbentuk persegi dengan latar transparan.</p>
              </>
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">
                Logo sekolah tersedia di paket Pro.{" "}
                <Link href="/admin/langganan" className="font-semibold text-[var(--color-accent-fg)] hover:underline">
                  Lihat paket
                </Link>
              </p>
            )}
            {logoUrl && (
              <Button type="button" variant="secondary" size="sm" onClick={handleRemove} loading={removing} disabled={uploading}>
                Hapus Logo
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
