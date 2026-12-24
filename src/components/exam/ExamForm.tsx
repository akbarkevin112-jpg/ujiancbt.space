"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/ui/icon";
import { createExam, updateExam, type ActionResponse } from "@/app/actions/exam";
import type { Exam, ExamType, ExamCategory, ExamFolder } from "@/types";
import { EXAM_CATEGORY_LABELS } from "@/types";
import { AVAILABLE_EXTENSIONS, EXTENSION_CATEGORIES } from "@/lib/extensions";

const durationPresets = [60, 90, 120, 180];

/** Mode "durasi per siswa": tiap siswa dapat durasi penuh sejak ia mulai. */
interface PerStudentTiming {
  enabled: boolean;
  minutes: number;
  onEnabledChange: (enabled: boolean) => void;
  onMinutesChange: (minutes: number) => void;
}

const generateRandomCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

interface ExamFormProps {
  initialData?: Exam;
  basePath: string;
  /** Gating paket: roster peserta + KKM custom (Basic+). Default true. */
  canRoster?: boolean;
  /** Gating paket: minigame ruang tunggu (Pro+). Default true. */
  canMinigame?: boolean;
  /** Kategori awal saat buat-baru dari daftar terfilter (?kategori=) → pra-pilih
   *  & kembali ke laman kategori itu saat Batal. */
  defaultCategory?: ExamCategory;
  /** Folder ujian sekolah (dibuat admin). Kosong = pilihan folder disembunyikan. */
  folders?: ExamFolder[];
  /** Folder awal saat buat-baru dari daftar yang sedang difilter per folder (?folder=). */
  defaultFolderId?: string;
}

/** Badge kecil penanda fitur terkunci paket (mis. "Basic" / "Pro"). */
function PlanLockBadge({ plan }: { plan: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--color-surface)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-2.5 w-2.5" aria-hidden="true">
        <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1zm3 8V5.5a3 3 0 1 0-6 0V9h6z" clipRule="evenodd" />
      </svg>
      {plan}
    </span>
  );
}

function formatLocalToDatetimeLocal(date: Date) {
  if (!date || isNaN(date.getTime())) return "";
  const tzOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
}

function formatCompactDateTime(value: string) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInitialDuration(initialData?: Exam) {
  if (initialData?.waktu_mulai && initialData?.waktu_selesai) {
    const start = new Date(initialData.waktu_mulai);
    const end = new Date(initialData.waktu_selesai);
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
  }

  return 120;
}

export default function ExamForm({ initialData, basePath, canRoster = true, canMinigame = true, defaultCategory, folders = [], defaultFolderId }: ExamFormProps) {
  const isEditing = !!initialData;
  // Kategori asal (untuk pra-pilih & link Batal kembali ke laman kategori yang sama).
  const currentKategori: ExamCategory = initialData?.kategori ?? defaultCategory ?? "ulangan_harian";
  const action = isEditing ? updateExam.bind(null, initialData.id) : createExam;
  const [state, formAction, isPending] = useActionState<ActionResponse, FormData>(action, {});

  const [mapel, setMapel] = useState(initialData?.mapel || "");
  const [tipeUjian, setTipeUjian] = useState<ExamType>(initialData?.tipe_ujian || "internal");
  const [token, setToken] = useState(initialData?.token || "");
  const [proctorPin, setProctorPin] = useState(initialData?.proctor_pin || "");
  const [acakSoal, setAcakSoal] = useState(initialData?.acak_soal || false);
  const [acakOpsi, setAcakOpsi] = useState(initialData?.acak_opsi || false);
  const [soalPerHalaman, setSoalPerHalaman] = useState(initialData?.soal_per_halaman || 1);
  const [extensionsOpen, setExtensionsOpen] = useState(false);
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(
    new Set(initialData?.allowed_extensions || [])
  );

  const [waktuMulai, setWaktuMulai] = useState(
    initialData?.waktu_mulai ? formatLocalToDatetimeLocal(new Date(initialData.waktu_mulai)) : ""
  );
  const [waktuSelesai, setWaktuSelesai] = useState(
    initialData?.waktu_selesai ? formatLocalToDatetimeLocal(new Date(initialData.waktu_selesai)) : ""
  );
  const [durasiUjian, setDurasiUjian] = useState(getInitialDuration(initialData));
  // Default MATI → ujian lama & yang sedang berjalan tidak berubah perilakunya.
  const [perSiswaEnabled, setPerSiswaEnabled] = useState(Boolean(initialData?.durasi_per_siswa));
  const [perSiswaMinutes, setPerSiswaMinutes] = useState(
    initialData?.durasi_per_siswa || getInitialDuration(initialData)
  );
  const perStudent: PerStudentTiming = {
    enabled: perSiswaEnabled,
    minutes: perSiswaMinutes,
    onEnabledChange: (enabled) => {
      setPerSiswaEnabled(enabled);
      // Saat baru dinyalakan, mulai dari durasi jendela yang sudah diisi.
      if (enabled && !initialData?.durasi_per_siswa) setPerSiswaMinutes(durasiUjian || 60);
    },
    onMinutesChange: setPerSiswaMinutes,
  };

  const selectedExtensionCount = selectedExtensions.size;

  // "Ada perubahan": input biasa ditandai lewat onChange formulir; nilai yang dikendalikan
  // (token, jadwal, pengacakan, alat bantu) dibandingkan dengan nilai awalnya.
  const [touched, setTouched] = useState(false);
  const [initialSnapshot] = useState(() =>
    JSON.stringify([mapel, tipeUjian, token, proctorPin, acakSoal, acakOpsi, soalPerHalaman, waktuMulai, waktuSelesai, perSiswaEnabled, perSiswaMinutes, [...selectedExtensions].sort()])
  );
  const dirty =
    touched ||
    initialSnapshot !==
      JSON.stringify([mapel, tipeUjian, token, proctorPin, acakSoal, acakOpsi, soalPerHalaman, waktuMulai, waktuSelesai, perSiswaEnabled, perSiswaMinutes, [...selectedExtensions].sort()]);

  const missingItems = useMemo(() => {
    const items: string[] = [];
    if (!mapel.trim()) items.push("mapel");
    if (!token.trim()) items.push("token");
    if (!proctorPin.trim()) items.push("kode pengawas");
    if (!waktuMulai) items.push("waktu mulai");
    if (!waktuSelesai) items.push("waktu selesai");
    return items;
  }, [mapel, proctorPin, token, waktuMulai, waktuSelesai]);

  const handleWaktuMulaiChange = (value: string) => {
    setWaktuMulai(value);
    if (value && durasiUjian > 0) {
      const start = new Date(value);
      const end = new Date(start.getTime() + durasiUjian * 60000);
      setWaktuSelesai(formatLocalToDatetimeLocal(end));
    }
  };

  const setDuration = (duration: number) => {
    setDurasiUjian(duration);
    if (waktuMulai && duration > 0) {
      const start = new Date(waktuMulai);
      const end = new Date(start.getTime() + duration * 60000);
      setWaktuSelesai(formatLocalToDatetimeLocal(end));
    }
  };

  const handleWaktuSelesaiChange = (value: string) => {
    setWaktuSelesai(value);
    if (value && waktuMulai) {
      const start = new Date(waktuMulai);
      const end = new Date(value);
      const diffMins = Math.round((end.getTime() - start.getTime()) / 60000);
      if (diffMins > 0) setDurasiUjian(diffMins);
    }
  };

  return (
    <form
      action={formAction}
      onChange={() => setTouched(true)}
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start"
    >
      <ExamHiddenFields
        tipeUjian={tipeUjian}
        waktuMulai={waktuMulai}
        waktuSelesai={waktuSelesai}
        acakSoal={acakSoal}
        acakOpsi={acakOpsi}
        soalPerHalaman={soalPerHalaman}
        selectedExtensions={selectedExtensions}
        durasiPerSiswa={perSiswaEnabled ? perSiswaMinutes : null}
      />

      <div className="min-w-0 space-y-5">
      <ExamMainColumn
        errorMsg={state.error}
        initialData={initialData}
        currentKategori={currentKategori}
        folders={folders}
        initialFolderId={initialData ? (initialData.folder_id ?? "") : (defaultFolderId ?? "")}
        canRoster={canRoster}
        canMinigame={canMinigame}
        mapel={mapel}
        tipeUjian={tipeUjian}
        token={token}
        proctorPin={proctorPin}
        acakSoal={acakSoal}
        acakOpsi={acakOpsi}
        soalPerHalaman={soalPerHalaman}
        extensionsOpen={extensionsOpen}
        selectedExtensions={selectedExtensions}
        waktuMulai={waktuMulai}
        waktuSelesai={waktuSelesai}
        durasiUjian={durasiUjian}
        perStudent={perStudent}
        selectedExtensionCount={selectedExtensionCount}
        onMapelChange={setMapel}
        onTipeUjianChange={setTipeUjian}
        onTokenChange={setToken}
        onProctorPinChange={setProctorPin}
        onAcakSoalChange={setAcakSoal}
        onAcakOpsiChange={setAcakOpsi}
        onSoalPerHalamanChange={setSoalPerHalaman}
        onExtensionsOpenChange={setExtensionsOpen}
        onSelectedExtensionsChange={setSelectedExtensions}
        onWaktuMulaiChange={handleWaktuMulaiChange}
        onWaktuSelesaiChange={handleWaktuSelesaiChange}
        onDurationChange={setDuration}
      />

      <SaveBar
        basePath={basePath}
        currentKategori={currentKategori}
        isEditing={isEditing}
        isPending={isPending}
        dirty={dirty}
        missingItems={missingItems}
      />
      </div>

      <ExamReadinessPanel
        mapel={mapel}
        tipeUjian={tipeUjian}
        token={token}
        proctorPin={proctorPin}
        waktuMulai={waktuMulai}
        waktuSelesai={waktuSelesai}
        durasiUjian={durasiUjian}
        durasiPerSiswa={perSiswaEnabled ? perSiswaMinutes : null}
      />
    </form>
  );
}

