"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import clsx from "clsx";
import { toEditorHtml } from "@/lib/rich-text";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeight?: number;
}

/* ── Toolbar button helper ── */
function ToolBtn({
  onClick,
  active,
  disabled,
  title,
  wide,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  /** true → lebar otomatis (untuk tombol berlabel teks, mis. operasi tabel). */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault(); // jangan blur editor
        onClick();
      }}
      disabled={disabled}
      title={title}
      className={clsx(
        "flex h-7 items-center justify-center rounded text-xs font-semibold transition-colors",
        wide ? "w-auto px-2" : "w-7",
        active
          ? "bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]"
          : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]",
        disabled && "pointer-events-none opacity-40"
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-0.5 h-5 w-px bg-[var(--color-border)]" />;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Ketik di sini...",
  disabled = false,
  minHeight = 180,
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
      }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      Table.configure({ resizable: false, HTMLAttributes: { class: "cbt-table" } }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    // Teks biasa berisi enter (hasil import) diubah dulu supaya enter tidak hilang saat diedit.
    content: toEditorHtml(value),
    editable: !disabled,
    onUpdate({ editor: ed }) {
      const html = ed.getHTML();
      // Kirim string kosong jika konten hanya paragraf kosong
      onChange(html === "<p></p>" ? "" : html);
    },
    editorProps: {
      attributes: {
        class: "prose-editor focus:outline-none",
        style: `min-height:${minHeight}px`,
        "data-placeholder": placeholder,
      },
    },
  });

  // Sync value dari luar (mis. saat edit data awal)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const normalized = value === "" ? "<p></p>" : toEditorHtml(value);
    if (current !== normalized) {
      editor.commands.setContent(normalized);
    }
  }, [value, editor]);

  // Sync disabled
  useEffect(() => {
    if (editor) editor.setEditable(!disabled);
  }, [disabled, editor]);

  if (!editor) return null;

  const can = editor.can().chain().focus();

  return (
    <div
      className={clsx(
        "overflow-hidden rounded-lg border bg-[var(--color-surface)] transition-colors",
        disabled
          ? "border-[var(--color-border)] opacity-60"
          : "border-[var(--color-border)] focus-within:border-[var(--color-accent-light)] focus-within:ring-1 focus-within:ring-[var(--color-accent-light)]/40"
      )}
    >
      {/* ── Toolbar ── */}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-[var(--color-border)] bg-[var(--color-surface-light)] px-2 py-1.5">
          {/* Format teks */}
          <ToolBtn
            title="Bold (Ctrl+B)"
            onClick={() => editor.chain().focus().toggleBold().run()}
            active={editor.isActive("bold")}
            disabled={!can.toggleBold().run()}
          >
            <strong>B</strong>
          </ToolBtn>
          <ToolBtn
            title="Italic (Ctrl+I)"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            active={editor.isActive("italic")}
            disabled={!can.toggleItalic().run()}
          >
            <em>I</em>
          </ToolBtn>
          <ToolBtn
            title="Underline (Ctrl+U)"
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            active={editor.isActive("underline")}
          >
            <span className="underline">U</span>
          </ToolBtn>
          <ToolBtn
            title="Strikethrough"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            active={editor.isActive("strike")}
            disabled={!can.toggleStrike().run()}
          >
            <s>S</s>
          </ToolBtn>
          <ToolBtn
            title="Subscript (x₂)"
            onClick={() => editor.chain().focus().toggleSubscript().run()}
            active={editor.isActive("subscript")}
          >
            <span>x<sub>2</sub></span>
          </ToolBtn>
          <ToolBtn
            title="Superscript (x²)"
            onClick={() => editor.chain().focus().toggleSuperscript().run()}
            active={editor.isActive("superscript")}
          >
            <span>x<sup>2</sup></span>
          </ToolBtn>

          <Divider />

          {/* Heading */}
          <ToolBtn
            title="Heading 1"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            active={editor.isActive("heading", { level: 1 })}
          >
            H1
          </ToolBtn>
          <ToolBtn
            title="Heading 2"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            active={editor.isActive("heading", { level: 2 })}
          >
            H2
          </ToolBtn>
          <ToolBtn
            title="Heading 3"
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            active={editor.isActive("heading", { level: 3 })}
          >
            H3
          </ToolBtn>

          <Divider />

          {/* List */}
          <ToolBtn
            title="Bullet list"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            active={editor.isActive("bulletList")}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 10.5a.75.75 0 0 1 .75-.75h7.5a.75.75 0 0 1 0 1.5h-7.5a.75.75 0 0 1-.75-.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>
          <ToolBtn
            title="Numbered list"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            active={editor.isActive("orderedList")}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M3 4a1 1 0 0 1 2 0v4a1 1 0 0 1-2 0V4Zm0 7a1 1 0 1 0 0 2h.01a1 1 0 1 0 0-2H3Zm2.5 0a.75.75 0 0 0 0 1.5h10a.75.75 0 0 0 0-1.5h-10Zm-2.5 4a1 1 0 1 0 0 2h.01a1 1 0 1 0 0-2H3Zm2.5 0a.75.75 0 0 0 0 1.5h10a.75.75 0 0 0 0-1.5h-10Zm-2.5-8a.75.75 0 0 0 0 1.5h10a.75.75 0 0 0 0-1.5h-10Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>
          <ToolBtn
            title="Blockquote"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            active={editor.isActive("blockquote")}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M4.5 2A1.5 1.5 0 0 0 3 3.5v13A1.5 1.5 0 0 0 4.5 18h11a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.12-4.122A1.5 1.5 0 0 0 11.378 2H4.5Zm4.75 6.75a.75.75 0 0 0-1.5 0v2.546l-.943-.943a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.06 0l2.25-2.25a.75.75 0 1 0-1.06-1.06l-.997.997V8.75Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>

          <Divider />

          {/* Align */}
          <ToolBtn
            title="Rata kiri"
            onClick={() => editor.chain().focus().setTextAlign("left").run()}
            active={editor.isActive({ textAlign: "left" })}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 5.5A.75.75 0 0 1 2.75 9.5h7.5a.75.75 0 0 1 0 1.5h-7.5A.75.75 0 0 1 2 10.25Zm0 5.5a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>
          <ToolBtn
            title="Rata tengah"
            onClick={() => editor.chain().focus().setTextAlign("center").run()}
            active={editor.isActive({ textAlign: "center" })}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm3 5.5A.75.75 0 0 1 5.75 9.5h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 5 10.25Zm-3 5.5a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>

          <Divider />

          {/* Warna teks */}
          <label
            title="Warna teks"
            className="flex h-7 cursor-pointer items-center gap-1 rounded px-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
          >
            <span>A</span>
            <input
              type="color"
              className="h-3 w-3 cursor-pointer rounded border-0 bg-transparent p-0"
              onInput={(e) =>
                editor.chain().focus().setColor((e.target as HTMLInputElement).value).run()
              }
            />
          </label>

          {/* Highlight */}
          <label
            title="Highlight"
            className="flex h-7 cursor-pointer items-center gap-1 rounded px-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 text-yellow-400">
              <path fillRule="evenodd" d="M3.5 2A1.5 1.5 0 0 0 2 3.5v13A1.5 1.5 0 0 0 3.5 18h13a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.12-4.122A1.5 1.5 0 0 0 11.378 2H3.5Zm6.5 5.75a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 0 1.5h-1a.75.75 0 0 1-.75-.75Zm-3 4.5a.75.75 0 0 1 .75-.75h7a.75.75 0 0 1 0 1.5h-7a.75.75 0 0 1-.75-.75Zm0 3a.75.75 0 0 1 .75-.75h4a.75.75 0 0 1 0 1.5h-4a.75.75 0 0 1-.75-.75Z" clipRule="evenodd" />
            </svg>
            <input
              type="color"
              defaultValue="#fef08a"
              className="h-3 w-3 cursor-pointer rounded border-0 bg-transparent p-0"
              onInput={(e) =>
                editor
                  .chain()
                  .focus()
                  .setHighlight({ color: (e.target as HTMLInputElement).value })
                  .run()
              }
            />
          </label>

          <Divider />

          {/* Tabel */}
          <ToolBtn
            title="Sisipkan tabel (3×3)"
            wide
            onClick={() =>
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
          >
            <span className="flex items-center gap-1">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                <path fillRule="evenodd" d="M3 4.5A1.5 1.5 0 0 1 4.5 3h11A1.5 1.5 0 0 1 17 4.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-11ZM4.5 8.5V11h3V8.5h-3Zm4.5 0V11h6.5V8.5H9Zm6.5-1.5V4.5H9V7h6.5ZM7.5 4.5h-3V7h3V4.5Zm-3 8V15.5h3V12.5h-3Zm4.5 0V15.5h6.5V12.5H9Z" clipRule="evenodd" />
              </svg>
              Tabel
            </span>
          </ToolBtn>
          <ToolBtn title="Tambah baris" wide onClick={() => editor.chain().focus().addRowAfter().run()} disabled={!editor.can().addRowAfter()}>
            +Baris
          </ToolBtn>
          <ToolBtn title="Hapus baris" wide onClick={() => editor.chain().focus().deleteRow().run()} disabled={!editor.can().deleteRow()}>
            −Baris
          </ToolBtn>
          <ToolBtn title="Tambah kolom" wide onClick={() => editor.chain().focus().addColumnAfter().run()} disabled={!editor.can().addColumnAfter()}>
            +Kolom
          </ToolBtn>
          <ToolBtn title="Hapus kolom" wide onClick={() => editor.chain().focus().deleteColumn().run()} disabled={!editor.can().deleteColumn()}>
            −Kolom
          </ToolBtn>
          <ToolBtn title="Jadikan/lepas baris header" wide onClick={() => editor.chain().focus().toggleHeaderRow().run()} disabled={!editor.can().toggleHeaderRow()}>
            Header
          </ToolBtn>
          <ToolBtn title="Hapus tabel" wide onClick={() => editor.chain().focus().deleteTable().run()} disabled={!editor.can().deleteTable()}>
            <span className="text-[var(--color-danger-fg)]">Hapus</span>
          </ToolBtn>

          <Divider />

          {/* Code & clear */}
          <ToolBtn
            title="Kode inline"
            onClick={() => editor.chain().focus().toggleCode().run()}
            active={editor.isActive("code")}
            disabled={!can.toggleCode().run()}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path fillRule="evenodd" d="M4.72 9.97a.75.75 0 0 1 0 1.06L2.03 13.72a.75.75 0 0 1-1.06-1.06L2.69 11 .97 9.28a.75.75 0 0 1 1.06-1.06l2.69 2.75ZM9.94 15.25a.75.75 0 0 1-.69.56L9.2 15.8l-.94-5.75a.75.75 0 0 1 1.48-.24l.94 5.75-.74-.06Zm5.34-5.22L13.56 12l1.72 1.72a.75.75 0 0 1-1.06 1.06l-2.69-2.75a.75.75 0 0 1 0-1.06l2.69-2.75a.75.75 0 1 1 1.06 1.06Z" clipRule="evenodd" />
            </svg>
          </ToolBtn>
          <ToolBtn
            title="Hapus semua format"
            onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
              <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
            </svg>
          </ToolBtn>
        </div>
      )}

      {/* ── Editor area ── */}
      <EditorContent
        editor={editor}
        className="px-4 py-3 text-sm text-[var(--color-text)] [&_.prose-editor]:leading-relaxed [&_.prose-editor_p]:my-1 [&_.prose-editor_h1]:my-2 [&_.prose-editor_h1]:text-xl [&_.prose-editor_h1]:font-bold [&_.prose-editor_h2]:my-2 [&_.prose-editor_h2]:text-lg [&_.prose-editor_h2]:font-bold [&_.prose-editor_h3]:my-1 [&_.prose-editor_h3]:text-base [&_.prose-editor_h3]:font-bold [&_.prose-editor_ul]:my-1 [&_.prose-editor_ul]:list-disc [&_.prose-editor_ul]:pl-5 [&_.prose-editor_ol]:my-1 [&_.prose-editor_ol]:list-decimal [&_.prose-editor_ol]:pl-5 [&_.prose-editor_li]:my-0.5 [&_.prose-editor_blockquote]:my-2 [&_.prose-editor_blockquote]:border-l-4 [&_.prose-editor_blockquote]:border-[var(--color-border)] [&_.prose-editor_blockquote]:pl-3 [&_.prose-editor_blockquote]:italic [&_.prose-editor_blockquote]:text-[var(--color-text-muted)] [&_.prose-editor_code]:rounded [&_.prose-editor_code]:bg-[var(--color-surface-hover)] [&_.prose-editor_code]:px-1 [&_.prose-editor_code]:font-mono [&_.prose-editor_code]:text-[var(--color-accent-fg)] [&_.prose-editor_p.is-empty:first-child::before]:pointer-events-none [&_.prose-editor_p.is-empty:first-child::before]:float-left [&_.prose-editor_p.is-empty:first-child::before]:h-0 [&_.prose-editor_p.is-empty:first-child::before]:text-[var(--color-text-muted)]/50 [&_.prose-editor_p.is-empty:first-child::before]:content-[attr(data-placeholder)]"
      />
    </div>
  );
}
