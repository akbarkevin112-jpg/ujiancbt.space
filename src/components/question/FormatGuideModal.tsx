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
                  <li>Tulis berurutan: nomor, teks soal, opsi, lalu kunci. Satu kolom saja (jangan dua kolom).</li>
                  <li>Penomoran: ketik <code>1.</code>/<code>A.</code> manual <strong>atau pakai penomoran otomatis Word</strong> (bullet/numbering) — keduanya terbaca.</li>
                  <li><strong>Kunci jawaban fleksибel</strong>: tulis <code>Kunci: B</code> di bawah opsi, <strong>cetak tebal (bold)</strong> opsi yang benar, atau buat blok <strong>KUNCI JAWABAN</strong> di akhir dokumen (mis. <code>1. b</code>, <code>2. e</code>).</li>
                  <li><strong>Jenis soal terdeteksi otomatis</strong>. Untuk memaksa, tambahkan baris <code>Tipe: ...</code> di bawah soal.</li>
                  <li><strong>Gambar didukung!</strong> Tempel langsung gambar di dokumen (lihat bagian Gambar di bawah).</li>
                  <li>Hindari tabel/equation rumit. Kunci diletakkan persis di bawah opsi, bukan halaman terpisah.</li>
                </>
              ) : (
                <>
                  <li>PDF harus berupa <strong>teks digital</strong> (hasil export), bukan hasil scan/foto.</li>
                  <li>Gunakan <strong>satu kolom</strong> saja. Penomoran <code>1.</code>/<code>1)</code>, opsi <code>A.</code>, <code>B.</code>, dst.</li>
                  <li><strong>Jenis soal terdeteksi otomatis</strong>; bisa dipaksa dengan baris <code>Tipe: ...</code>.</li>
                  <li><strong>Gambar tidak didukung di PDF.</strong> Jika butuh gambar, gunakan <strong>Word (.docx)</strong>.</li>
                  <li>Bobot boleh ditulis (<code>Bobot: 20</code>) atau dikosongkan (dibagi rata otomatis).</li>
                </>
              )}
            </ul>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">2. Penanda Opsional</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--color-text-muted)]">
              <li><code>Tipe:</code> pg / ganda kompleks / essay / benar salah / isian / menjodohkan</li>
              <li><code>Kunci:</code> satu huruf (PG/BS) atau jamak untuk ganda kompleks, mis. <code>Kunci: A, C</code></li>
              <li><code>Jawaban:</code> untuk isian singkat, alternatif dipisah <code>|</code>, mis. <code>Jawaban: Bandung | Kota Bandung</code></li>
              <li><code>Pasangan:</code> untuk menjodohkan, tiap baris <code>Kiri = Kanan</code></li>
              <li><code>Bobot:</code> poin soal (opsional)</li>
            </ul>
          </section>

          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">3. Contoh Tiap Jenis</h3>
            <div className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-4 font-mono text-xs leading-5 space-y-3">
              <div>
                <p>1. Ibukota Indonesia?</p>
                <p>A. Jakarta</p>
                <p>B. Bandung</p>
                <p>Kunci: A</p>
              </div>
              <div>
                <p>2. Pilih bilangan genap.</p>
                <p>A. 2 &nbsp; B. 3 &nbsp; C. 4</p>
                <p>Kunci: A, C &nbsp;<span className="opacity-70">(otomatis ganda kompleks)</span></p>
              </div>
              <div>
                <p>3. Bumi berbentuk bulat.</p>
                <p>A. Benar</p>
                <p>B. Salah</p>
                <p>Kunci: Benar &nbsp;<span className="opacity-70">(otomatis benar/salah)</span></p>
              </div>
              <div>
                <p>4. Jelaskan proses fotosintesis.</p>
                <p>Tipe: essay</p>
              </div>
              <div>
                <p>5. Ibukota Jawa Barat adalah ___</p>
                <p>Jawaban: Bandung | Kota Bandung &nbsp;<span className="opacity-70">(isian singkat)</span></p>
              </div>
              <div>
                <p>6. Jodohkan negara dan ibukotanya.</p>
                <p>Pasangan:</p>
                <p>Indonesia = Jakarta</p>
                <p>Jepang = Tokyo</p>
              </div>
            </div>
          </section>

          {type === "word" && (
            <section>
              <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">4. Menyisipkan Gambar</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--color-text-muted)]">
                <li>Tempel gambar <strong>langsung di dokumen Word</strong> (Insert → Picture), maksimal 5 MB per gambar.</li>
                <li>Gambar di bawah teks soal → jadi <strong>gambar soal</strong>.</li>
                <li>Gambar tepat setelah huruf opsi (mis. baris <code>A.</code> lalu gambar) → jadi <strong>gambar opsi</strong> itu.</li>
                <li>Opsi boleh hanya gambar (tanpa teks). Periksa hasilnya di tabel Preview sebelum menyimpan.</li>
              </ul>
            </section>
          )}

          <section>
            <h3 className="mb-3 font-bold text-lg text-[var(--color-primary-light)]">{type === "word" ? "5" : "4"}. Contoh Format Salah ❌</h3>
            <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-4 font-mono text-sm opacity-80">
              <p>Apa ibukota negara Indonesia? <span className="opacity-70">(tidak ada nomor soal)</span></p>
              <br />
              <p>- Jakarta <span className="opacity-70">(opsi harus A., B., C., dll)</span></p>
              <p>- Bandung</p>
              <br />
              <p><span className="opacity-70">(kunci jawaban dipisah di akhir file — harus di bawah opsi tiap soal)</span></p>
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