function ExamHiddenFields({
  tipeUjian,
  waktuMulai,
  waktuSelesai,
  acakSoal,
  acakOpsi,
  soalPerHalaman,
  selectedExtensions,
  durasiPerSiswa,
}: {
  tipeUjian: ExamType;
  waktuMulai: string;
  waktuSelesai: string;
  acakSoal: boolean;
  acakOpsi: boolean;
  soalPerHalaman: number;
  selectedExtensions: Set<string>;
  durasiPerSiswa: number | null;
}) {
  return (
    <>
      <input type="hidden" name="tipe_ujian" value={tipeUjian} />
      <input type="hidden" name="waktu_mulai" value={waktuMulai ? new Date(waktuMulai).toISOString() : ""} />
      <input type="hidden" name="waktu_selesai" value={waktuSelesai ? new Date(waktuSelesai).toISOString() : ""} />
      <input type="hidden" name="acak_soal" value={acakSoal ? "true" : "false"} />
      <input type="hidden" name="acak_opsi" value={acakOpsi ? "true" : "false"} />
      <input type="hidden" name="soal_per_halaman" value={soalPerHalaman} />
      <input type="hidden" name="durasi_per_siswa" value={durasiPerSiswa ?? ""} />
      {Array.from(selectedExtensions).map((extensionId) => (
        <input key={extensionId} type="hidden" name="allowed_extensions" value={extensionId} />
      ))}
    </>
  );
}

