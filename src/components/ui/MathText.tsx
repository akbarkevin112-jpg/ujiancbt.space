import { renderMathToHtml } from "@/lib/render-math";

interface MathTextProps {
  text: string | null | undefined;
  /** true bila `text` sudah HTML (jangan escape bagian non-rumus). Default: teks polos. */
  html?: boolean;
  className?: string;
  as?: "span" | "div" | "p";
}

/**
 * Menampilkan teks yang boleh memuat rumus LaTeX (`$...$` / `$$...$$`), dirender
 * dengan KaTeX. Untuk teks polos (opsi, stimulus) maupun HTML (konten editor).
 */
export default function MathText({ text, html = false, className, as = "span" }: MathTextProps) {
  const Tag = as;
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: renderMathToHtml(text, !html) }} />;
}
