"use client";

export default function HighlighterExtension() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 text-3xl">
        🖍️
      </div>
      <h3 className="mb-2 text-sm font-bold text-[var(--color-text)]">Mode Penanda Teks</h3>
      <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
        Fitur penanda teks (highlighter) tidak tersedia secara terpisah di panel ini. 
        Untuk menandai teks, Anda dapat langsung melakukan blok (seleksi teks) pada area soal ujian jika didukung.
      </p>
      <div className="mt-6 rounded border border-yellow-200 bg-yellow-50 p-3 text-left">
        <p className="text-xs text-yellow-800">
          <strong>Tip:</strong> Pada formulir eksternal, Anda bisa menggunakan fitur bawaan browser (Ctrl+F) untuk mencari kata kunci spesifik.
        </p>
      </div>
    </div>
  );
}