function ExamMainColumn({
  errorMsg,
  initialData,
  currentKategori,
  folders,
  initialFolderId,
  canRoster,
  canMinigame,
  mapel,
  tipeUjian,
  token,
  proctorPin,
  acakSoal,
  acakOpsi,
  soalPerHalaman,
  extensionsOpen,
  selectedExtensions,
  waktuMulai,
  waktuSelesai,
  durasiUjian,
  perStudent,
  selectedExtensionCount,
  onMapelChange,
  onTipeUjianChange,
  onTokenChange,
  onProctorPinChange,
  onAcakSoalChange,
  onAcakOpsiChange,
  onSoalPerHalamanChange,
  onExtensionsOpenChange,
  onSelectedExtensionsChange,
  onWaktuMulaiChange,
  onWaktuSelesaiChange,
  onDurationChange,
}: {
  errorMsg?: string;
  initialData?: Exam;
  currentKategori: ExamCategory;
  folders: ExamFolder[];
  initialFolderId: string;
  canRoster: boolean;
  canMinigame: boolean;
  mapel: string;
  tipeUjian: ExamType;
  token: string;
  proctorPin: string;
  acakSoal: boolean;
  acakOpsi: boolean;
  soalPerHalaman: number;
  extensionsOpen: boolean;
  selectedExtensions: Set<string>;
  waktuMulai: string;
  waktuSelesai: string;
  durasiUjian: number;
  perStudent: PerStudentTiming;
  selectedExtensionCount: number;
  onMapelChange: (value: string) => void;
  onTipeUjianChange: (value: ExamType) => void;
  onTokenChange: (value: string) => void;
  onProctorPinChange: (value: string) => void;
  onAcakSoalChange: (checked: boolean) => void;
  onAcakOpsiChange: (checked: boolean) => void;
  onSoalPerHalamanChange: (value: number) => void;
  onExtensionsOpenChange: (next: boolean | ((value: boolean) => boolean)) => void;
  onSelectedExtensionsChange: (extensions: Set<string>) => void;
  onWaktuMulaiChange: (value: string) => void;
  onWaktuSelesaiChange: (value: string) => void;
  onDurationChange: (duration: number) => void;
}) {
  return (
    <div className="min-w-0 space-y-5">
      {errorMsg && (
        <div role="alert" className="rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-fg)]">
          {errorMsg}
        </div>
      )}

      <FormGroup title="Dasar" aside={<TutorialLink id="B2" />}>
        <ExamIdentitySection
          initialData={initialData}
          mapel={mapel}
          tipeUjian={tipeUjian}
          onMapelChange={onMapelChange}
          onTipeUjianChange={onTipeUjianChange}
        />
        <KategoriField initialValue={currentKategori} />
        {folders.length > 0 && <FolderField folders={folders} initialValue={initialFolderId} />}
      </FormGroup>

      <FormGroup title="Jadwal">
        <ExamScheduleSection
          initialData={initialData}
          waktuMulai={waktuMulai}
          waktuSelesai={waktuSelesai}
          durasiUjian={durasiUjian}
          perStudent={perStudent}
          onWaktuMulaiChange={onWaktuMulaiChange}
          onWaktuSelesaiChange={onWaktuSelesaiChange}
          onDurationChange={onDurationChange}
        />
      </FormGroup>

      <FormGroup title="Masuk dan pengawasan">
        <ExamSecuritySection
          token={token}
          proctorPin={proctorPin}
          onTokenChange={onTokenChange}
          onProctorPinChange={onProctorPinChange}
        />
        <PesertaModeSection initialValue={initialData?.peserta_mode ?? "bebas"} locked={!canRoster} />
      </FormGroup>

      <FormGroup title="Penilaian">
        <KkmField initialValue={initialData?.kkm ?? 75} locked={!canRoster} />
        {tipeUjian === "internal" && (
          <UlangUjianField
            initialEnabled={initialData?.ulang_aktif ?? false}
            initialThreshold={initialData?.ulang_batas_nilai ?? 75}
            initialMax={initialData?.ulang_maks ?? 1}
          />
        )}
        {tipeUjian === "internal" && <TampilkanSkorField initialValue={initialData?.tampilkan_skor !== false} />}
      </FormGroup>

      {/* Jarang diubah: dilipat. Isinya tetap terkirim bersama formulir walau tertutup. */}
      <details className="group rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block text-lg font-semibold">Lanjutan</span>
            <span className="mt-0.5 block text-sm text-[var(--color-text-muted)]">
              {[
                tipeUjian === "internal"
                  ? `${acakSoal || acakOpsi ? [acakSoal && "soal", acakOpsi && "opsi"].filter(Boolean).join(" & ") + " diacak" : "tanpa pengacakan"}`
                  : null,
                tipeUjian === "internal" ? `${soalPerHalaman} soal per halaman` : null,
                `${selectedExtensionCount} alat bantu`,
              ]
                .filter(Boolean)
                .join(" · ")
                .replace(/^./, (c) => c.toUpperCase())}
            </span>
          </span>
          <Icon name="chevd" size={18} className="shrink-0 text-[var(--color-text-muted)] transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-5 border-t border-[var(--color-border)] p-5">
          {tipeUjian === "internal" && (
            <ExamOrderSection
              acakSoal={acakSoal}
              acakOpsi={acakOpsi}
              soalPerHalaman={soalPerHalaman}
              onAcakSoalChange={onAcakSoalChange}
              onAcakOpsiChange={onAcakOpsiChange}
              onSoalPerHalamanChange={onSoalPerHalamanChange}
            />
          )}
          <ExamExtensionsSection
            extensionsOpen={extensionsOpen}
            selectedExtensions={selectedExtensions}
            selectedExtensionCount={selectedExtensionCount}
            onExtensionsOpenChange={onExtensionsOpenChange}
            onSelectedExtensionsChange={onSelectedExtensionsChange}
          />
          <MinigameField initialValue={initialData?.allow_minigame ?? false} locked={!canMinigame} />
        </div>
      </details>
    </div>
  );
}

function ExamIdentitySection({
  initialData,
  mapel,
  tipeUjian,
  onMapelChange,
  onTipeUjianChange,
}: {
  initialData?: Exam;
  mapel: string;
  tipeUjian: ExamType;
  onMapelChange: (value: string) => void;
  onTipeUjianChange: (value: ExamType) => void;
}) {
  return (
    <section className={SUB}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-2">
          <label htmlFor="mapel" className="block text-sm font-semibold text-[var(--color-text)]">
            Mata Pelajaran <span className="text-[var(--color-danger-fg)]">*</span>
          </label>
          <input
            id="mapel"
            name="mapel"
            value={mapel}
            onChange={(event) => onMapelChange(event.target.value)}
            required
            placeholder="Contoh: Sejarah Indonesia"
            className="w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/60 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        <ExamTypePicker value={tipeUjian} onChange={onTipeUjianChange} />

        {tipeUjian === "external" && (
          <div className="space-y-2 lg:col-span-2">
            <label htmlFor="link_eksternal" className="block text-sm font-semibold text-[var(--color-text)]">
              Link Eksternal <span className="text-[var(--color-danger-fg)]">*</span>
            </label>
            <input
              id="link_eksternal"
              name="link_eksternal"
              type="url"
              defaultValue={initialData?.link_eksternal || ""}
              required={tipeUjian === "external"}
              placeholder="https://forms.google.com/..."
              className="w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none transition-colors placeholder:text-[var(--color-text-muted)]/60 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
          </div>
        )}
      </div>
    </section>
  );
}

