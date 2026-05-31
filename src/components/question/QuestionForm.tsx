"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createQuestion, updateQuestion } from "@/app/actions/question";
import type { FullExamQuestion, Option, QuestionType } from "@/types";
import { AVAILABLE_EXTENSIONS } from "@/lib/extensions";

interface QuestionFormProps {
  initialData?: FullExamQuestion;
  examId: string;
  basePath: string; // e.g., "/admin/exams/[id]"
  examAllowedExtensions?: string[];
}

export default function QuestionForm({ initialData, examId, basePath, examAllowedExtensions = [] }: QuestionFormProps) {
  const router = useRouter();
  const isEditing = !!initialData;
  const [isPending, setIsPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form States
  const [teksSoal, setTeksSoal] = useState(initialData?.teks_soal || "");
  const [gambar, setGambar] = useState(initialData?.gambar || null);
  const [bobot, setBobot] = useState(initialData?.bobot || 1);
  const [terikatSebelumnya, setTerikatSebelumnya] = useState(initialData?.terikat_sebelumnya || false);
  const [jenisSoal, setJenisSoal] = useState<"pilihan_ganda" | "ganda_kompleks" | "essay" | "benar_salah" | "isian_singkat" | "menjodohkan">(
    (initialData?.jenis_soal as any /* eslint-disable-line @typescript-eslint/no-explicit-any */) || "pilihan_ganda"
  );
  const [options, setOptions] = useState<Partial<Option>[]>(
    initialData?.options?.length ? initialData.options : [
      { teks_pilihan: "", is_correct: true },
      { teks_pilihan: "", is_correct: false },
    ]
  );

  const [extensionMode, setExtensionMode] = useState<"inherit" | "none" | "custom">(
    initialData?.allowed_extensions === null || initialData?.allowed_extensions === undefined ? "inherit" :
    initialData?.allowed_extensions.length === 0 ? "none" : "custom"
  );
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(
    new Set(initialData?.allowed_extensions || [])
  );

  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const addOption = () => {
    if (options.length >= 10) return;
    setOptions([...options, { teks_pilihan: "", is_correct: false }]);
  };

  const removeOption = (indexToRemove: number) => {
    if (options.length <= 2) return;
    const newOptions = options.filter((_, i) => i !== indexToRemove);
    // Jika opsi yang dihapus adalah jawaban benar dan tipe PG, set opsi pertama jadi benar
    if (jenisSoal === "pilihan_ganda" && options[indexToRemove].is_correct && newOptions.length > 0) {
      newOptions[0].is_correct = true;
    }
    setOptions(newOptions);
  };

  const updateOptionText = (index: number, text: string) => {
    const newOptions = [...options];
    newOptions[index].teks_pilihan = text;
    setOptions(newOptions);
  };

  const toggleCorrectOption = (index: number) => {
    if (jenisSoal === "pilihan_ganda" || jenisSoal === "benar_salah") {
      const newOptions = options.map((opt, i) => ({
        ...opt,
        is_correct: i === index,
      }));
      setOptions(newOptions);
    } else if (jenisSoal === "ganda_kompleks") {
      const newOptions = [...options];
      newOptions[index].is_correct = !newOptions[index].is_correct;
      setOptions(newOptions);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Ukuran gambar maksimal 2MB");
      return;
    }

    setIsUploadingImage(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload/image", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Gagal mengunggah gambar");
      }

      const data = await res.json();
      setGambar(data.url);
    } catch (error: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
      setErrorMsg(error.message);
    } finally {
      setIsUploadingImage(false);
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIsPending(true);

    let finalOptions: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[] = [];
    if (jenisSoal !== "essay") {
      finalOptions = options.map(opt => ({
        teks_pilihan: opt.teks_pilihan,
        is_correct: opt.is_correct
      }));
    }

    const payload = {
      teks_soal: teksSoal,
      gambar: gambar,
      bobot: Number(bobot),
      jenis_soal: jenisSoal,
      terikat_sebelumnya: terikatSebelumnya,
      options: finalOptions,
      allowed_extensions: extensionMode === "inherit" ? null : extensionMode === "none" ? [] : Array.from(selectedExtensions),
    };

    const action = isEditing
      ? updateQuestion(initialData.id, examId, JSON.stringify(payload))
      : createQuestion(examId, JSON.stringify(payload));

    const res = await action;

    if (res?.error) {
      setErrorMsg(res.error);
      setIsPending(false);
    } else {
      router.push(`${basePath}/questions`);
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
      <form onSubmit={handleSubmit} className="flex-1 min-w-0 w-full space-y-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5 sm:p-6">
      <h2 className="text-xl font-bold">{isEditing ? "Edit Soal" : "Buat Soal Baru"}</h2>

      {errorMsg && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="space-y-5">
        {/* Tipe Soal & Bobot Poin */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Tipe Soal */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--color-text-muted)]">
              Jenis Soal <span className="text-red-400">*</span>
            </label>
            <select
              value={jenisSoal}
              onChange={(e) => {
                const val = e.target.value as any /* eslint-disable-line @typescript-eslint/no-explicit-any */;
                setJenisSoal(val);
                if (val === "benar_salah") {
                  setOptions([
                    { teks_pilihan: "Benar", is_correct: true },
                    { teks_pilihan: "Salah", is_correct: false },
                  ]);
                } else if (val === "isian_singkat") {
                  setOptions([
                    { teks_pilihan: "", is_correct: true },
                  ]);
                } else if (val === "pilihan_ganda" || val === "ganda_kompleks") {
                  setOptions([
                    { teks_pilihan: "", is_correct: true },
                    { teks_pilihan: "", is_correct: false },
                  ]);
                } else if (val === "menjodohkan") {
                  setOptions([
                    { teks_pilihan: "", is_correct: true },
                    { teks_pilihan: "", is_correct: false },
                  ]);
                }
              }}
              disabled={isEditing}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)] disabled:opacity-50"
            >
              <option value="pilihan_ganda">Pilihan Ganda (Satu Jawaban)</option>
              <option value="ganda_kompleks">Ganda Kompleks (Banyak Jawaban)</option>
              <option value="benar_salah">Benar / Salah</option>
              <option value="isian_singkat">Isian Singkat</option>
              <option value="menjodohkan">Menjodohkan</option>
              <option value="essay">Essay / Uraian</option>
            </select>
            {isEditing && (
              <p className="text-xs text-amber-500">Jenis soal tidak dapat diubah setelah dibuat.</p>
            )}
          </div>

          {/* Bobot Poin */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--color-text-muted)]">
              Bobot Poin <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              min="1"
              required
              value={bobot}
              onChange={(e) => setBobot(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <p className="text-xs text-[var(--color-text-muted)]">Point dasar sebelum di-auto-distribute.</p>
          </div>
        </div>

        {/* Teks Soal */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--color-text-muted)]">
            Pertanyaan <span className="text-red-400">*</span>
          </label>
          <textarea
            required
            rows={3}
            value={teksSoal}
            onChange={(e) => setTeksSoal(e.target.value)}
            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            placeholder="Tuliskan pertanyaan di sini..."
          />
        </div>

        {/* Upload Gambar */}
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-[var(--color-text-muted)]">
            Gambar Pendukung (Opsional)
          </label>
          <div className="flex flex-col gap-3">
            {gambar && (
              <div className="relative inline-block overflow-hidden rounded-lg border border-[var(--color-border)] w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gambar} alt="Preview Soal" className="max-h-32 w-auto object-contain" />
                <button
                  type="button"
                  onClick={() => setGambar(null)}
                  className="absolute right-1 top-1 rounded bg-red-500 p-1 text-white hover:bg-red-600"
                  title="Hapus Gambar"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={isUploadingImage}
              className="block w-full text-sm text-[var(--color-text)] file:mr-4 file:rounded-full file:border-0 file:bg-[var(--color-primary)]/10 file:px-4 file:py-1.5 file:text-sm file:font-semibold file:text-[var(--color-primary-light)] hover:file:bg-[var(--color-primary)]/20 focus:outline-none"
            />
            {isUploadingImage && <p className="text-xs text-[var(--color-primary-light)]">Mengunggah gambar...</p>}
          </div>
        </div>

        {/* --- Blok Pengacakan (Rangkaian Soal) --- */}
        {/* --- Blok Pengacakan (Rangkaian Soal) --- */}
        <div className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50/50 p-4">
          <div>
            <h3 className="text-sm font-bold text-amber-900">Rangkaian Soal (Blok)</h3>
            <p className="text-[11px] leading-tight text-amber-700/80">Jika soal ini kelanjutan wacana dari soal sebelumnya, centang ini agar urutannya tidak dipisahkan saat diacak.</p>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-amber-200 bg-white px-3 py-2 shadow-sm hover:border-amber-400">
            <input
              type="checkbox"
              checked={terikatSebelumnya}
              onChange={(e) => setTerikatSebelumnya(e.target.checked)}
              className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
            />
            <div className="flex flex-col">
              <span className="text-sm font-bold text-amber-900">Terikat dengan soal sebelumnya</span>
              <span className="text-[10px] text-amber-700">Soal ini akan diacak sepaket (satu blok) dengan soal sebelumnya</span>
            </div>
          </label>
        </div>

        {/* --- Pengaturan Ekstensi Per-Soal --- */}
        {/* --- Pengaturan Ekstensi Per-Soal --- */}
        <div className="space-y-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text)]">Alat Bantu Ekstensi</h3>
            <p className="text-[11px] leading-tight text-[var(--color-text-muted)]">Atur ketersediaan kalkulator/tabel khusus untuk soal ini saja.</p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:gap-6 mt-2">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--color-text)]">
              <input
                type="radio"
                name="extension_mode"
                checked={extensionMode === "inherit"}
                onChange={() => setExtensionMode("inherit")}
                className="accent-[var(--color-primary)]"
              />
              Ikut Pengaturan Ujian
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--color-text)]">
              <input
                type="radio"
                name="extension_mode"
                checked={extensionMode === "none"}
                onChange={() => setExtensionMode("none")}
                className="accent-[var(--color-primary)]"
              />
              Sembunyikan Semua
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--color-text)]">
              <input
                type="radio"
                name="extension_mode"
                checked={extensionMode === "custom"}
                onChange={() => setExtensionMode("custom")}
                className="accent-[var(--color-primary)]"
              />
              Pilih Ekstensi Tertentu
            </label>
          </div>

          {extensionMode === "custom" && (
            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              {examAllowedExtensions.length === 0 ? (
                <p className="text-xs text-amber-500">Tidak ada ekstensi yang diaktifkan di pengaturan ujian.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {AVAILABLE_EXTENSIONS.filter(ext => examAllowedExtensions.includes(ext.id)).map(ext => {
                    const isSelected = selectedExtensions.has(ext.id);
                    return (
                      <label
                        key={ext.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-md border p-2 transition-colors ${
                          isSelected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                            : "border-[var(--color-border)] hover:border-[var(--color-primary-light)] bg-[var(--color-surface-light)]"
                        }`}
                      >
                        <div className="flex h-5 items-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              const newSet = new Set(selectedExtensions);
                              if (e.target.checked) newSet.add(ext.id);
                              else newSet.delete(ext.id);
                              setSelectedExtensions(newSet);
                            }}
                            className="h-4 w-4 rounded border-[var(--color-border)] text-[var(--color-primary)] focus:ring-[var(--color-primary-light)]"
                          />
                        </div>
                        <div className="min-w-0 flex-1 flex items-center gap-2">
                          <span className="text-base">{ext.icon}</span>
                          <span className="text-xs font-medium text-[var(--color-text)] truncate">{ext.label}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        {/* --- End Pengaturan Ekstensi Per-Soal --- */}

        {/* Opsi Jawaban (jika bukan essay) */}
        {jenisSoal !== "essay" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-[var(--color-text-muted)]">
                {jenisSoal === "isian_singkat" ? "Alternatif Kunci Jawaban" : jenisSoal === "menjodohkan" ? "Pasangan Jawaban" : "Opsi Jawaban"} <span className="text-red-400">*</span>
              </label>
              <span className="text-xs text-[var(--color-text-muted)]">
                {jenisSoal === "pilihan_ganda" || jenisSoal === "benar_salah" ? "Pilih satu sebagai jawaban benar" : jenisSoal === "ganda_kompleks" ? "Pilih satu atau lebih sebagai jawaban benar" : jenisSoal === "isian_singkat" ? "Masukkan alternatif teks (case-insensitive)" : "Masukkan item kiri dan pasangannya di kanan"}
              </span>
            </div>

            <div className="space-y-3">
              {options.map((opt, index) => {
                const letter = String.fromCharCode(65 + index);

                if (jenisSoal === "benar_salah") {
                  return (
                    <div key={index} className="flex items-center gap-3">
                      <div className="flex shrink-0 items-center justify-center">
                        <input
                          type="radio"
                          name="correct_option"
                          checked={opt.is_correct}
                          onChange={() => toggleCorrectOption(index)}
                          className="h-5 w-5 cursor-pointer accent-[var(--color-primary)]"
                        />
                      </div>
                      <span className={`px-4 py-2 text-sm font-semibold rounded-lg border w-full ${opt.is_correct ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary-light)]" : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"}`}>
                        {opt.teks_pilihan}
                      </span>
                    </div>
                  );
                }

                if (jenisSoal === "isian_singkat") {
                  return (
                    <div key={index} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 font-bold text-emerald-400">
                        {index + 1}
                      </div>
                      <input
                        type="text"
                        required
                        value={opt.teks_pilihan}
                        onChange={(e) => updateOptionText(index, e.target.value)}
                        placeholder={`Alternatif Jawaban Benar ke-${index + 1}`}
                        className="w-full rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/5 px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => removeOption(index)}
                        disabled={options.length <= 1}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/30 text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-30"
                        title="Hapus opsi"
                      >
                        &times;
                      </button>
                    </div>
                  );
                }

                if (jenisSoal === "menjodohkan") {
                  // For matching, we need left and right side. But since we use options model, we can split it using '|||' in teks_pilihan.
                  // E.g. "Item Kiri ||| Pasangan Kanan"
                  const parts = (opt.teks_pilihan || "").split("|||");
                  const left = parts[0] || "";
                  const right = parts[1] || "";
                  return (
                    <div key={index} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] font-bold text-[var(--color-text-muted)]">
                        {index + 1}
                      </div>
                      <input
                        type="text"
                        required
                        value={left}
                        onChange={(e) => updateOptionText(index, e.target.value + "|||" + right)}
                        placeholder={`Kiri ${index + 1}`}
                        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
                      />
                      <span className="font-bold text-[var(--color-text-muted)]">-</span>
                      <input
                        type="text"
                        required
                        value={right}
                        onChange={(e) => updateOptionText(index, left + "|||" + e.target.value)}
                        placeholder={`Kanan ${index + 1}`}
                        className="w-full rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                      />
                      <button
                        type="button"
                        onClick={() => removeOption(index)}
                        disabled={options.length <= 2}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/30 text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-30"
                        title="Hapus pasangan"
                      >
                        &times;
                      </button>
                    </div>
                  );
                }

                // Default behavior (Pilihan Ganda & Ganda Kompleks)
                return (
                  <div key={index} className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] font-bold text-[var(--color-text-muted)]">
                      {letter}
                    </div>
                    
                    <div className="flex shrink-0 items-center justify-center">
                      <input
                        type={jenisSoal === "pilihan_ganda" ? "radio" : "checkbox"}
                        name={jenisSoal === "pilihan_ganda" ? "correct_option" : `correct_option_${index}`}
                        checked={opt.is_correct}
                        onChange={() => toggleCorrectOption(index)}
                        className="h-5 w-5 cursor-pointer accent-[var(--color-primary)]"
                      />
                    </div>

                    <input
                      type="text"
                      required
                      value={opt.teks_pilihan}
                      onChange={(e) => updateOptionText(index, e.target.value)}
                      placeholder={`Jawaban ${letter}`}
                      className={`w-full rounded-lg border px-4 py-2 text-sm outline-none transition-colors focus:ring-1 ${
                        opt.is_correct
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 text-white focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)]"
                          : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] focus:border-[var(--color-primary-light)] focus:ring-[var(--color-primary-light)]"
                      }`}
                    />
                    
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      disabled={options.length <= 2}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/30 text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-30"
                      title="Hapus opsi"
                    >
                      &times;
                    </button>
                  </div>
                );
              })}
            </div>

            {options.length < (jenisSoal === "isian_singkat" || jenisSoal === "menjodohkan" ? 20 : 10) && jenisSoal !== "benar_salah" && (
              <button
                type="button"
                onClick={addOption}
                className="mt-2 text-sm font-semibold text-[var(--color-primary-light)] hover:underline"
              >
                + Tambah {jenisSoal === "isian_singkat" ? "Alternatif Lain" : jenisSoal === "menjodohkan" ? "Pasangan Lain" : "Opsi Lainnya"}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 flex items-center gap-4 border-t border-[var(--color-border)] pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "Simpan Soal"}
        </button>
        <Link
          href={`${basePath}/questions`}
          className="text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        >
          Batal
        </Link>
      </div>
      </form>

      {/* Panduan Pengisian (Right Sidebar) */}
      <div className="w-full lg:w-80 shrink-0">
        <QuestionGuide jenisSoal={jenisSoal} />
      </div>
    </div>
  );
}

function QuestionGuide({ jenisSoal }: { jenisSoal: QuestionType }) {
  let title = "Panduan: Pilihan Ganda";
  let content: string[] = [];
  
  if (jenisSoal === "pilihan_ganda") {
    title = "Panduan: Pilihan Ganda";
    content = [
      "Pertanyaan dengan satu jawaban benar yang mutlak.",
      "Siswa hanya dapat memilih satu opsi/radio button.",
      "Gunakan untuk soal evaluasi ingatan atau pemahaman teori spesifik.",
    ];
  } else if (jenisSoal === "ganda_kompleks") {
    title = "Panduan: Ganda Kompleks";
    content = [
      "Siswa dapat memilih lebih dari satu opsi sebagai jawaban benar.",
      "Penilaian otomatis menggunakan sistem parsial berdasarkan persentase jawaban benar yang dipilih.",
      "Gunakan untuk soal bertipe 'manakah pernyataan berikut yang benar' dengan lebih dari satu poin benar."
    ];
  } else if (jenisSoal === "benar_salah") {
    title = "Panduan: Benar / Salah";
    content = [
      "Hanya menyediakan dua opsi mutlak: Benar dan Salah.",
      "Pilih salah satunya sebagai kunci jawaban yang tepat.",
      "Cocok untuk mengevaluasi fakta tegas atau validitas suatu pernyataan tunggal."
    ];
  } else if (jenisSoal === "isian_singkat") {
    title = "Panduan: Isian Singkat";
    content = [
      "Penilaian otomatis membandingkan ketikan siswa dengan teks alternatif kunci jawaban Anda.",
      "Pemeriksaan dilakukan secara case-insensitive (huruf besar/kecil tidak berpengaruh).",
      "Tambahkan semua alternatif jawaban valid yang mungkin (contoh: 'tiga', '3', 'Tiga').",
      "Spasi berlebih otomatis diabaikan."
    ];
  } else if (jenisSoal === "menjodohkan") {
    title = "Panduan: Menjodohkan";
    content = [
      "Isi pasangan item pada kotak Kiri (pernyataan) dan pasangannya di Kanan (kunci jawaban).",
      "Saat ujian, urutan Kiri akan tetap, namun opsi dropdown Kanan akan diacak.",
      "Siswa akan mendapatkan skor parsial secara proporsional sesuai jumlah pasangan yang dijawab benar."
    ];
  } else if (jenisSoal === "essay") {
    title = "Panduan: Essay / Uraian";
    content = [
      "Tipe soal terbuka yang tidak memiliki auto-grading (kunci jawaban pasti).",
      "Setelah ujian selesai, guru harus melakukan koreksi manual melalui panel ujian.",
      "Nilai dapat diberikan di antara 0 hingga poin maksimal yang Anda tentukan di bobot soal."
    ];
  }

  return (
    <div className="sticky top-24 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary-light)]">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clipRule="evenodd" />
          </svg>
        </div>
        <h3 className="text-lg font-bold">{title}</h3>
      </div>
      <ul className="space-y-3 text-sm text-[var(--color-text-muted)]">
        {content.map((c, i) => (
          <li key={i} className="flex gap-3 items-start">
            <span className="text-[var(--color-primary-light)] mt-0.5 shrink-0">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
              </svg>
            </span>
            <span className="leading-relaxed">{c}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-lg bg-[var(--color-surface)] p-4 text-xs leading-relaxed text-[var(--color-text-muted)] border border-[var(--color-border)]">
        <strong className="text-[var(--color-text)]">💡 Tips Umum:</strong><br />
        Beri bobot poin secara proporsional antar soal. Sistem akan otomatis mengakumulasi skor total siswa lalu memproyeksikannya menjadi skala persentase (0 - 100) setelah selesai.
      </div>
    </div>
  );
}
