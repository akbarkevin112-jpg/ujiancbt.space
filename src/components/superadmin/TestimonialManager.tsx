"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import Modal from "@/components/ui/modal";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { FormField, Input, Textarea, Select } from "@/components/ui/form-field";
import { useToast } from "@/components/ui/toast";
import {
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  setTestimonialPublished,
  moveTestimonial,
  type Testimonial,
} from "@/app/actions/testimonials";

interface FormState {
  school_name: string;
  author_name: string;
  author_role: string;
  quote: string;
  logo_url: string | null;
  rating: number | null;
  published: boolean;
}

const EMPTY: FormState = {
  school_name: "",
  author_name: "",
  author_role: "",
  quote: "",
  logo_url: null,
  rating: null,
  published: false,
};

function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (w.length === 0) return "?";
  if (w.length === 1) return w[0].slice(0, 2).toUpperCase();
  return (w[0][0] + w[w.length - 1][0]).toUpperCase();
}

function Logo({ url, name, size = "h-10 w-10" }: { url: string | null; name: string; size?: string }) {
  if (url) {
    return <img src={url} alt={name} className={`${size} shrink-0 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white object-contain p-0.5`} />;
  }
  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-accent-bg)] text-xs font-bold text-[var(--color-accent-fg)]`}>
      {initials(name || "?")}
    </span>
  );
}

export default function TestimonialManager({ initial }: { initial: Testimonial[] }) {
  const toast = useToast();
  const [items, setItems] = useState<Testimonial[]>(initial);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Testimonial | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY);
    setModalOpen(true);
  }

  function openEdit(t: Testimonial) {
    setEditingId(t.id);
    setForm({
      school_name: t.school_name,
      author_name: t.author_name ?? "",
      author_role: t.author_role ?? "",
      quote: t.quote,
      logo_url: t.logo_url,
      rating: t.rating,
      published: t.published,
    });
    setModalOpen(true);
  }

  async function handleUpload(file: File) {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 2MB.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/image", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Gagal mengunggah logo.");
        return;
      }
      setForm((f) => ({ ...f, logo_url: data.url! }));
    } catch {
      toast.error("Gagal mengunggah logo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSave() {
    if (form.school_name.trim().length < 2) {
      toast.error("Nama sekolah minimal 2 karakter.");
      return;
    }
    if (form.quote.trim().length < 10) {
      toast.error("Testimoni minimal 10 karakter.");
      return;
    }
    setSaving(true);
    const payload = {
      school_name: form.school_name,
      author_name: form.author_name,
      author_role: form.author_role,
      quote: form.quote,
      logo_url: form.logo_url,
      rating: form.rating,
      published: form.published,
    };
    const res = editingId ? await updateTestimonial(editingId, payload) : await createTestimonial(payload);
    setSaving(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    if (editingId) {
      setItems((prev) => prev.map((t) => (t.id === editingId ? { ...t, ...normalizeForState(payload) } : t)));
      toast.success("Testimoni diperbarui.");
    } else {
      const id = (res as { id?: string }).id ?? `tmp-${Date.now()}`;
      setItems((prev) => [...prev, { id, sort_order: prev.length, created_at: new Date().toISOString(), ...normalizeForState(payload) }]);
      toast.success("Testimoni ditambahkan.");
    }
    setModalOpen(false);
  }

  async function togglePublish(t: Testimonial) {
    setBusy(t.id);
    const res = await setTestimonialPublished(t.id, !t.published);
    setBusy(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, published: !x.published } : x)));
    toast.success(!t.published ? "Testimoni ditampilkan di landing." : "Testimoni disembunyikan.");
  }

  async function move(t: Testimonial, direction: "up" | "down") {
    const i = items.findIndex((x) => x.id === t.id);
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= items.length) return;
    setBusy(t.id);
    const res = await moveTestimonial(t.id, direction);
    setBusy(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setItems((prev) => {
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    const res = await deleteTestimonial(pendingDelete.id);
    setDeleting(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      setItems((prev) => prev.filter((t) => t.id !== pendingDelete.id));
      toast.success("Testimoni dihapus.");
    }
    setPendingDelete(null);
  }

  const publishedCount = items.filter((t) => t.published).length;

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-bold">Testimoni Landing Page</h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-text-muted)]">
            Kelola testimoni yang tampil di halaman depan. Hanya yang berstatus <strong>Tampil</strong> yang dilihat publik.
            {items.length > 0 && ` ${publishedCount}/${items.length} tampil.`}
          </p>
        </div>
        <Button className="shrink-0" onClick={openCreate}>+ Tambah Testimoni</Button>
      </div>

      {items.length === 0 ? (
        <p className="mt-6 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] px-4 py-8 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada testimoni. Tambahkan satu untuk menampilkannya di landing page.
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {items.map((t, idx) => (
            <div key={t.id} className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <Logo url={t.logo_url} name={t.school_name} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{t.school_name}</p>
                  <Badge variant={t.published ? "success" : "neutral"} dot>
                    {t.published ? "Tampil" : "Draft"}
                  </Badge>
                  {t.rating ? <span className="text-xs text-[var(--color-warning-fg)]">{"★".repeat(t.rating)}</span> : null}
                </div>
                {(t.author_name || t.author_role) && (
                  <p className="text-xs text-[var(--color-text-muted)]">{[t.author_name, t.author_role].filter(Boolean).join(" · ")}</p>
                )}
                <p className="mt-1 line-clamp-2 text-sm text-[var(--color-text-muted)]">“{t.quote}”</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="flex items-center gap-0.5">
                  <button
                    aria-label="Naikkan urutan"
                    disabled={idx === 0 || busy === t.id}
                    onClick={() => move(t, "up")}
                    className="rounded-md px-1.5 py-0.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)] disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    aria-label="Turunkan urutan"
                    disabled={idx === items.length - 1 || busy === t.id}
                    onClick={() => move(t, "down")}
                    className="rounded-md px-1.5 py-0.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)] disabled:opacity-30"
                  >
                    ↓
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="secondary" size="sm" loading={busy === t.id} onClick={() => togglePublish(t)}>
                    {t.published ? "Sembunyikan" : "Tampilkan"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(t)}>Edit</Button>
                  <Button variant="ghost" size="sm" className="!text-[var(--color-danger-fg)]" onClick={() => setPendingDelete(t)}>Hapus</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Form modal */}
      <Modal
        open={modalOpen}
        onClose={saving ? () => {} : () => setModalOpen(false)}
        dismissible={!saving}
        size="lg"
        title={editingId ? "Edit Testimoni" : "Tambah Testimoni"}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)} disabled={saving}>Batal</Button>
            <Button size="sm" loading={saving} onClick={handleSave}>{editingId ? "Simpan" : "Tambah"}</Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="space-y-4"
        >
          {/* Logo sekolah */}
          <div className="flex items-center gap-4">
            <Logo url={form.logo_url} name={form.school_name} size="h-16 w-16" />
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
                  {form.logo_url ? "Ganti logo" : "Unggah logo"}
                </Button>
                {form.logo_url && (
                  <Button type="button" variant="ghost" size="sm" className="!text-[var(--color-danger-fg)]" onClick={() => setForm((f) => ({ ...f, logo_url: null }))}>
                    Hapus
                  </Button>
                )}
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">Logo/foto sekolah. PNG/JPG, maks 2MB. Kosong = pakai inisial.</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                }}
              />
            </div>
          </div>

          <FormField label="Nama sekolah" id="t-school" required>
            <Input id="t-school" value={form.school_name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, school_name: e.target.value }))} placeholder="mis. SMAN 1 Bandung" />
          </FormField>

          <FormField label="Testimoni" id="t-quote" required hint={`${form.quote.length}/600 karakter`}>
            <Textarea id="t-quote" rows={4} maxLength={600} value={form.quote} onChange={(e) => setForm((f) => ({ ...f, quote: e.target.value }))} placeholder="Apa yang sekolah ini rasakan setelah memakai Ujian CBT…" />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Nama narasumber" id="t-author" hint="Opsional">
              <Input id="t-author" value={form.author_name} maxLength={100} onChange={(e) => setForm((f) => ({ ...f, author_name: e.target.value }))} placeholder="mis. Budi Santoso" />
            </FormField>
            <FormField label="Jabatan" id="t-role" hint="Opsional">
              <Input id="t-role" value={form.author_role} maxLength={80} onChange={(e) => setForm((f) => ({ ...f, author_role: e.target.value }))} placeholder="mis. Kepala Sekolah" />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Rating" id="t-rating" hint="Opsional">
              <Select id="t-rating" value={form.rating ?? ""} onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">Tanpa rating</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{"★".repeat(n)} ({n})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Status tampil" id="t-pub">
              <label className="flex items-center gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm">
                <input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} className="h-4 w-4 accent-[var(--color-accent)]" />
                <span>Tampilkan di landing page</span>
              </label>
            </FormField>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus testimoni ini?"
        description={pendingDelete ? `Testimoni dari "${pendingDelete.school_name}" akan dihapus permanen.` : ""}
        confirmLabel="Ya, Hapus"
        tone="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </Card>
  );
}

/** Bersihkan payload form jadi bentuk Testimonial (untuk update state lokal). */
function normalizeForState(p: {
  school_name: string;
  author_name: string;
  author_role: string;
  quote: string;
  logo_url: string | null;
  rating: number | null;
  published: boolean;
}): Omit<Testimonial, "id" | "sort_order" | "created_at"> {
  return {
    school_name: p.school_name.trim(),
    author_name: p.author_name.trim() || null,
    author_role: p.author_role.trim() || null,
    quote: p.quote.trim(),
    logo_url: p.logo_url,
    rating: p.rating,
    published: p.published,
  };
}