function ExamScheduleSection({
  initialData,
  waktuMulai,
  waktuSelesai,
  durasiUjian,
  perStudent,
  onWaktuMulaiChange,
  onWaktuSelesaiChange,
  onDurationChange,
}: {
  initialData?: Exam;
  waktuMulai: string;
  waktuSelesai: string;
  durasiUjian: number;
  perStudent: PerStudentTiming;
  onWaktuMulaiChange: (value: string) => void;
  onWaktuSelesaiChange: (value: string) => void;
  onDurationChange: (duration: number) => void;
}) {
  return (
    <section className={SUB}>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-sm text-[var(--color-text-muted)]">Durasi cepat</span>
        <DurationPresets value={durasiUjian} onChange={onDurationChange} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <DateTimeField
          id="waktu_mulai"
          label="Waktu Mulai"
          value={waktuMulai}
          onChange={onWaktuMulaiChange}
          required
        />
        <DurationField
          value={durasiUjian}
          onChange={onDurationChange}
          label={perStudent.enabled ? "Lama Jendela Mulai" : "Durasi Ujian"}
        />
        <DateTimeField
          id="waktu_selesai"
          label={perStudent.enabled ? "Batas Mulai" : "Waktu Selesai"}
          value={waktuSelesai}
          onChange={onWaktuSelesaiChange}
          required
        />
      </div>

      <PerStudentTimingField perStudent={perStudent} waktuSelesai={waktuSelesai} />

      <div className="mt-4 max-w-md space-y-2">
        <label htmlFor="durasi_minimal_tombol_selesai" className="block text-sm font-semibold text-[var(--color-text)]">
          Tombol selesai muncul setelah <span className="text-[var(--color-danger-fg)]">*</span>
        </label>
        <div className="flex rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] focus-within:border-[var(--color-primary-light)] focus-within:ring-1 focus-within:ring-[var(--color-primary-light)]">
          <input
            id="durasi_minimal_tombol_selesai"
            name="durasi_minimal_tombol_selesai"
            type="number"
            min="0"
            defaultValue={initialData?.durasi_minimal_tombol_selesai || 0}
            required
            className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-[var(--color-text)] outline-none"
          />
          <span className="border-l border-[var(--color-border)] px-3 py-2.5 text-sm text-[var(--color-text-muted)]">
            menit
          </span>
        </div>
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          Isi 0 jika siswa boleh mengumpulkan langsung setelah mulai.
          {perStudent.enabled ? " Dihitung sejak masing-masing siswa mulai." : ""}
        </p>
      </div>
    </section>
  );
}

function ExamSecuritySection({
  token,
  proctorPin,
  onTokenChange,
  onProctorPinChange,
}: {
  token: string;
  proctorPin: string;
  onTokenChange: (value: string) => void;
  onProctorPinChange: (value: string) => void;
}) {
  return (
    <section className={SUB}>
      <div className="grid gap-4 lg:grid-cols-2">
        <CodeInput
          id="token"
          label="Token Masuk"
          value={token}
          onChange={onTokenChange}
          onGenerate={() => onTokenChange(generateRandomCode())}
        />
        <CodeInput
          id="proctor_pin"
          label="Kode Pengawas"
          value={proctorPin}
          onChange={onProctorPinChange}
          onGenerate={() => onProctorPinChange(generateRandomCode())}
          hint="Dipakai untuk membuka layar siswa yang terkunci anti-cheat."
        />
      </div>
    </section>
  );
}

function ExamOrderSection({
  acakSoal,
  acakOpsi,
  soalPerHalaman,
  onAcakSoalChange,
  onAcakOpsiChange,
  onSoalPerHalamanChange,
}: {
  acakSoal: boolean;
  acakOpsi: boolean;
  soalPerHalaman: number;
  onAcakSoalChange: (checked: boolean) => void;
  onAcakOpsiChange: (checked: boolean) => void;
  onSoalPerHalamanChange: (value: number) => void;
}) {
  return (
    <section className={SUB}>
      <div className="mb-3">
        <SectionTitle title="Pengacakan dan tampilan soal" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ToggleRow
          title="Acak Soal"
          description="Urutan soal berbeda per siswa."
          checked={acakSoal}
          onChange={onAcakSoalChange}
        />
        <ToggleRow
          title="Acak Opsi"
          description="Posisi pilihan ganda diacak otomatis."
          checked={acakOpsi}
          onChange={onAcakOpsiChange}
        />
      </div>

      <SoalPerHalamanField value={soalPerHalaman} onChange={onSoalPerHalamanChange} />
    </section>
  );
}

const SOAL_PER_HALAMAN_OPTIONS = [2, 3, 4, 5, 10];

/**
 * "Soal per Halaman" opsional: tidak dicentang = 1 soal per halaman (tampilan
 * & navigasi seperti dulu); dicentang = pilih berapa soal per halaman.
 */
function SoalPerHalamanField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const enabled = value > 1;
  // Ingat pilihan terakhir agar centang ulang tidak mereset angkanya.
  const [lastChoice, setLastChoice] = useState(enabled ? value : 2);

  return (
    <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span className="min-w-0">
          <span className="block text-sm font-bold text-[var(--color-text)]">Beberapa Soal per Halaman</span>
          <span className="mt-1 block text-xs leading-relaxed text-[var(--color-text-muted)]">
            Tampilkan beberapa soal sekaligus dalam satu halaman. Bila tidak dicentang, siswa mengerjakan satu soal per
            halaman seperti biasa.
          </span>
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onChange(event.target.checked ? lastChoice : 1)}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
        />
      </label>

      {enabled && (
        <div className="mt-4 border-t border-[var(--color-border)] pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="soal_per_halaman_select" className="text-sm font-semibold text-[var(--color-text)]">
              Jumlah soal per halaman
            </label>
            <select
              id="soal_per_halaman_select"
              value={value}
              onChange={(event) => {
                const n = Number(event.target.value);
                setLastChoice(n);
                onChange(n);
              }}
              className="h-11 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-sm font-semibold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            >
              {SOAL_PER_HALAMAN_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} soal
                </option>
              ))}
            </select>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
            Soal berantai (stimulus bersama) selalu digabung utuh walau melebihi angka ini.
          </p>
        </div>
      )}
    </div>
  );
}

