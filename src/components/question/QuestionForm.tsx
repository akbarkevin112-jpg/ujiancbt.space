"use client";

import type { ChangeEvent, FormEvent } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import RichTextEditor from "@/components/ui/rich-text-editor";
import { useRouter } from "next/navigation";
import { createQuestion, updateQuestion } from "@/app/actions/question";
import { AVAILABLE_EXTENSIONS } from "@/lib/extensions";
import { formatPoin } from "@/lib/utils";
import type { FullExamQuestion, Option, QuestionType } from "@/types";
import { useScriptInput, type ScriptInputProps, type ScriptKind } from "./use-script-input";
import { useToast } from "@/components/ui/toast";

interface QuestionFormProps {
  initialData?: FullExamQuestion;
  examId: string;
  basePath: string;
  examAllowedExtensions?: string[];
}

type ExtensionMode = "inherit" | "none" | "custom";
type OptionDraft = Partial<Option>;

const QUESTION_TYPES: Array<{
  value: QuestionType;
  label: string;
  shortLabel: string;
  helper: string;
}> = [
  {
    value: "pilihan_ganda",
    label: "Pilihan Ganda",
    shortLabel: "PG",
    helper: "Satu jawaban benar.",
  },
  {
    value: "ganda_kompleks",
    label: "Ganda Kompleks",
    shortLabel: "Multi",
    helper: "Bisa lebih dari satu benar.",
  },
  {
    value: "benar_salah",
    label: "Benar / Salah",
    shortLabel: "B/S",
    helper: "Dua pilihan tetap.",
  },
  {
    value: "isian_singkat",
    label: "Isian Singkat",
    shortLabel: "Isian",
    helper: "Alternatif teks kunci.",
  },
  {
    value: "menjodohkan",
    label: "Menjodohkan",
    shortLabel: "Match",
    helper: "Pasangan kiri dan kanan.",
  },
  {
    value: "matriks",
    label: "Matriks Benar/Salah",
    shortLabel: "Matriks",
    helper: "Banyak pernyataan, tiap baris Benar/Salah.",
  },
  {
    value: "essay",
    label: "Essay",
    shortLabel: "Essay",
    helper: "Koreksi manual.",
  },
];

function normalizeQuestionType(value?: string | null): QuestionType {
  return QUESTION_TYPES.some((type) => type.value === value)
    ? (value as QuestionType)
    : "pilihan_ganda";
}

function getInitialOptions(type: QuestionType): OptionDraft[] {
  if (type === "benar_salah") {
    return [
      { teks_pilihan: "Benar", is_correct: true },
      { teks_pilihan: "Salah", is_correct: false },
    ];
  }

  if (type === "isian_singkat") {
    return [{ teks_pilihan: "", is_correct: true }];
  }

  if (type === "essay") {
    return [];
  }

  return [
    { teks_pilihan: "", is_correct: true },
    { teks_pilihan: "", is_correct: false },
  ];
}

/**
 * Konversi opsi yang ada ke bentuk valid untuk tipe soal baru (dipakai saat
 * mengganti tipe, termasuk pada soal yang sedang diedit). Teks dipertahankan
 * bila masih relevan; struktur disesuaikan agar lolos validasi tiap tipe.
 */
function convertOptionsForType(current: OptionDraft[], type: QuestionType): OptionDraft[] {
  if (type === "essay") return [];
  if (type === "benar_salah") {
    return [
      { teks_pilihan: "Benar", is_correct: true },
      { teks_pilihan: "Salah", is_correct: false },
    ];
  }
  // Menjodohkan butuh pasangan (jumlah genap) + sisi kanan → mulai dari template.
  if (type === "menjodohkan") return getInitialOptions("menjodohkan");

  // Teks dari opsi lama (untuk menjodohkan: ambil sisi kiri sebelum "|||").
  const texts = current
    .map((o) => (o.teks_pilihan || "").split("|||")[0].trim())
    .filter((t) => t.length > 0);

  if (type === "isian_singkat") {
    const vals = texts.length ? texts : [""];
    return vals.map((t) => ({ teks_pilihan: t, is_correct: true }));
  }

  // pilihan_ganda | ganda_kompleks | matriks → daftar teks + penanda benar.
  let opts: OptionDraft[] = current
    .filter((o) => (o.teks_pilihan || "").trim() || o.gambar)
    .map((o) => ({
      teks_pilihan: (o.teks_pilihan || "").split("|||")[0],
      gambar: type === "matriks" ? null : (o.gambar ?? null),
      is_correct: Boolean(o.is_correct),
    }));

  if (opts.length < 2) opts = getInitialOptions(type);

  const correctCount = opts.filter((o) => o.is_correct).length;
  // PG: tepat satu kunci. Ganda kompleks: minimal satu kunci.
  if (type === "pilihan_ganda" && correctCount !== 1) {
    opts = opts.map((o, i) => ({ ...o, is_correct: i === 0 }));
  } else if (type === "ganda_kompleks" && correctCount === 0) {
    opts = opts.map((o, i) => ({ ...o, is_correct: i === 0 }));
  }
  return opts;
}

function getOptionLimit(type: QuestionType) {
  return type === "isian_singkat" || type === "menjodohkan" || type === "matriks" ? 20 : 10;
}

function getOptionMinimum(type: QuestionType) {
  return type === "isian_singkat" ? 1 : 2;
}

