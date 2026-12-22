/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import Link from "next/link";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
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

  // Logo hanya dipakai bila paket mencakupnya; selain itu logo Ujian CBT.
  const shownLogo = profile.canUseLogo ? logoUrl : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Identitas sekolah</h2>
        <dl className="mt-3">
          <div className="flex justify-between gap-3 py-2.5 text-[15px]">
            <dt className="text-[var(--color-text-muted)]">Nama sekolah</dt>
            <dd className="min-w-0 text-right font-semibold">{profile.nama}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-[var(--color-border)] py-2.5 text-[15px]">
            <dt className="text-[var(--color-text-muted)]">Paket aktif</dt>
            <dd className="text-right">
              <Link href="/admin/langganan" className="font-medium hover:underline">
                {profile.planLabel}
              </Link>
            </dd>
          </div>
        </dl>

        <div className="mt-2 border-t border-[var(--color-border)] pt-4">
          <span className="block text-[15px] font-semibold">Logo sekolah</span>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-white">
              {logoUrl ? (
                <img src={logoUrl} alt={`Logo ${profile.nama}`} className="h-full w-full object-contain p-2" />
              ) : (
                <span className="px-2 text-center text-xs text-[var(--color-text-muted)]">Belum ada logo</span>
              )}
            </div>
            <div className="min-w-0 flex-[1_1_220px]">
              {profile.canUseLogo ? (
                <>
                  <input
                    ref={fileInput}
                    id="school_logo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                    className="hidden"
                    onChange={handleFile}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      icon={<Icon name="upload" size={15} />}
                      onClick={() => fileInput.current?.click()}
                      loading={uploading}
                      disabled={removing}
                    >
                      {logoUrl ? "Ganti logo" : "Unggah logo"}
                    </Button>
                    {logoUrl && (
                      <Button type="button" variant="secondary" size="sm" onClick={handleRemove} loading={removing} disabled={uploading}>
                        Hapus
                      </Button>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                    PNG, JPG, WEBP, GIF, atau BMP, paling besar 2 MB. Paling bagus persegi dengan latar transparan. Tersimpan
                    begitu diunggah.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[15px] text-[var(--color-text-muted)]">Logo sekolah tersedia di paket Pro.</p>
                  <Link
                    href="/admin/langganan"
                    className="mt-1 inline-block text-sm font-semibold text-[var(--color-primary-light)] hover:underline"
                  >
                    Lihat paket
                  </Link>
                  {logoUrl && (
                    <div className="mt-2">
                      <Button type="button" variant="secondary" size="sm" onClick={handleRemove} loading={removing}>
                        Hapus logo tersimpan
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Pratinjau</h2>
        <p className="mt-0.5 text-[15px] text-[var(--color-text-muted)]">Begini nama dan logo tampil di aplikasi.</p>

        <p className="mt-4 text-sm font-semibold text-[var(--color-text-muted)]">Di menu aplikasi</p>
        <div className="mt-2 flex items-center gap-2.5 rounded-[var(--radius-md)] bg-[var(--color-nav)] px-3.5 py-3">
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-white">
            <img src={shownLogo ?? "/logo-mark.png"} alt="" className="h-7 w-7 object-contain" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold leading-tight text-white">{profile.nama}</span>
            <span className="block text-[13px] text-[var(--color-nav-soft)]">ujiancbt.space</span>
          </span>
        </div>

        <p className="mt-4 text-sm font-semibold text-[var(--color-text-muted)]">Di layar ujian siswa</p>
        <div className="mt-2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[#0f172a] text-white">
          <div className="flex h-12 items-center justify-between gap-3 border-b border-white/10 px-3.5">
            <span className="flex min-w-0 items-center gap-2.5">
              {shownLogo ? (
                <img src={shownLogo} alt="" className="h-8 w-8 shrink-0 object-contain" />
              ) : (
                <img src="/logo-mark.png" alt="" className="h-8 w-auto shrink-0 object-contain brightness-0 invert" />
              )}
              <span className="truncate text-sm font-bold">Sejarah Indonesia</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="font-mono text-sm tabular-nums text-white/80">01:24:10</span>
              <span className="rounded-[6px] bg-[var(--color-primary)] px-2.5 py-1 text-xs font-semibold">Kumpulkan</span>
            </span>
          </div>
          <div className="space-y-2 p-3.5" aria-hidden="true">
            <span className="block h-2.5 w-3/4 rounded bg-white/15" />
            <span className="block h-2.5 w-1/2 rounded bg-white/10" />
          </div>
        </div>
        {!profile.canUseLogo && (
          <p className="mt-3 text-sm text-[var(--color-text-muted)]">Tanpa paket Pro, logo Ujian CBT yang tampil.</p>
        )}
      </section>
    </div>
  );
}