function PesertaModeSection({ initialValue, locked = false }: { initialValue: "bebas" | "roster"; locked?: boolean }) {
  // Paket gratis: mode 'roster' dikunci → paksa 'bebas'.
  const [mode, setMode] = useState<"bebas" | "roster">(locked ? "bebas" : initialValue);

  const options: { value: "bebas" | "roster"; title: string; description: string }[] = [
    {
      value: "bebas",
      title: "Bebas",
      description: "Siswa mengetik nama & kelas sendiri (seperti biasa).",
    },
    {
      value: "roster",
      title: "Dari roster",
      description: "Nama wajib cocok dengan daftar kelas di menu Roster. Rekap bebas typo.",
    },
  ];

  return (
    <section className={SUB}>
      <input type="hidden" name="peserta_mode" value={mode} />
      <div className="mb-3">
        <SectionTitle title="Identitas peserta" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const active = mode === option.value;
          const optLocked = locked && option.value === "roster";
          return (
            <button
              key={option.value}
              type="button"
              disabled={optLocked}
              title={optLocked ? "Tersedia mulai paket Basic" : undefined}
              onClick={() => !optLocked && setMode(option.value)}
              className={`rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? "border-[var(--color-primary-light)] bg-[var(--color-accent-bg)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  {option.title}
                  {optLocked && <PlanLockBadge plan="Basic" />}
                </span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                    active
                      ? "border-[var(--color-primary-light)] bg-[var(--color-primary-light)]"
                      : "border-[var(--color-border)]"
                  }`}
                >
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
                {option.description}
              </p>
            </button>
          );
        })}
      </div>

      {locked && (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          Mode roster (kunci nama peserta ke daftar kelas) tersedia mulai paket{" "}
          <span className="font-semibold">Basic</span>. Upgrade paket untuk mengaktifkannya.
        </p>
      )}
      {!locked && mode === "roster" && (
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">
          Pastikan roster kelas sudah diisi lewat menu <span className="font-semibold">Roster</span> di sidebar.
          Nama yang tidak terdaftar tidak bisa masuk ujian ini.
        </p>
      )}
    </section>
  );
}