function getGuide(type: QuestionType) {
  if (type === "ganda_kompleks") {
    return {
      title: "Ganda kompleks",
      items: [
        "Tandai semua opsi yang memang benar.",
        "Sistem memberi nilai parsial berdasarkan pilihan benar siswa.",
        "Cocok untuk soal pernyataan benar lebih dari satu.",
      ],
    };
  }

  if (type === "benar_salah") {
    return {
      title: "Benar / salah",
      items: [
        "Opsi tetap Benar dan Salah.",
        "Pilih satu kunci jawaban.",
        "Paling pas untuk validasi fakta atau pernyataan tunggal.",
      ],
    };
  }

  if (type === "isian_singkat") {
    return {
      title: "Isian singkat",
      items: [
        "Masukkan semua variasi jawaban yang dianggap benar.",
        "Pemeriksaan mengabaikan besar kecil huruf.",
        "Tambahkan angka dan bentuk kata bila keduanya valid.",
      ],
    };
  }

  if (type === "matriks") {
    return {
      title: "Matriks Benar/Salah",
      items: [
        "Tiap baris adalah satu pernyataan.",
        "Tentukan kunci tiap baris: Benar atau Salah.",
        "Siswa memilih Benar/Salah per baris; nilai parsial per baris yang benar.",
      ],
    };
  }

  if (type === "menjodohkan") {
    return {
      title: "Menjodohkan",
      items: [
        "Isi item kiri dan pasangan benar di kanan.",
        "Saat ujian, pilihan kanan akan diacak.",
        "Nilai diberikan proporsional sesuai jumlah pasangan benar.",
      ],
    };
  }

  if (type === "essay") {
    return {
      title: "Essay",
      items: [
        "Tidak ada penilaian otomatis.",
        "Guru memberi nilai manual setelah ujian.",
        "Bobot menjadi nilai maksimal untuk soal ini.",
      ],
    };
  }

  return {
    title: "Pilihan ganda",
    items: [
      "Gunakan untuk satu jawaban benar.",
      "Pastikan hanya satu opsi yang ditandai sebagai kunci.",
      "Opsi pendek dan setara membuat soal lebih mudah dibaca.",
    ],
  };
}

