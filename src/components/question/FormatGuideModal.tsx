"use client";

import React, { useEffect } from "react";

interface FormatGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "word" | "pdf";
}

export default function FormatGuideModal({ isOpen, onClose, type }: FormatGuideModalProps) {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleEsc);
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-black/60 p-4 backdrop-blur-sm sm:p-0">
      <div 
        className="relative mx-auto w-full max-w-3xl rounded-2xl bg-[var(--color-surface)] p-6 shadow-2xl sm:my-8 sm:p-8"
        role="dialog"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-2 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
            <path fillRule="evenodd" d="M5.47 5.47a.75.75 0 0 1 1.06 0L12 10.94l5.47-5.47a.75.75 0 1 1 1.06 1.06L13.06 12l5.47 5.47a.75.75 0 1 1-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 0 1-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
          </svg>
        </button>

        <h2 className="mb-2 text-2xl font-bold">Panduan Format {type === "word" ? "Word (.docx)" : "PDF"}</h2>
        <p className="mb-6 text-sm text-[var(--color-text-muted)]">
          Pastikan dokumen Anda mematuhi struktur dan aturan berikut agar dapat dibaca oleh sistem dengan sempurna.
        </p>

        <div className="max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar space-y-6">
          
          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">1. Aturan Dasar</h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[var(--color-text-muted)]">
              {type === "word" ? (
                <>
                  <li>Format file wajib <strong>.docx</strong> (Microsoft Word). Format lama (.doc) tidak didukung.</li>
                  <li>Gunakan format soal sederhana secara berurutan: nomor, teks, opsi, kunci, bobot.</li>
                  <li>Jangan menggunakan struktur kompleks seperti Tabel atau <em>Equation Word</em> yang rumit.</li>
                  <li>Jangan membagi dokumen menjadi dua kolom.</li>
                  <li>Jangan menggunakan gambar sebagai teks soal pada MVP ini.</li>
                  <li>Kunci jawaban tidak boleh ditaruh di halaman terpisah; letakkan persis di bawah opsi.</li>
                </>
              ) : (
                <>
                  <li>PDF harus berupa <strong>teks digital</strong> (hasil export), bukan hasil scan kertas/foto.</li>
                  <li>Format soal harus sederhana dan menggunakan <strong>satu kolom</strong> saja (dilarang layout dua kolom).</li>
                  <li>Jangan menggunakan tabel kompleks, gambar sebagai teks soal, atau equation rumit.</li>
                  <li>Kunci jawaban harus ditulis jelas persis setelah kumpulan opsi.</li>
                  <li>Bobot poin boleh ditulis atau dikosongkan (sistem akan membagi sisa skor otomatis).</li>
                  <li><strong>Saran Penting:</strong> Jika PDF terus gagal terbaca rapi karena perbedaan cara *render* tiap aplikasi, sangat disarankan menggunakan format <strong>Word atau CSV</strong>.</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">2. Contoh Format Benar</h3>
            <div className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-4 font-mono text-sm">
              <p>1. Apa ibukota negara Indonesia?</p>
              <p>A. Jakarta</p>
              <p>B. Bandung</p>
              <p>C. Surabaya</p>
              <p>D. Nusantara</p>
              <p>Kunci: D</p>
              <p>Bobot: 10</p>
              <br />
              <p>2. Siapa presiden pertama Indonesia?</p>
              <p>A. Soekarno</p>
              <p>B. Soeharto</p>
              <p>C. Habibie</p>
              <p>Kunci: A</p>
            </div>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">3. Contoh Format Salah ❌</h3>
            <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-4 font-mono text-sm opacity-80">
              <p>No 1. (Penomoran harus `1.`, `1)`, atau `Nomor 1`)</p>
              <p>Apa ibukota negara Indonesia?</p>
              <br />
              <p>- Jakarta (Opsi harus A., B., C., dll)</p>
              <p>- Bandung</p>
              <br />
              <p>(Tidak ada Kunci Jawaban di bawah soal, dilarang dipisah di akhir file)</p>
            </div>
          </section>

        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 font-bold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            Mengerti & Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