function TampilkanSkorField({ initialValue }: { initialValue: boolean }) {
  const [on, setOn] = useState(initialValue);
  return (
    <section className={SUB}>
      <input type="hidden" name="tampilkan_skor" value={on ? "true" : "false"} />
      <div className="mb-3">
        <SectionTitle title="Skor untuk siswa" />
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--color-text)]">
            Tampilkan skor ke siswa setelah selesai
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {on
              ? "Siswa langsung melihat skornya di halaman “Ujian Selesai”."
              : "Skor disembunyikan dari siswa. Nilai tetap tersimpan dan bisa dilihat guru di rekap hasil."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Tampilkan skor ke siswa setelah selesai"
          onClick={() => setOn((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? "bg-emerald-600" : "bg-[var(--color-border)]"}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </button>
      </div>
    </section>
  );
}

function MinigameField({ initialValue, locked = false }: { initialValue: boolean; locked?: boolean }) {
  // Paket non-Pro: minigame dikunci → paksa nonaktif.
  const [on, setOn] = useState(locked ? false : initialValue);
  return (
    <section className={SUB}>
      <input type="hidden" name="allow_minigame" value={on ? "true" : "false"} />
      <div className="mb-3">
        <SectionTitle title="Minigame di ruang tunggu" />
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
            Izinkan minigame di layar tunggu
            {locked && <PlanLockBadge plan="Pro" />}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {locked
              ? "Minigame ruang tunggu tersedia mulai paket Pro. Upgrade paket untuk mengaktifkannya."
              : "Setelah mengumpulkan, siswa boleh main game ringan (2048, Snake, dll.) sambil menunggu kode keluar SEB. Murni hiburan & berjalan lokal di perangkat — tidak memengaruhi nilai atau server. Default: nonaktif."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          disabled={locked}
          aria-label="Izinkan minigame saat menunggu"
          title={locked ? "Tersedia mulai paket Pro" : undefined}
          onClick={() => !locked && setOn((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${on ? "bg-emerald-600" : "bg-[var(--color-border)]"}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </button>
      </div>
    </section>
  );
}

function UlangUjianField({
  initialEnabled,
  initialThreshold,
  initialMax,
}: {
  initialEnabled: boolean;
  initialThreshold: number;
  initialMax: number;
}) {
  const [on, setOn] = useState(initialEnabled);
  const [threshold, setThreshold] = useState<number | "">(initialThreshold);
  const [maxRetakes, setMaxRetakes] = useState(initialMax);

  return (
    <section className={SUB}>
      <input type="hidden" name="ulang_aktif" value={on ? "true" : "false"} />
      <input type="hidden" name="ulang_batas_nilai" value={threshold === "" ? 75 : threshold} />
      <input type="hidden" name="ulang_maks" value={maxRetakes} />
      <div className="mb-3">
        <SectionTitle title="Pengulangan ujian" />
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--color-text)]">Izinkan siswa mengulang ujian</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            Siswa yang nilainya di bawah batas bisa langsung mengulang dari halaman selesai, selama waktu ujian masih
            ada. Yang disimpan adalah nilai tertinggi dari semua percobaan.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Izinkan siswa mengulang ujian"
          onClick={() => setOn((v) => !v)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? "bg-emerald-600" : "bg-[var(--color-border)]"}`}
        >
          <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </button>
      </div>

      {on && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <span className="block text-sm font-bold text-[var(--color-text)]">Batas nilai</span>
            <span className="mt-1 block text-xs leading-5 text-[var(--color-text-muted)]">
              Nilai di bawah angka ini boleh mengulang. Default 75.
            </span>
            <input
              id="ulang_batas_nilai_input"
              type="number"
              min={0}
              max={100}
              value={threshold}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === "") return setThreshold("");
                setThreshold(Math.max(0, Math.min(100, Math.round(Number(raw)))));
              }}
              onWheel={(event) => event.currentTarget.blur()}
              className="mt-3 h-11 w-24 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-center text-xl font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
          </label>

          <label className="block rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <span className="block text-sm font-bold text-[var(--color-text)]">Maksimal mengulang</span>
            <span className="mt-1 block text-xs leading-5 text-[var(--color-text-muted)]">
              Berapa kali siswa boleh mengulang (di luar percobaan pertama).
            </span>
            <select
              id="ulang_maks_select"
              value={maxRetakes}
              onChange={(event) => setMaxRetakes(Number(event.target.value))}
              className="mt-3 h-11 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface-light)] px-3 text-sm font-semibold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} kali
                </option>
              ))}
            </select>
          </label>

          <p className="text-xs leading-relaxed text-[var(--color-text-muted)] sm:col-span-2">
            Tidak berlaku untuk ujian yang memuat soal essay (nilainya baru final setelah dikoreksi).
          </p>
        </div>
      )}
    </section>
  );
}

function KkmField({ initialValue, locked = false }: { initialValue: number; locked?: boolean }) {
  // Paket gratis: KKM custom dikunci → tetap default 75.
  const [kkm, setKkm] = useState<number | "">(locked ? 75 : initialValue);
  return (
    <section className={SUB}>
      <div className="mb-3 flex items-center gap-2">
        <SectionTitle title="KKM (batas lulus)" />
        {locked && <PlanLockBadge plan="Basic" />}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <input
          type="number"
          name="kkm"
          min={0}
          max={100}
          value={kkm}
          disabled={locked}
          title={locked ? "Atur KKM custom mulai paket Basic" : undefined}
          onChange={(event) => setKkm(event.target.value === "" ? "" : Number(event.target.value))}
          onWheel={(event) => event.currentTarget.blur()}
          className="h-12 w-24 shrink-0 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-center text-2xl font-bold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60"
        />
        <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
          {locked ? (
            <>
              Kriteria Ketuntasan Minimal dikunci di <span className="font-semibold">75</span> pada paket gratis.
              Atur KKM custom &amp; tandai <span className="font-semibold text-[var(--color-danger-fg)]">Remedial</span>{" "}
              mulai paket <span className="font-semibold">Basic</span>.
            </>
          ) : (
            <>
              Kriteria Ketuntasan Minimal (0–100). Skor di bawah nilai ini ditandai{" "}
              <span className="font-semibold text-[var(--color-danger-fg)]">Remedial</span> di rekap &amp; export Excel. Default 75.
            </>
          )}
        </p>
      </div>
    </section>
  );
}

function KategoriField({ initialValue }: { initialValue: ExamCategory }) {
  const [kategori, setKategori] = useState<ExamCategory>(initialValue);
  const order: ExamCategory[] = ["ulangan_harian", "sts", "sas", "remedial"];
  return (
    <section className={SUB}>
      <input type="hidden" name="kategori" value={kategori} />
      <div className="mb-3">
        <SectionTitle title="Kategori" />
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {order.map((value) => {
          const active = kategori === value;
          const { short, full } = EXAM_CATEGORY_LABELS[value];
          return (
            <button
              key={value}
              type="button"
              onClick={() => setKategori(value)}
              className={`rounded-lg border p-4 text-left transition-colors ${
                active
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]/50"
              }`}
            >
              <span className={`block text-sm font-bold ${active ? "text-[var(--color-primary-light)]" : "text-[var(--color-text)]"}`}>
                {short}
              </span>
              <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{full}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Pilih folder sekolah (mis. "ASAS 2026"). Hanya tampil bila admin sudah membuat folder. */
function FolderField({ folders, initialValue }: { folders: ExamFolder[]; initialValue: string }) {
  const known = folders.some((f) => f.id === initialValue);
  const [folderId, setFolderId] = useState(known ? initialValue : "");
  return (
    <section className={SUB}>
      <div className="mb-3">
        <SectionTitle title="Folder" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <select
          name="folder_id"
          value={folderId}
          onChange={(event) => setFolderId(event.target.value)}
          aria-label="Folder ujian"
          className="h-11 w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)] sm:max-w-xs"
        >
          <option value="">Tanpa folder</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.nama}
            </option>
          ))}
        </select>
        <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
          Kelompokkan ujian semua mapel dalam satu folder, mis. <span className="font-semibold">ASAS 2026</span>. Folder
          dibuat oleh admin sekolah.
        </p>
      </div>
    </section>
  );
}

function ExamExtensionsSection({
  extensionsOpen,
  selectedExtensions,
  selectedExtensionCount,
  onExtensionsOpenChange,
  onSelectedExtensionsChange,
}: {
  extensionsOpen: boolean;
  selectedExtensions: Set<string>;
  selectedExtensionCount: number;
  onExtensionsOpenChange: (next: boolean | ((value: boolean) => boolean)) => void;
  onSelectedExtensionsChange: (extensions: Set<string>) => void;
}) {
  return (
    <section className={SUB}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          <SectionTitle title="Alat bantu siswa" />
          <span className="mt-0.5 block text-sm text-[var(--color-text-muted)]">
            {selectedExtensionCount} dari {AVAILABLE_EXTENSIONS.length} alat dipilih
          </span>
        </span>
        <button
          type="button"
          aria-expanded={extensionsOpen}
          onClick={() => onExtensionsOpenChange((value) => !value)}
          className="focus-ring rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--color-surface-hover)]"
        >
          {extensionsOpen ? "Tutup" : "Pilih alat"}
        </button>
      </div>

      {extensionsOpen && (
        <div className="mt-4 space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSelectedExtensionsChange(new Set(AVAILABLE_EXTENSIONS.map((extension) => extension.id)))}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold transition-colors hover:border-[var(--color-primary-light)]"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={() => onSelectedExtensionsChange(new Set())}
              className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-danger-fg)] transition-colors hover:bg-[var(--color-danger-bg)]"
            >
              Hapus Semua
            </button>
          </div>

          <div className="space-y-5">
            {EXTENSION_CATEGORIES.map((category) => {
              const categoryExtensions = AVAILABLE_EXTENSIONS.filter((extension) => extension.category === category.id);
              if (categoryExtensions.length === 0) return null;

              return (
                <div key={category.id} className="space-y-3">
                  <h3 className="border-b border-[var(--color-border)] pb-2 text-sm font-bold text-[var(--color-text)]">
                    {category.label}
                  </h3>
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {categoryExtensions.map((extension) => {
                      const isSelected = selectedExtensions.has(extension.id);
                      return (
                        <label
                          key={extension.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                            isSelected
                              ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                              : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary-light)]"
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
                            className="mt-1 h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-[var(--color-text)]">
                              {extension.label}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-[var(--color-text-muted)]">
                              {extension.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** Tombol simpan selalu di tempat yang sama: menempel di bawah formulir. */
function SaveBar({
  basePath,
  currentKategori,
  isEditing,
  isPending,
  dirty,
  missingItems,
}: {
  basePath: string;
  currentKategori: ExamCategory;
  isEditing: boolean;
  isPending: boolean;
  dirty: boolean;
  missingItems: string[];
}) {
  const note =
    missingItems.length > 0
      ? `Lengkapi: ${missingItems.join(", ")}`
      : isEditing
        ? dirty
          ? "Ada perubahan yang belum disimpan"
          : "Belum ada perubahan"
        : "Siap disimpan";
  const alert = missingItems.length > 0 || (isEditing && dirty);
  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-5 py-3.5 shadow-[0_-4px_16px_rgba(20,27,56,0.06)]">
      <span className="inline-flex min-w-0 items-center gap-2 text-sm text-[var(--color-text-muted)]" aria-live="polite">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${
            missingItems.length > 0
              ? "bg-[var(--color-danger)]"
              : alert
                ? "bg-[var(--color-primary)]"
                : "bg-[var(--color-border-light)]"
          }`}
        />
        {note}
      </span>
      <div className="flex gap-2.5">
        <Link
          href={`${basePath}?kategori=${currentKategori}`}
          className="focus-ring inline-flex h-10 items-center rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 text-[15px] font-medium hover:bg-[var(--color-surface-hover)]"
        >
          Batal
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="focus-ring inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--color-primary)] px-5 text-[15px] font-medium text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Menyimpan…" : isEditing ? "Simpan pengaturan" : "Simpan ujian"}
        </button>
      </div>
    </div>
  );
}