export default function QuestionForm({
  initialData,
  examId,
  basePath,
  examAllowedExtensions = [],
}: QuestionFormProps) {
  const router = useRouter();
  const toast = useToast();
  const isEditing = !!initialData;
  const initialType = normalizeQuestionType(initialData?.jenis_soal);
  const [isPending, setIsPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [teksSoal, setTeksSoal] = useState(initialData?.teks_soal || "");
  const [gambar, setGambar] = useState<string | null>(initialData?.gambar || null);
  const initialBobot = initialData?.bobot || 1;
  const [bobot, setBobot] = useState(initialBobot);
  const [terikatSebelumnya, setTerikatSebelumnya] = useState(
    initialData?.terikat_sebelumnya || false
  );
  const [jenisSoal, setJenisSoal] = useState<QuestionType>(initialType);
  const [options, setOptions] = useState<OptionDraft[]>(
    initialData?.options?.length ? initialData.options : getInitialOptions(initialType)
  );
  const [extensionMode, setExtensionMode] = useState<ExtensionMode>(
    initialData?.allowed_extensions === null || initialData?.allowed_extensions === undefined
      ? "inherit"
      : initialData.allowed_extensions.length === 0
        ? "none"
        : "custom"
  );
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(
    new Set(initialData?.allowed_extensions || [])
  );
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const availableQuestionExtensions = useMemo(
    () => AVAILABLE_EXTENSIONS.filter((ext) => examAllowedExtensions.includes(ext.id)),
    [examAllowedExtensions]
  );

  const guide = getGuide(jenisSoal);
  const currentType = QUESTION_TYPES.find((type) => type.value === jenisSoal) || QUESTION_TYPES[0];
  const filledOptions = options.filter((opt) => (opt.teks_pilihan || "").trim()).length;
  const correctOptions = options.filter((opt) => opt.is_correct).length;
  const extensionSummary =
    extensionMode === "inherit"
      ? "Ikut ujian"
      : extensionMode === "none"
        ? "Dimatikan"
        : `${selectedExtensions.size} dipilih`;

  const validationHints = useMemo(() => {
    const hints: string[] = [];

    if (!teksSoal.trim()) hints.push("Pertanyaan belum diisi.");
    if (!bobot || Number(bobot) <= 0) hints.push("Bobot harus lebih dari 0.");

    if (jenisSoal !== "essay") {
      if (filledOptions < getOptionMinimum(jenisSoal)) {
        hints.push("Opsi atau kunci jawaban belum lengkap.");
      }

      if (
        (jenisSoal === "pilihan_ganda" || jenisSoal === "benar_salah") &&
        correctOptions !== 1
      ) {
        hints.push("Harus ada tepat satu kunci benar.");
      }

      if (jenisSoal === "ganda_kompleks" && correctOptions < 1) {
        hints.push("Pilih minimal satu jawaban benar.");
      }
    }

    if (extensionMode === "custom" && availableQuestionExtensions.length === 0) {
      hints.push("Belum ada ekstensi aktif di pengaturan ujian.");
    }

    return hints;
  }, [
    availableQuestionExtensions.length,
    bobot,
    correctOptions,
    extensionMode,
    filledOptions,
    jenisSoal,
    teksSoal,
  ]);

  const addOption = () => {
    if (options.length >= getOptionLimit(jenisSoal)) return;
    setOptions([
      ...options,
      { teks_pilihan: "", is_correct: jenisSoal === "isian_singkat" },
    ]);
  };

  const removeOption = (indexToRemove: number) => {
    if (options.length <= getOptionMinimum(jenisSoal)) return;

    const newOptions = options.filter((_, index) => index !== indexToRemove);
    if (
      (jenisSoal === "pilihan_ganda" || jenisSoal === "benar_salah") &&
      options[indexToRemove].is_correct &&
      newOptions.length > 0
    ) {
      newOptions[0] = { ...newOptions[0], is_correct: true };
    }
    setOptions(newOptions);
  };

  const updateOptionText = (index: number, text: string) => {
    const newOptions = [...options];
    newOptions[index] = { ...newOptions[index], teks_pilihan: text };
    setOptions(newOptions);
  };

  const setOptionImage = (index: number, gambar: string | null) => {
    const newOptions = [...options];
    newOptions[index] = { ...newOptions[index], gambar };
    setOptions(newOptions);
  };

  // Reusable image uploader (dipakai untuk gambar soal & gambar opsi)
  const uploadImage = async (file: File): Promise<string | null> => {
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Ukuran gambar maksimal 2MB");
      return null;
    }
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/upload/image", {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      const errorData = (await response.json()) as { error?: string };
      throw new Error(errorData.error || "Gagal mengunggah gambar");
    }
    const data = (await response.json()) as { url: string };
    return data.url;
  };

  const toggleCorrectOption = (index: number) => {
    if (jenisSoal === "pilihan_ganda" || jenisSoal === "benar_salah") {
      setOptions(
        options.map((opt, optionIndex) => ({
          ...opt,
          is_correct: optionIndex === index,
        }))
      );
      return;
    }

    if (jenisSoal === "ganda_kompleks" || jenisSoal === "matriks") {
      const newOptions = [...options];
      newOptions[index] = {
        ...newOptions[index],
        is_correct: !newOptions[index].is_correct,
      };
      setOptions(newOptions);
    }
  };

  const changeQuestionType = (type: QuestionType) => {
    if (type === jenisSoal) return;
    setJenisSoal(type);
    // Sesuaikan opsi ke tipe baru (pertahankan teks bila relevan). Berlaku juga
    // saat mengedit soal yang sudah ada — tipe soal kini bisa diganti.
    setOptions(convertOptionsForType(options, type));
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setErrorMsg(null);
    try {
      const url = await uploadImage(file);
      if (url) setGambar(url);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Gagal mengunggah gambar");
    } finally {
      setIsUploadingImage(false);
    }
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    setIsPending(true);

    const finalOptions =
      jenisSoal === "essay"
        ? []
        : options.map((opt) => ({
            teks_pilihan: opt.teks_pilihan,
            gambar: opt.gambar ?? null,
            is_correct: jenisSoal === "isian_singkat" ? true : Boolean(opt.is_correct),
          }));

    const payload = {
      teks_soal: teksSoal,
      gambar,
      bobot: Number(bobot),
      // Bobot diubah guru → server menandai "bobot manual" (tak diubah Set Total 100).
      bobot_diubah: Number(bobot) !== Number(initialBobot),
      jenis_soal: jenisSoal,
      terikat_sebelumnya: terikatSebelumnya,
      options: finalOptions,
      allowed_extensions:
        extensionMode === "inherit"
          ? null
          : extensionMode === "none"
            ? []
            : Array.from(selectedExtensions),
    };

    const result = isEditing
      ? await updateQuestion(initialData.id, examId, JSON.stringify(payload))
      : await createQuestion(examId, JSON.stringify(payload));

    if (result?.error) {
      setErrorMsg(result.error);
      setIsPending(false);
      return;
    }

    if (result && "regraded" in result && result.regraded) {
      toast.success(`Kunci diperbarui. Nilai ${result.regraded} jawaban siswa dihitung ulang otomatis.`);
    }

    router.push(`${basePath}/questions`);
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <QuestionMainColumn
        errorMsg={errorMsg}
        isEditing={isEditing}
        jenisSoal={jenisSoal}
        bobot={bobot}
        teksSoal={teksSoal}
        gambar={gambar}
        options={options}
        isUploadingImage={isUploadingImage}
        terikatSebelumnya={terikatSebelumnya}
        extensionMode={extensionMode}
        selectedExtensions={selectedExtensions}
        availableQuestionExtensions={availableQuestionExtensions}
        onQuestionTypeChange={changeQuestionType}
        onBobotChange={setBobot}
        onTeksSoalChange={setTeksSoal}
        onGambarClear={() => setGambar(null)}
        onImageUpload={handleImageUpload}
        onAddOption={addOption}
        onOptionTextChange={updateOptionText}
        onOptionImageChange={setOptionImage}
        onUploadImage={uploadImage}
        onToggleCorrect={toggleCorrectOption}
        onRemoveOption={removeOption}
        onTerikatSebelumnyaChange={setTerikatSebelumnya}
        onExtensionModeChange={setExtensionMode}
        onSelectedExtensionsChange={setSelectedExtensions}
      />

      <QuestionSidePanel
        isEditing={isEditing}
        currentType={currentType}
        jenisSoal={jenisSoal}
        bobot={bobot}
        filledOptions={filledOptions}
        extensionSummary={extensionSummary}
        teksSoal={teksSoal}
        gambar={gambar}
        validationHints={validationHints}
        guide={guide}
        basePath={basePath}
        isPending={isPending}
      />
    </form>
  );
}

