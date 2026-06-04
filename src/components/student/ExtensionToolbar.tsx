"use client";

import { useMemo, useState } from "react";
import { AVAILABLE_EXTENSIONS, EXTENSION_CATEGORIES } from "@/lib/extensions";

interface ExtensionToolbarProps {
  allowedExtensionIds: string[];
  openExtensionIds: string[];
  onToggleExtension: (id: string) => void;
}

export default function ExtensionToolbar({
  allowedExtensionIds,
  openExtensionIds,
  onToggleExtension,
}: ExtensionToolbarProps) {
  const [search, setSearch] = useState("");

  const allowed = useMemo(
    () => AVAILABLE_EXTENSIONS.filter((ext) => allowedExtensionIds.includes(ext.id)),
    [allowedExtensionIds]
  );

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? allowed.filter(
          (e) => e.label.toLowerCase().includes(q) || e.description.toLowerCase().includes(q)
        )
      : allowed;
    return EXTENSION_CATEGORIES.map((cat) => ({
      cat,
      items: filtered.filter((e) => e.category === cat.id),
    })).filter((g) => g.items.length > 0);
  }, [allowed, search]);

  if (allowed.length === 0) return null;

  return (
    <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3 lg:p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-[var(--color-primary-light)]">
          <path fillRule="evenodd" d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401Z" clipRule="evenodd" />
        </svg>
        Alat Bantu Ujian
      </h3>

      {allowed.length > 6 && (
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari alat bantu..."
          className="mb-3 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)]"
        />
      )}

      <div className="space-y-3">
        {groups.map(({ cat, items }) => (
          <div key={cat.id}>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
              {cat.label}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {items.map((ext) => {
                const isOpen = openExtensionIds.includes(ext.id);
                return (
                  <button
                    key={ext.id}
                    onClick={() => onToggleExtension(ext.id)}
                    title={ext.description}
                    className={`flex items-center gap-2 rounded-lg border p-2 text-left transition-all active:scale-95 ${
                      isOpen
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                    }`}
                  >
                    <span className="shrink-0 text-base leading-none">{ext.icon}</span>
                    <span className="truncate text-xs font-semibold">{ext.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {groups.length === 0 && (
          <p className="py-2 text-center text-xs text-[var(--color-text-muted)]">
            Tidak ada alat yang cocok.
          </p>
        )}
      </div>
    </div>
  );
}
