"use client";

import { useState } from "react";

export default function DictionaryExtension({ title, lang }: { title: string, lang: string }) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    setLoading(true);
    setResult(null);
    
    // Mock API delay
    setTimeout(() => {
      setLoading(false);
      if (query.toLowerCase() === "sekolah") {
        setResult(lang === "id" ? "Bangunan atau lembaga untuk belajar dan mengajar serta tempat menerima dan memberi pelajaran." : "School: an institution for educating children.");
      } else if (query.toLowerCase() === "ujian") {
        setResult(lang === "id" ? "Sesuatu yang dipakai untuk menguji mutu (kepandaian, kemampuan, hasil belajar, dan sebagainya)." : "Exam/Test: a formal test of a person's knowledge or proficiency in a subject or skill.");
      } else {
        setResult("Kata tidak ditemukan dalam basis data offline. Pastikan ejaan benar.");
      }
    }, 800);
  };

  return (
    <div className="flex h-full w-full flex-col p-2">
      <h3 className="text-sm font-bold text-[var(--color-text)] mb-3 text-center">{title}</h3>
      <form onSubmit={handleSearch} className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Cari kata..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary-light)]"
        />
        <button
          type="submit"
          className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white transition-all hover:bg-[var(--color-primary-light)] active:scale-95 disabled:opacity-50"
          disabled={loading || !query.trim()}
        >
          Cari
        </button>
      </form>
      
      <div className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 overflow-y-auto">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent"></div>
          </div>
        ) : result ? (
          <div>
            <h4 className="font-bold text-[var(--color-primary)] mb-2 capitalize">{query}</h4>
            <p className="text-sm text-[var(--color-text)] leading-relaxed">{result}</p>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-sm text-[var(--color-text-muted)] italic">
            Masukkan kata di kolom pencarian.
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        *Menggunakan basis data luring (offline) terbatas.
      </p>
    </div>
  );
}
