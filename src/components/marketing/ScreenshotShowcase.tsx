"use client";

import { useState } from "react";
import Image from "next/image";

interface Shot {
  key: string;
  tab: string;
  title: string;
  desc: string;
  src: string;
}

const SHOTS: Shot[] = [
  {
    key: "login",
    tab: "Masuk Ujian",
    title: "Siswa cukup masukkan token",
    desc: "Tanpa akun, tanpa install rumit — nama, kelas, dan token dari pengawas, langsung masuk ujian.",
    src: "/screenshots/cbt-login.png",
  },
  {
    key: "multi",
    tab: "Ganda Kompleks",
    title: "Beragam jenis soal, bukan cuma pilihan ganda",
    desc: "PG, Ganda Kompleks (checkbox, penilaian parsial), Essay, Benar/Salah, Isian Singkat, Menjodohkan — semua di satu antarmuka yang sama.",
    src: "/screenshots/cbt-soal-ganda-kompleks.png",
  },
  {
    key: "essay",
    tab: "Essay & Autosave",
    title: "Jawaban tersimpan otomatis, tiap saat",
    desc: "Indikator “Menyimpan...” muncul real-time — koneksi putus atau laptop restart, jawaban siswa tetap aman.",
    src: "/screenshots/cbt-soal-essay.png",
  },
  {
    key: "nav",
    tab: "Navigasi & Timer",
    title: "Peta soal, timer, dan status jelas untuk siswa",
    desc: "Warna hijau/merah/kuning menandai soal terjawab, belum, atau ragu-ragu — siswa tidak akan kebingungan sampai soal mana yang terlewat.",
    src: "/screenshots/cbt-navigasi-soal.png",
  },
  {
    key: "anticheat",
    tab: "Anti-Cheat",
    title: "Keluar layar, ujian langsung terkunci",
    desc: "Pindah tab, keluar fullscreen, atau tutup paksa langsung terdeteksi dan tercatat sebagai pelanggaran — hanya pengawas yang bisa membuka kembali.",
    src: "/screenshots/cbt-anticheat-lockdown.png",
  },
];

export default function ScreenshotShowcase() {
  const [active, setActive] = useState(0);
  const shot = SHOTS[active];

  return (
    <section id="tampilan" className="mx-auto max-w-6xl px-4 py-20">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Lihat Sendiri</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Tampilan asli, bukan mockup</h2>
        <p className="mx-auto mt-3 max-w-2xl text-[var(--color-text-muted)]">
          Diambil langsung dari antarmuka ujian siswa yang benar-benar berjalan di portal ini.
        </p>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
        {SHOTS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setActive(i)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
              i === active
                ? "border-transparent bg-gradient-brand text-white shadow-token-sm"
                : "border-[var(--color-border)] bg-[var(--color-surface-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {s.tab}
          </button>
        ))}
      </div>

      <div className="mt-8 grid items-center gap-8 lg:grid-cols-[2fr_1fr]">
        {/* Foto laptop di meja sekolah; layarnya diisi screenshot asli sesuai tab. */}
        <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-token-lg">
          <Image
            src="/foto/laptop-sekolah.webp"
            alt=""
            width={1070}
            height={710}
            className="h-auto w-full"
            sizes="(min-width: 1024px) 760px, 100vw"
          />
          <div className="absolute overflow-hidden bg-[#0b0e14]" style={{ left: "12.99%", top: "7.04%", width: "73.74%", height: "61.69%" }}>
            <Image
              key={shot.key}
              src={shot.src}
              alt={shot.title}
              fill
              className="object-cover object-top"
              sizes="(min-width: 1024px) 560px, 74vw"
              priority={active === 0}
            />
          </div>
        </div>
        <div>
          <h3 className="text-xl font-bold sm:text-2xl">{shot.title}</h3>
          <p className="mt-3 text-[var(--color-text-muted)]">{shot.desc}</p>
        </div>
      </div>
    </section>
  );
}
