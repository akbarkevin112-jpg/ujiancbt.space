"use client";

import { useActionState, useState, useTransition } from "react";
import {
  studentLoginAction,
  lookupExamToken,
  type StudentActionResponse,
  type ExamLookupResult,
} from "@/app/(student)/actions";
import { FormField, Input, Select } from "@/components/ui/form-field";
import Button from "@/components/ui/button";
import { Alert } from "@/components/ui/error-state";

export default function StudentLoginForm() {
  const [step, setStep] = useState<1 | 2>(1);
  const [token, setToken] = useState("");
  const [lookup, setLookup] = useState<ExamLookupResult | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();

  const [selectedKelas, setSelectedKelas] = useState("");
  const [selectedNama, setSelectedNama] = useState("");

  const [loginState, loginAction, loginPending] = useActionState<StudentActionResponse, FormData>(
    studentLoginAction,
    {}
  );

  const runLookup = () => {
    const t = token.trim();
    if (!t) {
      setLookupErr("Token wajib diisi.");
      return;
    }
    setLookupErr(null);
    startCheck(async () => {
      try {
        const res = await lookupExamToken(t);
        if (res.error) {
          setLookupErr(res.error);
          return;
        }
        setLookup(res);
        setSelectedKelas("");
        setSelectedNama("");
        setStep(2);
      } catch {
        // Request gagal (mis. internet putus saat mengirim) → beri pesan jelas
        // + biarkan siswa coba lagi, alih-alih tombol seakan "diam"/macet.
        setLookupErr("Koneksi terputus. Periksa internet Anda, lalu tekan Lanjut lagi.");
      }
    });
  };

  // ── Langkah 1: Token ──
  if (step === 1) {
    return (
      <div className="space-y-4">
        {lookupErr && <Alert variant="error">{lookupErr}</Alert>}
        <FormField label="Token Ujian" id="token" required hint="Minta token kepada pengawas.">
          <Input
            id="token"
            value={token}
            onChange={(e) => setToken(e.target.value.toUpperCase().replace(/\s+/g, ""))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                runLookup();
              }
            }}
            autoFocus
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Masukkan token"
            className="!py-3 text-center font-mono text-lg font-bold uppercase tracking-[0.3em] placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:normal-case placeholder:tracking-normal"
          />
        </FormField>
        <Button type="button" onClick={runLookup} size="lg" className="mt-2 w-full" loading={checking}>
          {checking ? "Memeriksa…" : "Lanjut"}
        </Button>
      </div>
    );
  }

  // ── Langkah 2: Biodata (menyesuaikan mode ujian) ──
  const classes = lookup?.classes ?? [];
  const useRoster = lookup?.pesertaMode === "roster" && classes.length > 0;
  const namesForKelas = classes.find((c) => c.kelas === selectedKelas)?.names ?? [];

  return (
    <form action={loginAction} className="space-y-4">
      {loginState.error && <Alert variant="error">{loginState.error}</Alert>}
      <input type="hidden" name="token" value={token} />

      <div className="flex items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm">
        <span className="min-w-0 truncate">
          Ujian: <span className="font-bold text-[var(--color-text)]">{lookup?.mapel ?? "-"}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setStep(1);
            setLookupErr(null);
          }}
          className="shrink-0 text-xs font-semibold text-[var(--color-accent-fg)] hover:underline"
        >
          Ganti token
        </button>
      </div>

      {useRoster ? (
        <>
          <FormField label="Kelas" id="kelas" required>
            <Select
              id="kelas"
              name="kelas"
              required
              value={selectedKelas}
              onChange={(e) => {
                setSelectedKelas(e.target.value);
                setSelectedNama("");
              }}
            >
              <option value="">— Pilih kelas —</option>
              {classes.map((c) => (
                <option key={c.kelas} value={c.kelas}>
                  {c.kelas}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Nama" id="nama" required>
            <Select
              id="nama"
              name="nama"
              required
              disabled={!selectedKelas}
              value={selectedNama}
              onChange={(e) => setSelectedNama(e.target.value)}
            >
              <option value="">{selectedKelas ? "— Pilih nama —" : "Pilih kelas dulu"}</option>
              {namesForKelas.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </FormField>
        </>
      ) : (
        <>
          {lookup?.pesertaMode === "roster" && (
            <p className="text-xs text-[var(--color-text-muted)]">
              Roster kelas belum tersedia — silakan isi biodata secara manual.
            </p>
          )}
          <FormField label="Nama Lengkap" id="nama" required>
            <Input
              id="nama"
              name="nama"
              type="text"
              required
              autoComplete="name"
              placeholder="Masukkan nama lengkap"
              className="!py-3"
            />
          </FormField>
          <FormField label="Kelas" id="kelas" required>
            <Input id="kelas" name="kelas" type="text" required placeholder="Contoh: XII IPA 1" className="!py-3" />
          </FormField>
        </>
      )}

      <Button type="submit" size="lg" className="mt-2 w-full" loading={loginPending}>
        {loginPending ? "Memproses…" : "Masuk Ujian"}
      </Button>
    </form>
  );
}