function QuestionMainColumn({
  errorMsg,
  isEditing,
  jenisSoal,
  bobot,
  teksSoal,
  gambar,
  options,
  isUploadingImage,
  terikatSebelumnya,
  extensionMode,
  selectedExtensions,
  availableQuestionExtensions,
  onQuestionTypeChange,
  onBobotChange,
  onTeksSoalChange,
  onGambarClear,
  onImageUpload,
  onAddOption,
  onOptionTextChange,
  onOptionImageChange,
  onUploadImage,
  onToggleCorrect,
  onRemoveOption,
  onTerikatSebelumnyaChange,
  onExtensionModeChange,
  onSelectedExtensionsChange,
}: {
  errorMsg: string | null;
  isEditing: boolean;
  jenisSoal: QuestionType;
  bobot: number;
  teksSoal: string;
  gambar: string | null;
  options: OptionDraft[];
  isUploadingImage: boolean;
  terikatSebelumnya: boolean;
  extensionMode: ExtensionMode;
  selectedExtensions: Set<string>;
  availableQuestionExtensions: typeof AVAILABLE_EXTENSIONS;
  onQuestionTypeChange: (type: QuestionType) => void;
  onBobotChange: (value: number) => void;
  onTeksSoalChange: (value: string) => void;
  onGambarClear: () => void;
  onImageUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onAddOption: () => void;
  onOptionTextChange: (index: number, text: string) => void;
  onOptionImageChange: (index: number, gambar: string | null) => void;
  onUploadImage: (file: File) => Promise<string | null>;
  onToggleCorrect: (index: number) => void;
  onRemoveOption: (index: number) => void;
  onTerikatSebelumnyaChange: (checked: boolean) => void;
  onExtensionModeChange: (mode: ExtensionMode) => void;
  onSelectedExtensionsChange: (extensions: Set<string>) => void;
}) {
  return (
    <div className="min-w-0 space-y-4">
      {errorMsg && (
        <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--color-danger-fg)]">
          {errorMsg}
        </div>
      )}

      <QuestionFormatSection
        isEditing={isEditing}
        jenisSoal={jenisSoal}
        bobot={bobot}
        onQuestionTypeChange={onQuestionTypeChange}
        onBobotChange={onBobotChange}
      />

      <QuestionContentSection
        teksSoal={teksSoal}
        gambar={gambar}
        isUploadingImage={isUploadingImage}
        onTeksSoalChange={onTeksSoalChange}
        onGambarClear={onGambarClear}
        onImageUpload={onImageUpload}
      />

      <AnswerOptionsSection
        jenisSoal={jenisSoal}
        options={options}
        onAddOption={onAddOption}
        onOptionTextChange={onOptionTextChange}
        onOptionImageChange={onOptionImageChange}
        onUploadImage={onUploadImage}
        onToggleCorrect={onToggleCorrect}
        onRemoveOption={onRemoveOption}
      />

      <QuestionAdvancedSection
        terikatSebelumnya={terikatSebelumnya}
        extensionMode={extensionMode}
        selectedExtensions={selectedExtensions}
        availableQuestionExtensions={availableQuestionExtensions}
        onTerikatSebelumnyaChange={onTerikatSebelumnyaChange}
        onExtensionModeChange={onExtensionModeChange}
        onSelectedExtensionsChange={onSelectedExtensionsChange}
      />
    </div>
  );
}

function QuestionFormatSection({
  isEditing,
  jenisSoal,
  bobot,
  onQuestionTypeChange,
  onBobotChange,
}: {
  isEditing: boolean;
  jenisSoal: QuestionType;
  bobot: number;
  onQuestionTypeChange: (type: QuestionType) => void;
  onBobotChange: (value: number) => void;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Format Soal
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--color-text)]">
            Pilih tipe dan bobot
          </h2>
        </div>
        {isEditing && (
          <span className="w-fit rounded-full border border-[var(--color-info)]/30 bg-[var(--color-info-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-info-fg)]">
            Ganti tipe → opsi menyesuaikan
          </span>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_150px]">
        <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {QUESTION_TYPES.map((type) => {
            const isSelected = jenisSoal === type.value;
            return (
              <button
                key={type.value}
                type="button"
                onClick={() => onQuestionTypeChange(type.value)}
                className={`min-h-[82px] rounded-lg border p-3 text-left transition ${
                  isSelected
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)]/15 text-[var(--color-text)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                }`}
              >
                <span className="inline-flex rounded-md bg-white/5 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-[var(--color-primary-light)]">
                  {type.shortLabel}
                </span>
                <span className="mt-2 block text-sm font-bold">{type.label}</span>
                <span className="mt-1 block text-xs leading-5">{type.helper}</span>
              </button>
            );
          })}
        </div>

        <label className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Bobot
          </span>
          <input
            type="number"
            min="0.1"
            step="0.1"
            required
            value={bobot}
            onChange={(event) => onBobotChange(Number(event.target.value))}
            onWheel={(event) => event.currentTarget.blur()}
            className="mt-2 h-12 w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-2xl font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
          <span className="mt-2 block text-xs leading-5 text-[var(--color-text-muted)]">
            Poin maksimal soal ini. Boleh 1 angka desimal (mis. 1.5 atau 2.5). Bobot yang Anda ubah di sini tidak diubah oleh tombol Jadikan 100.
          </span>
        </label>
      </div>
    </section>
  );
}

