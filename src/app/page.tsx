/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Button from "@/components/ui/button";
import FloatingThemeToggle from "@/components/ui/floating-theme-toggle";

const features = [
  {
    title: "Aman dengan Safe Exam Browser",
    description: "Layar terkunci penuh, anti pindah tab, blokir salin–tempel. Soal tidak bisa diintip.",
    icon: (
      <path fillRule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clipRule="evenodd" />
    ),
  },
  {
    title: "Pemantauan Real-time",
    description: "Pantau status setiap siswa, progres jawaban, sisa waktu, dan pelanggaran secara langsung.",
    icon: (
      <path d="M15.98 1.804a1 1 0 00-1.96 0l-.24 1.192a1 1 0 01-.784.785l-1.192.238a1 1 0 000 1.962l1.192.238a1 1 0 01.785.785l.238 1.192a1 1 0 001.962 0l.238-1.192a1 1 0 01.785-.785l1.192-.238a1 1 0 000-1.962l-1.192-.238a1 1 0 01-.785-.785l-.238-1.192zM6.949 5.684a1 1 0 00-1.898 0l-.683 2.051a1 1 0 01-.633.633l-2.051.683a1 1 0 000 1.898l2.051.684a1 1 0 01.633.632l.683 2.051a1 1 0 001.898 0l.683-2.051a1 1 0 01.633-.633l2.051-.683a1 1 0 000-1.898l-2.051-.683a1 1 0 01-.633-.633L6.95 5.684z" />
    ),
  },
  {
    title: "Beragam Jenis Soal",
    description: "Pilihan ganda, kompleks, esai, benar/salah, isian, menjodohkan — plus impor & bank soal.",
    icon: (
      <path fillRule="evenodd" d="M4.25 2A2.25 2.25 0 002 4.25v11.5A2.25 2.25 0 004.25 18h11.5A2.25 2.25 0 0018 15.75V4.25A2.25 2.25 0 0015.75 2H4.25zM6 6.75A.75.75 0 016.75 6h6.5a.75.75 0 010 1.5h-6.5A.75.75 0 016 6.75zm0 3A.75.75 0 016.75 9h6.5a.75.75 0 010 1.5h-6.5A.75.75 0 016 9.75zm0 3a.75.75 0 01.75-.75h3.5a.75.75 0 010 1.5h-3.5a.75.75 0 01-.75-.75z" clipRule="evenodd" />
    ),
  },
  {
    title: "Penilaian Otomatis",
    description: "Skor dihitung langsung di server. Rekap nilai siap diekspor ke Excel & CSV.",
    icon: (
      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
    ),
  },
];

export default function HomePage() {
  return (
    <main className="surface-mesh relative flex flex-1 flex-col items-center px-4 py-16">
      <FloatingThemeToggle />

      {/* Hero */}
      <section className="flex max-w-2xl flex-col items-center text-center">
        <img
          src="/logo.png"
          alt="Sekolah Rakyat"
          className="mb-6 h-28 w-auto object-contain drop-shadow-sm transition-all sm:h-36"
        />
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] shadow-token-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success-fg)]" />
          Portal Ujian CBT — SRMA 14 Bandung Barat
        </span>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Ujian sekolah yang{" "}
          <span className="text-gradient-brand">aman, rapi, dan terpantau</span>
        </h1>
        <p className="mt-4 max-w-xl text-base text-[var(--color-text-muted)] sm:text-lg">
          Platform Computer-Based Test untuk pelaksanaan SAS, STS, dan ulangan harian — terintegrasi
          dengan Safe Exam Browser dan pemantauan langsung untuk pengawas.
        </p>

        <div className="mt-8 flex w-full flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link href="/exam" className="w-full sm:w-auto">
            <Button size="lg" className="w-full min-w-[200px] sm:w-auto">
              Masuk Ujian (Siswa)
            </Button>
          </Link>
          <Link href="/login" className="w-full sm:w-auto">
            <Button variant="secondary" size="lg" className="w-full min-w-[200px] sm:w-auto">
              Login Admin / Guru
            </Button>
          </Link>
        </div>
      </section>

      {/* Feature grid */}
      <section className="mt-16 grid w-full max-w-4xl gap-4 sm:grid-cols-2">
        {features.map((f) => (
          <div
            key={f.title}
            className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-token-md"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                {f.icon}
              </svg>
            </div>
            <h3 className="text-sm font-bold">{f.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-muted)]">{f.description}</p>
          </div>
        ))}
      </section>

      {/* Footer note */}
      <p className="mt-14 text-xs text-[var(--color-text-muted)]">
        Gunakan Safe Exam Browser untuk mengakses ujian. © {new Date().getFullYear()} SRMA 14 Bandung Barat.
      </p>
    </main>
  );
}
