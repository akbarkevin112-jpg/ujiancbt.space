"use client";

import { useState } from "react";

export default function ScratchpadExtension() {
  const [text, setText] = useState("");

  return (
    <div className="flex h-full w-full flex-col p-1">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ketik coret-coretan di sini..."
        className="w-full flex-1 resize-none bg-[var(--color-surface)] text-[var(--color-text)] p-3 outline-none focus:ring-2 focus:ring-[var(--color-primary-light)] focus:border-transparent rounded-lg border border-[var(--color-border)] shadow-inner font-mono text-sm"
        style={{ minHeight: "150px" }}
      />
      <div className="mt-2 flex justify-between items-center px-1">
        <span className="text-xs text-[var(--color-text-muted)]">
          {text.length} karakter
        </span>
        <button
          onClick={() => setText("")}
          className="text-xs text-red-500 hover:text-red-600 font-semibold"
        >
          Bersihkan
        </button>
      </div>
    </div>
  );
}