function QuestionContentSection({
  teksSoal,
  gambar,
  isUploadingImage,
  onTeksSoalChange,
  onGambarClear,
  onImageUpload,
}: {
  teksSoal: string;
  gambar: string | null;
  isUploadingImage: boolean;
  onTeksSoalChange: (value: string) => void;
  onGambarClear: () => void;
  onImageUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
          Materi Soal
        </p>
        <h2 className="text-lg font-bold text-[var(--color-text)]">Pertanyaan dan media</h2>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-[var(--color-text-muted)]">
            Pertanyaan <span className="text-[var(--color-danger-fg)]">*</span>
          </span>
          <RichTextEditor
            value={teksSoal}
            onChange={onTeksSoalChange}
            placeholder="Tuliskan pertanyaan, stimulus, atau instruksi soal..."
            minHeight={200}
          />
        </div>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[var(--color-text)]">Gambar</p>
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                Opsional, maksimal 2MB.
              </p>
            </div>
            {gambar && (
              <button
                type="button"
                onClick={onGambarClear}
                className="rounded-md border border-[var(--color-danger)]/30 px-2 py-1 text-xs font-semibold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)]"
              >
                Hapus
              </button>
            )}
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-light)]">
            {gambar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={gambar} alt="Preview Soal" className="h-32 w-full object-contain" />
            ) : (
              <div className="flex h-32 items-center justify-center px-4 text-center text-xs leading-5 text-[var(--color-text-muted)]">
                Belum ada gambar pendukung.
              </div>
            )}
          </div>

          <input
            type="file"
            accept="image/*"
            onChange={onImageUpload}
            disabled={isUploadingImage}
            className="mt-3 block w-full text-xs text-[var(--color-text)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--color-primary)]/10 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[var(--color-primary-light)] hover:file:bg-[var(--color-primary)]/20 focus:outline-none"
          />
          {isUploadingImage && (
            <p className="mt-2 text-xs font-medium text-[var(--color-primary-light)]">
              Mengunggah gambar...
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function AnswerOptionsSection({
  jenisSoal,
  options,
  onAddOption,
  onOptionTextChange,
  onOptionImageChange,
  onUploadImage,
  onToggleCorrect,
  onRemoveOption,
}: {
  jenisSoal: QuestionType;
  options: OptionDraft[];
  onAddOption: () => void;
  onOptionTextChange: (index: number, text: string) => void;
  onOptionImageChange: (index: number, gambar: string | null) => void;
  onUploadImage: (file: File) => Promise<string | null>;
  onToggleCorrect: (index: number) => void;
  onRemoveOption: (index: number) => void;
}) {
  const { inputProps: scriptInputProps, apply: applyScript } = useScriptInput();
  const [scriptHint, setScriptHint] = useState(false);
  const handleScript = (kind: ScriptKind) => setScriptHint(!applyScript(kind));
  const supportsScript = jenisSoal !== "essay" && jenisSoal !== "benar_salah";

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 sm:p-5">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Kunci Jawaban
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--color-text)]">
            {getAnswerSectionTitle(jenisSoal)}
          </h2>
        </div>
        {jenisSoal !== "essay" && jenisSoal !== "benar_salah" && (
          <button
            type="button"
            onClick={onAddOption}
            disabled={options.length >= getOptionLimit(jenisSoal)}
            className="rounded-lg border border-[var(--color-primary)]/50 px-3 py-2 text-sm font-semibold text-[var(--color-primary-light)] hover:bg-[var(--color-primary)]/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Tambah
          </button>
        )}
      </div>

      {supportsScript && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
          <div className="flex items-center gap-1">
            {([
              ["sup", "Pangkat", "x²", "Ctrl+Shift+="],
              ["sub", "Indeks", "x₂", "Ctrl+="],
            ] as const).map(([kind, label, glyph, shortcut]) => (
              <button
                key={kind}
                type="button"
                // Jangan curi fokus: blok teks di kolom opsi harus tetap ada saat diklik.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleScript(kind)}
                title={`${label} (${shortcut})`}
                aria-label={`${label}: ubah teks yang diblok di kolom opsi`}
                className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--color-border-light)] px-2.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-light)]/50"
              >
                <span className="font-serif text-sm">{glyph}</span>
                {label}
              </button>
            ))}
          </div>
          <p
            className={`min-w-0 basis-full text-xs leading-5 sm:flex-1 sm:basis-0 ${
              scriptHint ? "font-semibold text-[var(--color-warning-fg)]" : "text-[var(--color-text-muted)]"
            }`}
            aria-live="polite"
          >
            {scriptHint
              ? "Blok dulu angka/huruf di kolom opsi yang mau diubah, lalu klik lagi."
              : "Blok angka di kolom opsi lalu klik (10²², H₂O). Tempel dari Word, pangkatnya ikut."}
          </p>
        </div>
      )}

      {jenisSoal === "essay" ? (
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm leading-6 text-[var(--color-text-muted)]">
          Essay tidak membutuhkan opsi. Nilai diberikan manual pada rekap hasil.
        </div>
      ) : (
        <div className="space-y-2">
          {options.map((option, index) => (
            <QuestionOptionRow
              key={index}
              index={index}
              option={option}
              questionType={jenisSoal}
              minimumOptions={getOptionMinimum(jenisSoal)}
              optionsLength={options.length}
              onTextChange={onOptionTextChange}
              onImageChange={onOptionImageChange}
              onUploadImage={onUploadImage}
              onToggleCorrect={onToggleCorrect}
              onRemove={onRemoveOption}
              scriptInputProps={scriptInputProps}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function QuestionAdvancedSection({
  terikatSebelumnya,
  extensionMode,
  selectedExtensions,
  availableQuestionExtensions,
  onTerikatSebelumnyaChange,
  onExtensionModeChange,
  onSelectedExtensionsChange,
}: {
  terikatSebelumnya: boolean;
  extensionMode: ExtensionMode;
  selectedExtensions: Set<string>;
  availableQuestionExtensions: typeof AVAILABLE_EXTENSIONS;
  onTerikatSebelumnyaChange: (checked: boolean) => void;
  onExtensionModeChange: (mode: ExtensionMode) => void;
  onSelectedExtensionsChange: (extensions: Set<string>) => void;
}) {
  return (
    <details className="group rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 sm:p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Pengaturan Lanjutan
          </p>
          <h2 className="mt-1 text-lg font-bold text-[var(--color-text)]">
            Rangkaian dan ekstensi
          </h2>
        </div>
        <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] group-open:hidden">
          Buka
        </span>
        <span className="hidden rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] group-open:inline">
          Tutup
        </span>
      </summary>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--color-warning)]/25 bg-[var(--color-warning-bg)] p-3">
          <input
            type="checkbox"
            checked={terikatSebelumnya}
            onChange={(event) => onTerikatSebelumnyaChange(event.target.checked)}
            className="mt-1 h-4 w-4 rounded border-[var(--color-warning)]/40 text-[var(--color-warning-fg)] focus:ring-[var(--color-warning)]"
          />
          <span>
            <span className="block text-sm font-bold text-[var(--color-warning-fg)]">
              Terikat dengan soal sebelumnya
            </span>
            <span className="mt-1 block text-xs leading-5 text-[var(--color-warning-fg)]">
              Pakai untuk stimulus berseri agar urutannya tidak terpisah saat soal diacak.
            </span>
          </span>
        </label>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <p className="text-sm font-bold text-[var(--color-text)]">Alat bantu ekstensi</p>
          <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
            Atur kalkulator, tabel, atau alat bantu lain khusus soal ini.
          </p>
          <div className="mt-3 grid gap-2">
            {[
              ["inherit", "Ikut pengaturan ujian"],
              ["none", "Sembunyikan semua"],
              ["custom", "Pilih tertentu"],
            ].map(([mode, label]) => (
              <label
                key={mode}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm text-[var(--color-text)]"
              >
                <input
                  type="radio"
                  name="extension_mode"
                  checked={extensionMode === mode}
                  onChange={() => onExtensionModeChange(mode as ExtensionMode)}
                  className="accent-[var(--color-primary)]"
                />
                {label}
              </label>
            ))}
          </div>

          {extensionMode === "custom" && (
            <div className="mt-3 border-t border-[var(--color-border)] pt-3">
              {availableQuestionExtensions.length === 0 ? (
                <p className="text-xs font-medium text-[var(--color-warning-fg)]">
                  Tidak ada ekstensi yang aktif di pengaturan ujian.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableQuestionExtensions.map((extension) => {
                    const isSelected = selectedExtensions.has(extension.id);
                    return (
                      <label
                        key={extension.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-2 text-xs ${
                          isSelected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text)]"
                            : "border-[var(--color-border)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(event) => {
                            const next = new Set(selectedExtensions);
                            if (event.target.checked) next.add(extension.id);
                            else next.delete(extension.id);
                            onSelectedExtensionsChange(next);
                          }}
                          className="h-4 w-4 rounded border-[var(--color-border-light)] text-[var(--color-primary)] focus:ring-[var(--color-primary-light)]"
                        />
                        <span className="min-w-0 truncate">{extension.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </details>
  );
}

function QuestionSidePanel({
  isEditing,
  currentType,
  jenisSoal,
  bobot,
  filledOptions,
  extensionSummary,
  teksSoal,
  gambar,
  validationHints,
  guide,
  basePath,
  isPending,
}: {
  isEditing: boolean;
  currentType: (typeof QUESTION_TYPES)[number];
  jenisSoal: QuestionType;
  bobot: number;
  filledOptions: number;
  extensionSummary: string;
  teksSoal: string;
  gambar: string | null;
  validationHints: string[];
  guide: ReturnType<typeof getGuide>;
  basePath: string;
  isPending: boolean;
}) {
  return (
    <aside className="order-first xl:order-none">
      {/* Ikut scroll di layar lebar; kalau lebih tinggi dari layar, isinya bisa di-scroll sendiri. */}
      <div className="space-y-4 xl:sticky xl:top-24 xl:max-h-[calc(100dvh_-_7rem)] xl:overflow-y-auto">
        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary-light)]">
            Ringkasan
          </p>
          <h2 className="mt-1 text-xl font-bold text-[var(--color-text)]">
            {isEditing ? "Edit soal" : "Soal baru"}
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <SummaryMetric label="Tipe" value={currentType.shortLabel} />
            <SummaryMetric label="Bobot" value={formatPoin(bobot || 0)} />
            <SummaryMetric label="Opsi" value={jenisSoal === "essay" ? "-" : `${filledOptions}`} />
            <SummaryMetric label="Ekstensi" value={extensionSummary} />
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-[var(--color-primary)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? "Menyimpan..." : "Simpan Soal"}
            </button>
            <Link
              href={`${basePath}/questions`}
              className="rounded-lg border border-[var(--color-border)] px-4 py-3 text-center text-sm font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              Batal
            </Link>
          </div>

          <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Preview cepat
            </p>
            <p className="mt-2 line-clamp-4 text-sm leading-6 text-[var(--color-text)]">
              {teksSoal.trim() || "Pertanyaan belum diisi."}
            </p>
            {gambar && (
              <p className="mt-2 text-xs font-medium text-[var(--color-primary-light)]">
                Gambar pendukung terpasang.
              </p>
            )}
          </div>

          <ValidationHints hints={validationHints} />
        </section>

        <QuestionGuidePanel guide={guide} />
      </div>
    </aside>
  );
}

function getAnswerSectionTitle(type: QuestionType) {
  if (type === "essay") return "Essay tanpa opsi";
  if (type === "isian_singkat") return "Alternatif jawaban benar";
  if (type === "menjodohkan") return "Pasangan jawaban";
  if (type === "matriks") return "Pernyataan (kunci Benar/Salah)";
  return "Opsi jawaban";
}

function ValidationHints({ hints }: { hints: string[] }) {
  return (
    <div className="mt-4 space-y-2">
      {hints.length === 0 ? (
        <div className="rounded-lg border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-success-fg)]">
          Siap disimpan.
        </div>
      ) : (
        hints.map((hint) => (
          <div
            key={hint}
            className="rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] px-3 py-2 text-xs leading-5 text-[var(--color-warning-fg)]"
          >
            {hint}
          </div>
        ))
      )}
    </div>
  );
}

function QuestionGuidePanel({ guide }: { guide: ReturnType<typeof getGuide> }) {
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
      <p className="text-sm font-bold text-[var(--color-text)]">Panduan: {guide.title}</p>
      <ul className="mt-3 space-y-2 text-xs leading-5 text-[var(--color-text-muted)]">
        {guide.items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary-light)]" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </p>
      <p className="mt-1 truncate text-lg font-bold text-[var(--color-text)]">{value}</p>
    </div>
  );
}

function QuestionOptionRow({
  index,
  option,
  questionType,
  minimumOptions,
  optionsLength,
  onTextChange,
  onImageChange,
  onUploadImage,
  onToggleCorrect,
  onRemove,
  scriptInputProps,
}: {
  index: number;
  option: OptionDraft;
  questionType: QuestionType;
  minimumOptions: number;
  optionsLength: number;
  onTextChange: (index: number, text: string) => void;
  onImageChange: (index: number, gambar: string | null) => void;
  onUploadImage: (file: File) => Promise<string | null>;
  onToggleCorrect: (index: number) => void;
  onRemove: (index: number) => void;
  /** Pangkat/indeks: Ctrl+Shift+= / Ctrl+= dan tempel dari Word. */
  scriptInputProps: ScriptInputProps;
}) {
  const letter = String.fromCharCode(65 + index);
  const canRemove = optionsLength > minimumOptions;
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Tipe soal yang mendukung gambar di opsi (PG / PG kompleks).
  // Esai tidak punya opsi; benar/salah, isian singkat, menjodohkan
  // tidak relevan untuk gambar opsi.
  const supportsOptionImage = questionType === "pilihan_ganda" || questionType === "ganda_kompleks";

  const handlePickImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsUploading(true);
    try {
      const url = await onUploadImage(file);
      if (url) onImageChange(index, url);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Gagal mengunggah gambar");
    } finally {
      setIsUploading(false);
      event.target.value = ""; // reset agar bisa pilih file yang sama lagi
    }
  };

  if (questionType === "benar_salah") {
    return (
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
        <input
          type="radio"
          name="correct_option"
          checked={Boolean(option.is_correct)}
          onChange={() => onToggleCorrect(index)}
          className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
        />
        <span
          className={`w-full rounded-md px-3 py-2 text-sm font-semibold ${
            option.is_correct
              ? "bg-[var(--color-primary)]/10 text-[var(--color-primary-light)]"
              : "text-[var(--color-text-muted)]"
          }`}
        >
          {option.teks_pilihan}
        </span>
      </label>
    );
  }

  if (questionType === "isian_singkat") {
    return (
      <div className="grid gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 sm:grid-cols-[44px_minmax(0,1fr)_40px]">
        <div className="flex h-10 items-center justify-center rounded-md bg-[var(--color-success-bg)] text-sm font-bold text-[var(--color-success-fg)]">
          {index + 1}
        </div>
        <input
          type="text"
          required
          value={option.teks_pilihan || ""}
          {...scriptInputProps}
          onChange={(event) => onTextChange(index, event.target.value)}
          placeholder={`Alternatif jawaban benar ${index + 1}`}
          className="h-10 min-w-0 rounded-md border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-success)]/40 focus:ring-1 focus:ring-[var(--color-success)]"
        />
        <button
          type="button"
          onClick={() => onRemove(index)}
          disabled={!canRemove}
          className="h-10 rounded-md border border-[var(--color-danger)]/30 text-lg font-bold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)] disabled:cursor-not-allowed disabled:opacity-30"
          title="Hapus alternatif"
        >
          x
        </button>
      </div>
    );
  }

  if (questionType === "menjodohkan") {
    const [left = "", right = ""] = (option.teks_pilihan || "").split("|||");
    return (
      <div className="grid gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 lg:grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)_40px]">
        <div className="flex h-10 items-center justify-center rounded-md bg-[var(--color-surface-light)] text-sm font-bold text-[var(--color-text-muted)]">
          {index + 1}
        </div>
        <input
          type="text"
          required
          value={left}
          {...scriptInputProps}
          onChange={(event) => onTextChange(index, `${event.target.value}|||${right}`)}
          placeholder={`Item kiri ${index + 1}`}
          className="h-10 min-w-0 rounded-md border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
        <input
          type="text"
          required
          value={right}
          {...scriptInputProps}
          onChange={(event) => onTextChange(index, `${left}|||${event.target.value}`)}
          placeholder={`Pasangan kanan ${index + 1}`}
          className="h-10 min-w-0 rounded-md border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-success)]/40 focus:ring-1 focus:ring-[var(--color-success)]"
        />
        <button
          type="button"
          onClick={() => onRemove(index)}
          disabled={!canRemove}
          className="h-10 rounded-md border border-[var(--color-danger)]/30 text-lg font-bold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)] disabled:cursor-not-allowed disabled:opacity-30"
          title="Hapus pasangan"
        >
          x
        </button>
      </div>
    );
  }

  if (questionType === "matriks") {
    const isBenar = Boolean(option.is_correct);
    return (
      <div className="grid gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 sm:grid-cols-[44px_minmax(0,1fr)_auto_40px]">
        <div className="flex h-10 items-center justify-center rounded-md bg-[var(--color-surface-light)] text-sm font-bold text-[var(--color-text-muted)]">
          {index + 1}
        </div>
        <input
          type="text"
          required
          value={option.teks_pilihan || ""}
          {...scriptInputProps}
          onChange={(event) => onTextChange(index, event.target.value)}
          placeholder={`Pernyataan ${index + 1}`}
          className="h-10 min-w-0 rounded-md border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
        <div className="flex h-10 items-center gap-0.5 rounded-md border border-[var(--color-border)] p-0.5">
          <button
            type="button"
            title="Kunci: Benar"
            onClick={() => { if (!isBenar) onToggleCorrect(index); }}
            className={`h-full rounded px-3 text-xs font-bold transition-colors ${isBenar ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]" : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"}`}
          >
            Benar
          </button>
          <button
            type="button"
            title="Kunci: Salah"
            onClick={() => { if (isBenar) onToggleCorrect(index); }}
            className={`h-full rounded px-3 text-xs font-bold transition-colors ${!isBenar ? "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]" : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"}`}
          >
            Salah
          </button>
        </div>
        <button
          type="button"
          onClick={() => onRemove(index)}
          disabled={!canRemove}
          className="h-10 rounded-md border border-[var(--color-danger)]/30 text-lg font-bold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)] disabled:cursor-not-allowed disabled:opacity-30"
          title="Hapus pernyataan"
        >
          x
        </button>
      </div>
    );
  }

  // Jika sudah ada gambar, teks boleh kosong (sebaliknya juga). Tetap minimal salah satu harus diisi.
  const hasImage = Boolean(option.gambar);

  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
      <div className="grid gap-2 sm:grid-cols-[44px_34px_minmax(0,1fr)_auto_40px]">
        <div className="flex h-10 items-center justify-center rounded-md bg-[var(--color-surface-light)] text-sm font-bold text-[var(--color-text-muted)]">
          {letter}
        </div>
        <label className="flex h-10 items-center justify-center">
          <input
            type={questionType === "pilihan_ganda" ? "radio" : "checkbox"}
            name={questionType === "pilihan_ganda" ? "correct_option" : `correct_option_${index}`}
            checked={Boolean(option.is_correct)}
            onChange={() => onToggleCorrect(index)}
            className="h-5 w-5 cursor-pointer accent-[var(--color-primary)]"
            title="Tandai sebagai jawaban benar"
          />
        </label>
        <input
          type="text"
          required={!hasImage}
          value={option.teks_pilihan || ""}
          {...scriptInputProps}
          onChange={(event) => onTextChange(index, event.target.value)}
          placeholder={hasImage ? `Caption (opsional) untuk gambar ${letter}` : `Jawaban ${letter}`}
          className={`h-10 min-w-0 rounded-md border px-3 text-sm outline-none transition focus:ring-1 ${
            option.is_correct
              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-text)] focus:border-[var(--color-primary)] focus:ring-[var(--color-primary)]"
              : "border-[var(--color-border-light)] bg-[var(--color-surface-light)] text-[var(--color-text)] focus:border-[var(--color-primary-light)] focus:ring-[var(--color-primary-light)]"
          }`}
        />

        {/* Tombol upload gambar opsi (PG / PG kompleks) */}
        {supportsOptionImage ? (
          <label
            title={hasImage ? `Ganti gambar opsi ${letter}` : `Tambah gambar untuk opsi ${letter}`}
            className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition ${
              hasImage
                ? "border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-light)]"
            } ${isUploading ? "pointer-events-none opacity-60" : ""}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0">
              <path fillRule="evenodd" d="M1 5.25A2.25 2.25 0 013.25 3h13.5A2.25 2.25 0 0119 5.25v9.5A2.25 2.25 0 0116.75 17H3.25A2.25 2.25 0 011 14.75v-9.5zm1.5 5.81v3.69c0 .414.336.75.75.75h13.5a.75.75 0 00.75-.75v-2.69l-2.22-2.219a.75.75 0 00-1.06 0l-1.91 1.909.47.47a.75.75 0 11-1.06 1.06L6.53 8.091a.75.75 0 00-1.06 0L2.5 11.06zM6 6a1 1 0 100 2 1 1 0 000-2z" clipRule="evenodd" />
            </svg>
            <span className="hidden sm:inline">{isUploading ? "Upload..." : hasImage ? "Ganti" : "Gambar"}</span>
            <input type="file" accept="image/*" disabled={isUploading} onChange={handlePickImage} className="hidden" />
          </label>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={() => onRemove(index)}
          disabled={!canRemove}
          className="h-10 rounded-md border border-[var(--color-danger)]/30 text-lg font-bold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)] disabled:cursor-not-allowed disabled:opacity-30"
          title="Hapus opsi"
        >
          x
        </button>
      </div>

      {/* Preview gambar opsi */}
      {hasImage && (
        <div className="mt-2 flex items-start gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={option.gambar ?? ""}
            alt={`Gambar opsi ${letter}`}
            className="h-20 w-28 shrink-0 rounded-md border border-[var(--color-border)] bg-white object-contain"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--color-text-muted)]">Gambar opsi {letter}</p>
            <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">{option.gambar}</p>
            <button
              type="button"
              onClick={() => onImageChange(index, null)}
              className="mt-2 rounded-md border border-[var(--color-danger)]/30 px-2.5 py-1 text-xs font-semibold text-[var(--color-danger-fg)] hover:bg-[var(--color-danger-bg)]"
            >
              Hapus gambar
            </button>
          </div>
        </div>
      )}

      {uploadError && (
        <p className="mt-2 rounded-md bg-[var(--color-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--color-danger-fg)]">
          {uploadError}
        </p>
      )}
    </div>
  );
}
