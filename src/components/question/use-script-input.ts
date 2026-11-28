"use client";

import { useCallback, useMemo, useRef, type ClipboardEvent, type FocusEvent, type KeyboardEvent } from "react";
import { toggleScript } from "@/lib/importers/sup-sub";
import { htmlToScriptText } from "@/lib/sup-sub-paste";

export type ScriptKind = "sup" | "sub";

export interface ScriptInputProps {
  onFocus: (event: FocusEvent<HTMLInputElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Ganti teks terpilih di <input> terkontrol React. `insertText` menjaga riwayat
 * Undo (Ctrl+Z) dan memicu onChange; bila tak didukung, pakai setter nilai asli.
 */
function replaceSelection(el: HTMLInputElement, start: number, end: number, text: string) {
  el.focus();
  el.setSelectionRange(start, end);
  const ok = typeof document.execCommand === "function" && document.execCommand("insertText", false, text);
  if (!ok || el.value.slice(start, start + text.length) !== text) {
    const next = el.value.slice(0, start) + text + el.value.slice(end);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

/**
 * Pangkat & indeks untuk kolom opsi (input teks polos):
 * - blok teks lalu tombol x² / x₂, atau Ctrl+Shift+= / Ctrl+= seperti di Word;
 * - tempel dari Word/Google Docs: pangkat/indeks ikut terbawa (10²², H₂O).
 */
export function useScriptInput() {
  const lastInput = useRef<HTMLInputElement | null>(null);

  /** true bila ada teks terpilih yang diubah; false bila belum ada yang diblok. */
  const apply = useCallback((kind: ScriptKind, target?: HTMLInputElement | null): boolean => {
    const el = target ?? lastInput.current;
    if (!el || !el.isConnected) return false;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (start === end) return false;
    const converted = toggleScript(el.value.slice(start, end), kind);
    replaceSelection(el, start, end, converted);
    el.setSelectionRange(start, start + converted.length);
    return true;
  }, []);

  const inputProps = useMemo<ScriptInputProps>(
    () => ({
      onFocus: (event) => {
        lastInput.current = event.currentTarget;
      },
      onPaste: (event) => {
        const text = htmlToScriptText(event.clipboardData.getData("text/html"));
        if (text === null) return; // tempel biasa
        event.preventDefault();
        const el = event.currentTarget;
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? start;
        replaceSelection(el, start, end, text);
        el.setSelectionRange(start + text.length, start + text.length);
      },
      onKeyDown: (event) => {
        // Pintasan Word: Ctrl+Shift+= (Ctrl++) pangkat, Ctrl+= indeks.
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        const equalKey = event.code === "Equal" || event.key === "=";
        const kind: ScriptKind | null =
          event.key === "+" || (equalKey && event.shiftKey) ? "sup" : equalKey ? "sub" : null;
        if (!kind) return;
        event.preventDefault(); // juga mencegah zoom browser
        apply(kind, event.currentTarget);
      },
    }),
    [apply]
  );

  return { inputProps, apply };
}