/** Kesiapan ujian: yang wajib diisi tampil sebagai daftar periksa di samping formulir. */
function ExamReadinessPanel({
  mapel,
  tipeUjian,
  token,
  proctorPin,
  waktuMulai,
  waktuSelesai,
  durasiUjian,
  durasiPerSiswa,
}: {
  mapel: string;
  tipeUjian: ExamType;
  token: string;
  proctorPin: string;
  waktuMulai: string;
  waktuSelesai: string;
  durasiUjian: number;
  durasiPerSiswa: number | null;
}) {
  const checks = [
    { ok: !!mapel.trim(), title: "Mata pelajaran", sub: mapel.trim() || "Belum diisi" },
    {
      ok: !!waktuMulai && !!waktuSelesai,
      title: "Jadwal",
      sub:
        waktuMulai && waktuSelesai
          ? `${formatCompactDateTime(waktuMulai)} · ${durasiPerSiswa ? `${durasiPerSiswa} menit/siswa` : `${durasiUjian || 0} menit`}`
          : "Waktu mulai dan selesai belum diisi",
    },
    { ok: !!token.trim(), title: "Token masuk", sub: token.trim() || "Belum dibuat", mono: !!token.trim() },
    { ok: !!proctorPin.trim(), title: "Kode Pengawas", sub: proctorPin.trim() || "Belum dibuat", mono: !!proctorPin.trim() },
    { ok: true, title: "Tempat mengerjakan", sub: tipeUjian === "internal" ? "Di ujiancbt.space" : "Link eksternal" },
  ];
  const ready = checks.filter((c) => c.ok).length;
  return (
    <aside className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 xl:sticky xl:top-24">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Kesiapan ujian</h2>
        <span className="text-sm text-[var(--color-text-muted)]">
          {ready} dari {checks.length} siap
        </span>
      </div>
      <ul className="mt-3">
        {checks.map((c) => (
          <li key={c.title} className="flex gap-3 border-t border-[var(--color-border)] py-3 first:border-t-0">
            {c.ok ? (
              <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#1f7a4f] text-white">
                <Icon name="check" size={13} strokeWidth={3} />
              </span>
            ) : (
              <span aria-hidden="true" className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-danger)] text-[13px] font-semibold text-[var(--color-danger-fg)]">
                !
              </span>
            )}
            <div className="min-w-0">
              <span className="block font-medium">
                {c.title}
                <span className="sr-only">{c.ok ? " — siap" : " — belum siap"}</span>
              </span>
              <span
                className={`block truncate text-sm ${c.ok ? "text-[var(--color-text-muted)]" : "text-[var(--color-danger-fg)]"} ${c.mono ? "font-mono" : ""}`}
              >
                {c.sub}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** Bagian di dalam satu kartu kelompok: dipisah garis tipis, tanpa kartu sendiri. */
const SUB = "border-t border-[var(--color-border)] pt-5 first:border-t-0 first:pt-0";

function SectionTitle({ title }: { title: string }) {
  return <h3 className="text-base font-semibold">{title}</h3>;
}

/** Satu kartu kelompok pengaturan (Dasar, Jadwal, Masuk dan pengawasan, Penilaian). */
function FormGroup({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function ExamTypePicker({
  value,
  onChange,
}: {
  value: ExamType;
  onChange: (value: ExamType) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="block text-sm font-semibold text-[var(--color-text)]">
        Tipe Ujian <span className="text-[var(--color-danger-fg)]">*</span>
      </span>
      <div className="grid grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
        {[
          { value: "internal" as const, label: "Internal" },
          { value: "external" as const, label: "External" },
        ].map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={value === item.value}
            onClick={() => onChange(item.value)}
            className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
              value === item.value
                ? "bg-[var(--color-primary)] text-white"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DurationPresets({
  value,
  onChange,
}: {
  value: number;
  onChange: (duration: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {durationPresets.map((duration) => (
        <button
          key={duration}
          type="button"
          onClick={() => onChange(duration)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            value === duration
              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
              : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
          }`}
        >
          {duration} m
        </button>
      ))}
    </div>
  );
}

// Picker waktu: tanggal native + dropdown JAM (00–23) + dropdown MENIT kelipatan 5.
// Pakai <select> (bukan step datetime-local native) agar interval 5 menit dijamin
// di semua perangkat, termasuk HP yang sering mengabaikan atribut `step`.
const MINUTE_STEP5 = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];
function DateTimeField({
  id,
  label,
  value,
  onChange,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  // value: "YYYY-MM-DDTHH:MM" (datetime-local) atau "".
  const [datePart = "", timePart = ""] = value ? value.split("T") : [];
  const [hh = "", mm = ""] = timePart ? timePart.split(":") : [];

  const pad = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const compose = (d: string, h: string, m: string) =>
    d ? `${d}T${(h || "00").padStart(2, "0")}:${(m || "00").padStart(2, "0")}` : "";

  const hours = Array.from({ length: 24 }, (_, i) => pad(i));
  // Sertakan menit non-kelipatan-5 (mis. dari hitung durasi) agar tetap tampil.
  const minutes = mm && !MINUTE_STEP5.includes(mm) ? [...MINUTE_STEP5, mm].sort() : MINUTE_STEP5;

  const selectCls =
    "rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-2 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]";

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text)]">
        {label} {required && <span className="text-[var(--color-danger-fg)]">*</span>}
      </label>
      <div className="space-y-2">
        {/* Tanggal: baris sendiri (full width) agar tak terpotong di kolom sempit. */}
        <input
          id={id}
          type="date"
          value={datePart}
          onChange={(e) => onChange(e.target.value ? compose(e.target.value, hh, mm) : "")}
          required={required}
          className="w-full rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
        {/* Jam : Menit */}
        <div className="flex items-center gap-2">
          <select
            aria-label={`${label} — jam`}
            value={hh}
            onChange={(e) => onChange(compose(datePart || today, e.target.value, mm))}
            className={`${selectCls} min-w-0 flex-1`}
          >
            <option value="" disabled>jam</option>
            {hours.map((h) => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>
          <span className="font-semibold text-[var(--color-text-muted)]">:</span>
          <select
            aria-label={`${label} — menit`}
            value={mm}
            onChange={(e) => onChange(compose(datePart || today, hh, e.target.value))}
            className={`${selectCls} min-w-0 flex-1`}
          >
            <option value="" disabled>menit</option>
            {minutes.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

function DurationField({
  value,
  onChange,
  label = "Durasi Ujian",
}: {
  value: number;
  onChange: (duration: number) => void;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor="durasi_auto" className="block text-sm font-semibold text-[var(--color-text)]">
        {label}
      </label>
      <div className="flex rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] focus-within:border-[var(--color-primary-light)] focus-within:ring-1 focus-within:ring-[var(--color-primary-light)]">
        <input
          id="durasi_auto"
          type="number"
          min="1"
          value={value}
          onChange={(event) => onChange(parseInt(event.target.value) || 0)}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-[var(--color-text)] outline-none"
        />
        <span className="border-l border-[var(--color-border)] px-3 py-2.5 text-sm text-[var(--color-text-muted)]">
          menit
        </span>
      </div>
    </div>
  );
}

/** "HH.MM" dari nilai datetime-local ("YYYY-MM-DDTHH:MM") + menit tambahan. */
function clockAfter(datetimeLocal: string, addMinutes: number): string {
  if (!datetimeLocal) return "";
  const d = new Date(datetimeLocal);
  if (Number.isNaN(d.getTime())) return "";
  d.setMinutes(d.getMinutes() + addMinutes);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

function PerStudentTimingField({
  perStudent,
  waktuSelesai,
}: {
  perStudent: PerStudentTiming;
  waktuSelesai: string;
}) {
  const { enabled, minutes, onEnabledChange, onMinutesChange } = perStudent;
  const batasMulai = clockAfter(waktuSelesai, 0);
  const palingLambat = clockAfter(waktuSelesai, minutes || 0);

  return (
    <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onEnabledChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]"
        />
        <span>
          <span className="block text-sm font-semibold text-[var(--color-text)]">
            Waktu dihitung sejak siswa mulai
          </span>
          <span className="block text-xs leading-5 text-[var(--color-text-muted)]">
            Siswa yang telat masuk tetap mendapat durasi penuh. Bila mati, semua siswa berhenti di jam selesai.
          </span>
        </span>
      </label>

      {enabled && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start">
          <div className="space-y-2">
            <label htmlFor="durasi_per_siswa_input" className="block text-sm font-semibold text-[var(--color-text)]">
              Durasi per siswa <span className="text-[var(--color-danger-fg)]">*</span>
            </label>
            <div className="flex rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface-light)] focus-within:border-[var(--color-primary-light)] focus-within:ring-1 focus-within:ring-[var(--color-primary-light)]">
              <input
                id="durasi_per_siswa_input"
                type="number"
                min="1"
                max="1440"
                required
                value={minutes || ""}
                onChange={(event) => onMinutesChange(parseInt(event.target.value) || 0)}
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-[var(--color-text)] outline-none"
              />
              <span className="border-l border-[var(--color-border)] px-3 py-2.5 text-sm text-[var(--color-text-muted)]">
                menit
              </span>
            </div>
          </div>
          <div className="rounded-lg bg-[var(--color-info-bg)] px-3 py-2.5 text-xs leading-5 text-[var(--color-text-muted)]">
            Jam mulai–selesai di atas menjadi <strong className="text-[var(--color-text)]">batas waktu untuk mulai</strong>.
            Contoh: siswa mulai 10.20 dengan durasi {minutes || 0} menit → selesai {clockAfter("2000-01-01T10:20", minutes || 0)}.
            {batasMulai && (
              <>
                {" "}Lewat pukul <strong className="text-[var(--color-text)]">{batasMulai}</strong> siswa baru tidak bisa mulai;
                ujian paling lambat berakhir pukul <strong className="text-[var(--color-text)]">{palingLambat}</strong>.
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CodeInput({
  id,
  label,
  value,
  onChange,
  onGenerate,
  hint,
}: {
  id: "token" | "proctor_pin";
  label: string;
  value: string;
  onChange: (value: string) => void;
  onGenerate: () => void;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--color-text)]">
        {label} <span className="text-[var(--color-danger-fg)]">*</span>
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          name={id}
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          required
          className="min-w-0 flex-1 rounded-lg border border-[var(--color-border-light)] bg-[var(--color-surface)] px-4 py-2.5 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
        />
        <button
          type="button"
          onClick={onGenerate}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold transition-colors hover:border-[var(--color-primary-light)] hover:bg-[var(--color-surface-hover)]"
        >
          Generate
        </button>
      </div>
      {hint && <p className="text-xs leading-5 text-[var(--color-text-muted)]">{hint}</p>}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:border-[var(--color-primary-light)]">
      <span>
        <span className="block text-sm font-bold text-[var(--color-text)]">{title}</span>
        <span className="mt-1 block text-xs leading-5 text-[var(--color-text-muted)]">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
      />
    </label>
  );
}

