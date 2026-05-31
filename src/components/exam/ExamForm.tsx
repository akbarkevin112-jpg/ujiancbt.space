"use client";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { useActionState, useState, useEffect } from "react";
import Link from "next/link";
import { createExam, updateExam, type ActionResponse } from "@/app/actions/exam";
import type { Exam, ExamType } from "@/types";
import { AVAILABLE_EXTENSIONS, EXTENSION_CATEGORIES } from "@/lib/extensions";

const generateRandomCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

interface ExamFormProps {
  initialData?: Exam;
  basePath: string; // e.g., "/admin/exams" atau "/teacher/exams"
}

export default function ExamForm({ initialData, basePath }: ExamFormProps) {
  const isEditing = !!initialData;
  const action = isEditing ? updateExam.bind(null, initialData.id) : createExam;
  const [state, formAction, isPending] = useActionState<ActionResponse, FormData>(action, {});
  // Form State
  const [tipeUjian, setTipeUjian] = useState<ExamType>(initialData?.tipe_ujian || "internal");
  const [token, setToken] = useState(initialData?.token || "");
  const [exitCode, setExitCode] = useState(initialData?.exit_code || "");
  const [proctorPin, setProctorPin] = useState(initialData?.proctor_pin || "");
  
  // Randomization State
  const [acakSoal, setAcakSoal] = useState(initialData?.acak_soal || false);
  const [acakOpsi, setAcakOpsi] = useState(initialData?.acak_opsi || false);
  
  // Extension State
  const [selectedExtensions, setSelectedExtensions] = useState<Set<string>>(
    new Set(initialData?.allowed_extensions || [])
  );

  // Helper untuk format local time ke string YYYY-MM-DDThh:mm
  const formatLocalToDatetimeLocal = (date: Date) => {
    if (!date || isNaN(date.getTime())) return "";
    const tzOffset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
  };

  // Date Time Logic
  const [waktuMulai, setWaktuMulai] = useState(
    initialData?.waktu_mulai ? formatLocalToDatetimeLocal(new Date(initialData.waktu_mulai)) : ""
  );
  const [waktuSelesai, setWaktuSelesai] = useState(
    initialData?.waktu_selesai ? formatLocalToDatetimeLocal(new Date(initialData.waktu_selesai)) : ""
  );

  // Hitung durasi awal
  const getInitialDurasi = () => {
    if (initialData?.waktu_mulai && initialData?.waktu_selesai) {
      const s = new Date(initialData.waktu_mulai);
      const e = new Date(initialData.waktu_selesai);
      return Math.round((e.getTime() - s.getTime()) / 60000);
    }
    return 120; // Default 120 menit
  };
  const [durasiUjian, setDurasiUjian] = useState(getInitialDurasi());

  const handleWaktuMulaiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setWaktuMulai(val);
    if (val && durasiUjian > 0) {
      const start = new Date(val);
      const end = new Date(start.getTime() + durasiUjian * 60000);
      setWaktuSelesai(formatLocalToDatetimeLocal(end));
    }
  };

  const handleDurasiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const dur = parseInt(e.target.value) || 0;
    setDurasiUjian(dur);
    if (waktuMulai && dur > 0) {
      const start = new Date(waktuMulai);
      const end = new Date(start.getTime() + dur * 60000);
      setWaktuSelesai(formatLocalToDatetimeLocal(end));
    }
  };

  const handleWaktuSelesaiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setWaktuSelesai(val);
    if (val && waktuMulai) {
      const start = new Date(waktuMulai);
      const end = new Date(val);
      const diffMins = Math.round((end.getTime() - start.getTime()) / 60000);
      if (diffMins > 0) setDurasiUjian(diffMins);
    }
  };

  return (
    <form action={formAction} className="space-y-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8">
      <h2 className="text-xl font-bold">{isEditing ? "Edit Ujian" : "Buat Ujian Baru"}</h2>

      {state.error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {state.error}
        </div>
      )}

      {/* Hidden inputs for real ISO string data and booleans */}
      <input type="hidden" name="waktu_mulai" value={waktuMulai ? new Date(waktuMulai).toISOString() : ""} />
      <input type="hidden" name="waktu_selesai" value={waktuSelesai ? new Date(waktuSelesai).toISOString() : ""} />
      <input type="hidden" name="acak_soal" value={acakSoal ? "true" : "false"} />
      <input type="hidden" name="acak_opsi" value={acakOpsi ? "true" : "false"} />

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Mapel */}
        <div className="space-y-2">
          <label htmlFor="mapel" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Mata Pelajaran <span className="text-red-400">*</span>
          </label>
          <input
            id="mapel"
            name="mapel"
            defaultValue={initialData?.mapel}
            required
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          />
        </div>

        {/* Tipe Ujian */}
        <div className="space-y-2">
          <label htmlFor="tipe_ujian" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Tipe Ujian <span className="text-red-400">*</span>
          </label>
          <select
            id="tipe_ujian"
            name="tipe_ujian"
            value={tipeUjian}
            onChange={(e) => setTipeUjian(e.target.value as ExamType)}
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
          >
            <option value="internal">Internal (Soal CBT Lokal)</option>
            <option value="external">External (Link Google Form dll)</option>
          </select>
        </div>

        {/* Link Eksternal (Hanya muncul jika external) */}
        {tipeUjian === "external" && (
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="link_eksternal" className="block text-sm font-medium text-[var(--color-text-muted)]">
              Link Eksternal <span className="text-red-400">*</span>
            </label>
            <input
              id="link_eksternal"
              name="link_eksternal"
              type="url"
              defaultValue={initialData?.link_eksternal || ""}
              required={tipeUjian === "external"}
              placeholder="https://forms.google.com/..."
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
          </div>
        )}

        {/* --- Blok Pengaturan Pengacakan --- */}
        {tipeUjian === "internal" && (
          <div className="sm:col-span-2 space-y-4 rounded-lg border border-amber-200 bg-amber-50/50 p-5">
            <div>
              <h3 className="text-sm font-bold text-amber-900">Pengaturan Pengacakan (Keamanan)</h3>
              <p className="text-xs text-amber-700/80">Cegah kecurangan dengan mengacak urutan soal dan opsi per siswa.</p>
            </div>
            
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-amber-200 bg-white p-3 shadow-sm hover:border-amber-400">
                <input
                  type="checkbox"
                  checked={acakSoal}
                  onChange={(e) => setAcakSoal(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-amber-900">Acak Urutan Soal</span>
                  <span className="text-[10px] text-amber-700">Setiap siswa mendapat urutan berbeda</span>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-amber-200 bg-white p-3 shadow-sm hover:border-amber-400">
                <input
                  type="checkbox"
                  checked={acakOpsi}
                  onChange={(e) => setAcakOpsi(e.target.checked)}
                  className="h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-amber-900">Acak Pilihan Ganda</span>
                  <span className="text-[10px] text-amber-700">Posisi opsi A,B,C,D diacak otomatis</span>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* --- Blok Pengaturan Waktu --- */}
        <div className="sm:col-span-2 space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--color-text)]">Pengaturan Waktu Pelaksanaan</h3>
            <span className="text-xs text-[var(--color-text-muted)]">Otomatis dihitung berdasarkan durasi</span>
          </div>
          
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="space-y-2">
              <label htmlFor="waktu_mulai" className="block text-sm font-medium text-[var(--color-text-muted)]">
                Waktu Mulai <span className="text-red-400">*</span>
              </label>
              <input
                id="waktu_mulai"
                type="datetime-local"
                value={waktuMulai}
                onChange={handleWaktuMulaiChange}
                required
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="durasi_auto" className="block text-sm font-medium text-[var(--color-text-muted)]">
                Durasi Ujian (Menit)
              </label>
              <input
                id="durasi_auto"
                type="number"
                min="1"
                value={durasiUjian}
                onChange={handleDurasiChange}
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="waktu_selesai" className="block text-sm font-medium text-[var(--color-text-muted)]">
                Waktu Selesai <span className="text-red-400">*</span>
              </label>
              <input
                id="waktu_selesai"
                type="datetime-local"
                value={waktuSelesai}
                onChange={handleWaktuSelesaiChange}
                required
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
              />
            </div>
          </div>

          {/* Durasi Minimal Tombol Selesai */}
          <div className="border-t border-[var(--color-border)] pt-4 mt-2">
            <div className="space-y-2 sm:w-2/3">
              <label htmlFor="durasi_minimal_tombol_selesai" className="block text-sm font-medium text-[var(--color-text-muted)]">
                Durasi Minimal Tombol Selesai Muncul (menit) <span className="text-red-400">*</span>
              </label>
              <input
                id="durasi_minimal_tombol_selesai"
                name="durasi_minimal_tombol_selesai"
                type="number"
                min="0"
                defaultValue={initialData?.durasi_minimal_tombol_selesai || 0}
                required
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
              />
              <p className="text-xs text-[var(--color-text-muted)]">Waktu minimal sebelum siswa bisa mengklik tombol Selesai. Isi 0 jika tombol langsung muncul.</p>
            </div>
          </div>
        </div>
        {/* --- End Blok Pengaturan Waktu --- */}

        {/* Token */}
        <div className="space-y-2">
          <label htmlFor="token" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Token Masuk <span className="text-red-400">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="token"
              name="token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
              className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <button
              type="button"
              onClick={() => setToken(generateRandomCode())}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold hover:bg-[var(--color-border)] transition-colors"
            >
              Generate
            </button>
          </div>
        </div>

        {/* Exit Code */}
        <div className="space-y-2">
          <label htmlFor="exit_code" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Exit Code <span className="text-red-400">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="exit_code"
              name="exit_code"
              value={exitCode}
              onChange={(e) => setExitCode(e.target.value)}
              required
              className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <button
              type="button"
              onClick={() => setExitCode(generateRandomCode())}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold hover:bg-[var(--color-border)] transition-colors"
            >
              Generate
            </button>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">Kode untuk menyelesaikan ujian.</p>
        </div>

        {/* Kode Pengawas */}
        <div className="space-y-2">
          <label htmlFor="proctor_pin" className="block text-sm font-medium text-[var(--color-text-muted)]">
            Kode Pengawas <span className="text-red-400">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="proctor_pin"
              name="proctor_pin"
              value={proctorPin}
              onChange={(e) => setProctorPin(e.target.value)}
              required
              className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 font-mono text-sm uppercase text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <button
              type="button"
              onClick={() => setProctorPin(generateRandomCode())}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-semibold hover:bg-[var(--color-border)] transition-colors"
            >
              Generate
            </button>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">Kode untuk membuka layar ujian siswa jika terdeteksi curang.</p>
        </div>
      </div>

      {/* --- Blok Alat Bantu Ujian (Ekstensi) --- */}
      <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--color-text)]">Alat Bantu Ujian (Ekstensi)</h3>
            <p className="text-xs text-[var(--color-text-muted)]">Pilih alat bantu yang boleh diakses siswa selama ujian ini.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelectedExtensions(new Set(AVAILABLE_EXTENSIONS.map(e => e.id)))}
              className="rounded bg-[var(--color-surface-light)] px-2 py-1 text-xs font-semibold hover:bg-[var(--color-border)] transition-colors"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={() => setSelectedExtensions(new Set())}
              className="rounded bg-[var(--color-surface-light)] px-2 py-1 text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors"
            >
              Hapus Semua
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {EXTENSION_CATEGORIES.map(category => {
            const categoryExtensions = AVAILABLE_EXTENSIONS.filter(ext => ext.category === category.id);
            if (categoryExtensions.length === 0) return null;

            return (
              <div key={category.id} className="space-y-3">
                <h4 className="text-sm font-semibold text-[var(--color-primary-light)] border-b border-[var(--color-border)] pb-1">
                  {category.label}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {categoryExtensions.map(ext => {
                    const isSelected = selectedExtensions.has(ext.id);
                    return (
                      <label
                        key={ext.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                          isSelected
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10"
                            : "border-[var(--color-border)] hover:border-[var(--color-primary-light)] bg-[var(--color-surface-light)]"
                        }`}
                      >
                        <div className="flex h-5 items-center">
                          <input
                            type="checkbox"
                            name="allowed_extensions"
                            value={ext.id}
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
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{ext.icon}</span>
                            <span className="text-sm font-medium text-[var(--color-text)] truncate">{ext.label}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--color-text-muted)] line-clamp-1" title={ext.description}>
                            {ext.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* --- End Blok Alat Bantu Ujian --- */}

      <div className="mt-8 flex items-center gap-4">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "Simpan"}
        </button>
        <Link
          href={basePath}
          className="text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        >
          Batal
        </Link>
      </div>
    </form>
  );
}
