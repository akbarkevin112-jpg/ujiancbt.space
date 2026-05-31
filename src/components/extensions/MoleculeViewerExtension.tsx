"use client";

export default function MoleculeViewerExtension() {
  return (
    <div className="flex h-full w-full flex-col p-1">
      <div className="flex-1 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white relative min-h-[300px]">
        <iframe
          src="https://molview.org/?cid=2244"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          className="absolute inset-0"
        />
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        Didukung oleh MolView (Aspirin)
      </p>
    </div>
  );
}
