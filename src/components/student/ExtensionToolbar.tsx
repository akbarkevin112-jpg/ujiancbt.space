"use client";

import { AVAILABLE_EXTENSIONS } from "@/lib/extensions";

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
  if (allowedExtensionIds.length === 0) return null;

  // Render buttons for allowed extensions
  const allowedExts = AVAILABLE_EXTENSIONS.filter((ext) =>
    allowedExtensionIds.includes(ext.id)
  );

  return (
    <div className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-3 lg:p-4">
      <h3 className="mb-3 text-sm font-bold flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-[var(--color-primary-light)]">
          <path fillRule="evenodd" d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637 3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382-1.831-4.401Z" clipRule="evenodd" />
        </svg>
        Alat Bantu Ujian
      </h3>
      <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-4 gap-2">
        {allowedExts.map((ext) => {
          const isOpen = openExtensionIds.includes(ext.id);
          return (
            <button
              key={ext.id}
              onClick={() => onToggleExtension(ext.id)}
              title={ext.label}
              className={`flex h-10 w-full items-center justify-center rounded-lg border text-lg transition-all hover:scale-105 active:scale-95 ${
                isOpen
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)] shadow-[0_0_10px_rgba(var(--color-primary-rgb),0.2)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
              }`}
            >
              {ext.icon}
            </button>
          );
        })}
      </div>
    </div>
  );
}
