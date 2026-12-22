/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import MarketingNav from "@/components/marketing/MarketingNav";
import PricingSection from "@/components/marketing/PricingSection";
import FaqSection from "@/components/marketing/FaqSection";
import TestimonialsSection from "@/components/marketing/TestimonialsSection";
import WhatsAppFab, { WhatsAppIcon, WA_WEBSITE_TEXT } from "@/components/marketing/WhatsAppFab";
import Wordmark from "@/components/marketing/Wordmark";
import Icon from "@/components/ui/icon";
import { waLink } from "@/lib/legal";
import { listPublishedTestimonials } from "@/app/actions/testimonials";
import { getPricingConfig } from "@/app/actions/pricing";
import { CONTACT } from "@/lib/marketing";
import { TUTORIALS, canWatch } from "@/lib/tutorials";
import { AVAILABLE_EXTENSIONS } from "@/lib/extensions";

export const metadata: Metadata = {
  title: "Ujian CBT — Ujian sekolah yang aman & terpercaya",
  description:
    "Platform Computer-Based Test untuk sekolah: aman dengan Safe Exam Browser, pemantauan real-time, anti-cheat, beragam jenis soal, dan penilaian otomatis.",
};

// Landing tetap statis/ISR — testimoni dibaca cookieless (service client), jadi
// halaman ter-cache & disegarkan tiap 5 menit; mutasi super admin memanggil
// revalidatePath("/") untuk pembaruan instan.
export const revalidate = 300;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "Ujian CBT",
      url: "https://ujiancbt.space",
      logo: "https://ujiancbt.space/logo.png",
      description: "Platform ujian berbasis komputer (CBT) untuk sekolah.",
    },
    {
      "@type": "WebSite",
      name: "Ujian CBT",
      url: "https://ujiancbt.space",
      inLanguage: "id-ID",
    },
  ],
};

const WA_HREF = waLink(WA_WEBSITE_TEXT);
const H2 = "text-3xl font-semibold leading-[1.06] tracking-[-0.01em] sm:text-4xl lg:text-[46px]";
const BAND = "border-t border-[var(--color-border)] px-5 py-20 sm:px-8 lg:py-24";
const INNER = "mx-auto max-w-[1240px]";

function BigLink({
  href,
  kind = "primary",
  icon,
  external,
  children,
}: {
  href: string;
  kind?: "primary" | "secondary" | "light" | "outline-light";
  icon?: React.ReactNode;
  external?: boolean;
  children: React.ReactNode;
}) {
  const cls = clsx(
    "inline-flex items-center gap-2.5 whitespace-nowrap rounded-[var(--radius-md)] px-5 py-3.5 text-[17px] font-medium transition-colors",
    kind === "primary" && "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-light)]",
    kind === "secondary" && "border border-[var(--color-border-light)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)]",
    kind === "light" && "bg-white text-[var(--color-nav)] hover:bg-white/90",
    kind === "outline-light" && "border border-white/50 text-white hover:bg-white/10"
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {icon}
        {children}
      </a>
    );
  }
  return (
    <Link href={href} prefetch={false} className={cls}>
      {icon}
      {children}
    </Link>
  );
}

/** Potongan layar kecil di langkah "Cara kerja". */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-4 text-sm leading-snug">
      {children}
    </div>
  );
}

function KV({ k, v, red }: { k: string; v: React.ReactNode; red?: boolean }) {
  return (
    <div className="flex justify-between gap-2.5 border-t border-[var(--color-border)] py-[7px] first:border-t-0">
      <span className="text-[var(--color-text-muted)]">{k}</span>
      <span className={clsx("font-medium tabular-nums", red && "text-[var(--color-danger-fg)]")}>{v}</span>
    </div>
  );
}

function RedDot() {
  return <span aria-hidden="true" className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--color-danger)]" />;
}

const STEPS: Array<{ title: string; desc: string; frame: React.ReactNode }> = [
  {
    title: "Impor soal dari Word",
    desc: "File soal yang sudah ada langsung dibaca, termasuk gambar, tabel, dan kunci jawaban.",
    frame: (
      <Frame>
        <div className="flex items-center gap-2.5">
          <span className="text-[var(--color-nav)] dark:text-[var(--color-info-fg)]">
            <Icon name="file" size={26} strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <span className="block font-medium">SAS Sejarah XI IPS.docx</span>
            <span className="block text-[13px] text-[var(--color-text-muted)]">6 gambar · 2 tabel</span>
          </div>
        </div>
        <div className="mt-3">
          <KV k="Soal terbaca" v="45" />
          <KV k="Siap disimpan" v="43" />
          <KV k="Perlu diperbaiki" v="2" red />
        </div>
      </Frame>
    ),
  },
  {
    title: "Tulis token di papan",
    desc: "Siswa masuk dari komputer lab dengan token dan namanya. Tanpa akun, tanpa kata sandi.",
    frame: (
      <Frame>
        <span className="block text-[var(--color-text-muted)]">Token masuk</span>
        <span className="mt-0.5 block font-mono text-[40px] font-semibold tracking-[0.1em] text-[var(--color-nav)] dark:text-white">
          MKJYH7
        </span>
        <div className="mt-3">
          <KV k="Kode Pengawas" v={<span className="font-mono">4821</span>} />
          <KV k="Mulai" v="07.30 · 120 menit" />
        </div>
      </Frame>
    ),
  },
  {
    title: "Pantau dari laptop atau HP",
    desc: "Progres tiap siswa terlihat langsung. Yang keluar dari layar ujian ditandai merah.",
    frame: (
      <Frame>
        {[
          ["Citra Lestari", <span key="c" className="inline-flex items-center gap-1.5 font-medium text-[var(--color-danger-fg)]"><RedDot />Melanggar 1×</span>],
          ["Aisyah Putri", <span key="a" className="tabular-nums text-[var(--color-text-muted)]">32 / 45</span>],
          ["Bima Saputra", <span key="b" className="inline-flex items-center gap-1"><Icon name="check" size={14} strokeWidth={2.6} />Selesai</span>],
          ["Dimas Pratama", <span key="d" className="tabular-nums text-[var(--color-text-muted)]">27 / 45</span>],
          ["Putri Ayu", <span key="p" className="tabular-nums text-[var(--color-text-muted)]">40 / 45</span>],
        ].map(([n, s]) => (
          <div key={n as string} className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] py-[7px] first:border-t-0">
            <span className="font-medium">{n}</span>
            {s}
          </div>
        ))}
      </Frame>
    ),
  },
  {
    title: "Unduh rekap nilai",
    desc: "Begitu waktu habis, nilai, Tuntas/Remedial, dan analisis butir siap di Excel.",
    frame: (
      <Frame>
        <KV k="Salsabila Rahma" v="98" />
        <KV k="Bima Saputra" v="93" />
        <KV k="Aisyah Putri" v="89" />
        <KV k="Rizky Maulana" v="61 · remedial" red />
        <span className="mt-2.5 flex items-center gap-2 font-medium text-[var(--color-primary-light)]">
          <Icon name="file" size={16} />
          Rekap nilai XI IPS 1–2.xlsx
        </span>
      </Frame>
    ),
  },
];

const MONITOR_ROWS = [
  { nama: "Citra Lestari", kelas: "XI IPS 2", n: 18, status: "Mengerjakan", flag: 1 },
  { nama: "Rizky Maulana", kelas: "XI IPS 1", n: 22, status: "Mengerjakan", flag: 2 },
  { nama: "Aisyah Putri", kelas: "XI IPS 1", n: 36, status: "Mengerjakan", flag: 0 },
  { nama: "Bima Saputra", kelas: "XI IPS 2", n: 45, status: "Dikumpulkan", flag: 0 },
  { nama: "Dimas Pratama", kelas: "XI IPS 1", n: 31, status: "Mengerjakan", flag: 0 },
];

function featureGroups(videoCount: number, toolCount: number): Array<{ title: string; items: string[] }> {
  return [
    {
      title: "Menyiapkan ujian",
      items: [
        "Impor soal dari Word, PDF, dan CSV, termasuk gambar, tabel, dan rumus",
        "7 jenis soal, dari pilihan ganda sampai menjodohkan dan essay",
        "Ujian di aplikasi, atau Google Form dan Wordwall yang tetap terpantau",
        "Bank soal terpusat untuk semua guru",
        "Folder ujian, duplikat, dan arsip",
        "Berbagi akses edit atau rekap ke guru lain",
      ],
    },
    {
      title: "Saat ujian",
      items: [
        "Siswa masuk dengan token, tanpa akun",
        "Roster: siswa memilih namanya dari daftar kelas",
        "Layar terkunci saat keluar layar atau pindah tab",
        "Live Monitor dan papan peringkat dari laptop atau HP",
        "Safe Exam Browser dengan kode keluar per ujian",
        "Acak soal dan opsi, durasi per siswa",
        `${toolCount} alat bantu di layar siswa, dari kalkulator, KBBI, sampai tabel periodik`,
      ],
    },
    {
      title: "Setelah ujian",
      items: [
        "Nilai otomatis, essay dikoreksi per siswa",
        "Tuntas dan Remedial sesuai KKM",
        "Ujian ulang dengan batas nilai dan jumlah ulang",
        "Analisis butir, nilai ulang, dan keluarkan soal keliru",
        "Rekap Excel, PDF, dan Word dengan kolom tanda tangan",
      ],
    },
    {
      title: "Sekolah dan akun",
      items: [
        "Undang guru lewat link, admin yang menyetujui",
        "Logo sekolah di menu dan layar ujian siswa",
        "Data tiap sekolah terpisah dari sekolah lain",
        "Pesan dan pengumuman di dalam aplikasi",
        "Aplikasi Android untuk admin dan guru",
        "Mode gelap",
        `${videoCount} video panduan`,
      ],
    },
  ];
}

export default async function HomePage() {
  const [testimonials, pricing] = await Promise.all([listPublishedTestimonials(), getPricingConfig()]);
  const videoCount = TUTORIALS.filter(canWatch).length;
  const toolCount = AVAILABLE_EXTENSIONS.length;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface)] text-base">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MarketingNav />

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="flex flex-wrap border-b border-[var(--color-border)]">
          <div className="flex flex-[1_1_600px] flex-col justify-center gap-7 px-5 py-16 sm:px-8 lg:py-20 lg:pl-[max(32px,calc((100vw-1240px)/2))] lg:pr-14">
            <p className="text-[17px] text-[var(--color-text-muted)]">Untuk SMA, SMK, MA, dan Sekolah Rakyat</p>
            <h1 className="max-w-[620px] text-4xl font-semibold leading-[1.03] tracking-[-0.015em] sm:text-5xl lg:text-[62px]">
              Ujian sekolah tanpa celah nyontek. Nilai langsung jadi.
            </h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-[var(--color-text-muted)] sm:text-xl">
              Siswa terkunci di layar ujian, pengawas memantau dari laptop atau HP, dan rekap nilai Excel siap diunduh begitu
              waktu habis.
            </p>
            <div className="flex flex-wrap gap-3">
              <BigLink href="/register">Daftar sekarang</BigLink>
              <BigLink href={WA_HREF} kind="secondary" external icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>
                Chat WhatsApp
              </BigLink>
            </div>
            <dl className="mt-4 flex flex-wrap gap-y-4">
              {[
                ["500", "siswa serentak, lolos uji beban"],
                ["0", "akun yang perlu dibuat siswa"],
                [String(videoCount), "video panduan, 1–2 menit"],
              ].map(([n, t]) => (
                <div key={t} className="flex-[1_1_150px] border-l border-[var(--color-border-light)] py-0.5 pl-4 pr-4">
                  <dt className="text-[34px] font-semibold leading-tight tabular-nums">{n}</dt>
                  <dd className="mt-1 text-[15px] text-[var(--color-text-muted)]">{t}</dd>
                </div>
              ))}
            </dl>
          </div>
          <figure className="relative min-h-[420px] flex-[1_1_560px] lg:min-h-[680px]">
            <Image
              src="/foto/pengawas-papan.webp"
              alt="Pengawas menulis token ujian di papan tulis, siswa menunggu di depan komputer lab"
              fill
              priority
              sizes="(min-width: 1200px) 50vw, 100vw"
              className="object-cover object-[63%_50%]"
            />
            <figcaption className="absolute bottom-6 left-6 max-w-[290px] rounded-[6px] bg-white px-4 py-3 text-[15px] leading-snug text-[#141B38]">
              <strong className="font-semibold">Token ditulis di papan.</strong> Siswa mengetiknya di komputer, tanpa membuat
              akun.
            </figcaption>
          </figure>
        </section>

        {/* ── Cara kerja ── */}
        <section id="cara-kerja" className="px-5 py-20 sm:px-8 lg:py-24">
          <div className={INNER}>
            <div className="max-w-[720px]">
              <h2 className={H2}>Satu ujian, dari file soal sampai rekap nilai</h2>
              <p className="mt-4 max-w-[620px] text-lg leading-relaxed text-[var(--color-text-muted)]">
                Contoh: ujian Sejarah Indonesia, 45 soal, untuk XI IPS 1 dan XI IPS 2.
              </p>
            </div>
            <ol className="mt-14 grid border-t-[1.5px] border-[var(--color-text)] sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li
                  key={s.title}
                  className={clsx(
                    "flex flex-col gap-2.5 pt-7 pb-6 sm:pr-6",
                    i > 0 && "border-t border-[var(--color-border)] sm:border-t-0",
                    i % 2 === 1 && "sm:border-l sm:border-[var(--color-border)] sm:pl-6",
                    i === 2 && "lg:border-l lg:border-[var(--color-border)] lg:pl-6"
                  )}
                >
                  <h3 className="text-[21px] font-semibold leading-tight lg:min-h-[52px]">
                    <span className="mr-2 font-medium text-[var(--color-text-muted)]">{i + 1}</span>
                    {s.title}
                  </h3>
                  <p className="mb-2.5 text-base text-[var(--color-text-muted)] lg:min-h-[72px]">{s.desc}</p>
                  <div className="flex flex-1 flex-col">{s.frame}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Anti-nyontek ── */}
        <section id="fitur" className={BAND}>
          <div className={clsx(INNER, "flex flex-wrap items-start gap-14")}>
            <div className="min-w-0 flex-[1_1_440px]">
              <h2 className={clsx(H2, "max-w-[540px]")}>Keluar dari layar ujian, layarnya langsung terkunci</h2>
              <ol className="mt-8">
                {[
                  ["09.14", "Citra pindah tab. Layarnya terkunci, jawaban yang sudah diisi tetap tersimpan.", true],
                  ["09.14", "Di Live Monitor, baris Citra ditandai merah: Melanggar 1×.", true],
                  ["09.16", "Pengawas mengetik Kode Pengawas di komputer Citra. Citra lanjut dari soal terakhirnya.", false],
                ].map(([t, txt, red], i) => (
                  <li key={i} className="grid grid-cols-[64px_minmax(0,1fr)] gap-4 border-t border-[var(--color-border)] py-4">
                    <span
                      className={clsx(
                        "font-semibold tabular-nums",
                        red ? "text-[var(--color-danger-fg)]" : "text-[var(--color-nav)] dark:text-[var(--color-info-fg)]"
                      )}
                    >
                      {t as string}
                    </span>
                    <span className="text-[17px] leading-relaxed">{txt as string}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-[var(--color-border)] pt-4 text-base text-[var(--color-text-muted)]">
                Mau lebih ketat? Ujian bisa dibuka lewat Safe Exam Browser, dengan kode keluar per ujian.
              </p>
            </div>

            <div className="min-w-0 flex-[1.25_1_520px] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
                <div>
                  <span className="block text-[17px] font-semibold">Live Monitor · Sejarah Indonesia</span>
                  <span className="block text-sm text-[var(--color-text-muted)]">
                    64 siswa · 45 mengerjakan · 14 dikumpulkan ·{" "}
                    <span className="text-[var(--color-danger-fg)]">2 melanggar</span>
                  </span>
                </div>
                <span className="rounded-[6px] bg-[var(--color-nav)] px-3 py-1.5 font-mono text-lg font-semibold text-white">42:15</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[13px] text-[var(--color-text-muted)]">
                      <th className="w-[30%] px-5 py-2.5 font-medium">Siswa</th>
                      <th className="w-[30%] px-3 py-2.5 font-medium">Progres</th>
                      <th className="w-[20%] px-3 py-2.5 font-medium">Status</th>
                      <th className="w-[20%] px-3 py-2.5 font-medium">Peringatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MONITOR_ROWS.map((r) => (
                      <tr
                        key={r.nama}
                        className={clsx(
                          "border-b border-[var(--color-border)] last:border-b-0",
                          r.flag > 0 && "bg-[var(--color-danger-bg)]/70"
                        )}
                      >
                        <td className="px-5 py-2.5">
                          <span className="block font-medium">{r.nama}</span>
                          <span className="block text-[13px] text-[var(--color-text-muted)]">{r.kelas}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-[5px] flex-1 rounded-full bg-[var(--color-border)]">
                              <div
                                className={clsx("h-full rounded-full", r.flag > 0 ? "bg-[var(--color-danger)]" : "bg-[var(--color-nav)] dark:bg-[var(--color-info-fg)]")}
                                style={{ width: `${Math.round((r.n * 100) / 45)}%` }}
                              />
                            </div>
                            <span className="w-11 text-right text-[13px] tabular-nums text-[var(--color-text-muted)]">{r.n}/45</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {r.status === "Dikumpulkan" ? (
                            <span className="inline-flex items-center gap-1"><Icon name="check" size={14} strokeWidth={2.6} />{r.status}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-info-fg)]" />
                              {r.status}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          {r.flag > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-danger-fg)]">
                              <RedDot />
                              Melanggar {r.flag}×
                            </span>
                          ) : (
                            <span className="text-[var(--color-text-muted)]">Aman</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ── Koreksi ── */}
        <section className="flex flex-wrap bg-[var(--color-nav)] text-white">
          <figure className="relative min-h-[360px] flex-[1_1_560px] lg:min-h-[640px]">
            <Image
              src="/foto/kertas-ujian.webp"
              alt="Tumpukan lembar jawaban ujian kertas dan pulpen merah di meja guru"
              fill
              sizes="(min-width: 1200px) 50vw, 100vw"
              className="object-cover object-[40%_50%]"
            />
          </figure>
          <div className="flex flex-[1_1_560px] flex-col justify-center px-5 py-20 sm:px-8 lg:py-24 lg:pl-[72px] lg:pr-[max(32px,calc((100vw-1240px)/2))]">
            <h2 className={clsx(H2, "max-w-[560px]")}>Tumpukan lembar jawaban berhenti di sini</h2>
            <p className="mt-4 max-w-[560px] text-lg leading-relaxed text-[#C7CEE8]">
              Pilihan ganda, PG kompleks, isian singkat, dan jenis soal lainnya dinilai otomatis begitu siswa mengumpulkan.
              Essay dikoreksi per siswa, lalu nilai akhirnya dihitung ulang otomatis.
            </p>
            <ul className="mt-8 max-w-[560px]">
              {[
                ["Essay yang belum dinilai diberi tanda", "Ujian yang masih punya essay belum dikoreksi ditandai di daftar ujian, jadi tidak ada siswa yang terlewat."],
                ["Rekap siap diunduh", "Excel untuk diolah, PDF dan Word dengan kolom tanda tangan, lengkap dengan Tuntas dan Remedial sesuai KKM."],
                ["Analisis butir soal", "Soal yang paling banyak dijawab salah langsung kelihatan. Soal yang kuncinya keliru bisa dinilai ulang atau dikeluarkan dari penilaian."],
              ].map(([t, d]) => (
                <li key={t} className="border-t border-white/20 py-4">
                  <span className="block text-lg font-semibold">{t}</span>
                  <span className="mt-1 block text-base leading-relaxed text-[#C7CEE8]">{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Semua fitur ── */}
        <section id="semua-fitur" className={BAND}>
          <div className={INNER}>
            <div className="max-w-[720px]">
              <h2 className={H2}>Semua yang ada di dalamnya</h2>
              <p className="mt-4 max-w-[620px] text-lg leading-relaxed text-[var(--color-text-muted)]">
                Bukan sekadar Google Form. Ini daftar lengkapnya, dikelompokkan menurut urutan kerja guru.
              </p>
            </div>
            <div className="mt-12 grid gap-9 border-t-[1.5px] border-[var(--color-text)] pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {featureGroups(videoCount, toolCount).map((g) => (
                <div key={g.title} className="min-w-0">
                  <h3 className="mb-2 text-[19px] font-semibold">{g.title}</h3>
                  <ul>
                    {g.items.map((t) => (
                      <li key={t} className="border-t border-[var(--color-border)] py-2 text-base leading-snug">
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div id="aplikasi" className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border)] pt-5">
              <p className="text-[17px]">
                <strong className="font-semibold">Pantau ujian dari HP.</strong> Aplikasi Android untuk admin dan guru, isinya sama
                dengan versi web. Siswa tetap ujian di komputer.
              </p>
              <a
                href="/downloads/UjianCBT.apk"
                download
                className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-5 py-3.5 text-[17px] font-medium hover:bg-[var(--color-surface-hover)]"
              >
                Unduh APK Android
              </a>
            </div>
          </div>
        </section>

        {/* ── Pendampingan ── */}
        <section className={BAND}>
          <div className={clsx(INNER, "flex flex-wrap items-center gap-16")}>
            <div className="min-w-0 flex-[1_1_460px]">
              <h2 className={clsx(H2, "max-w-[520px]")}>Didampingi sampai ujian pertama berjalan</h2>
              <p className="mt-4 max-w-[520px] text-lg leading-relaxed text-[var(--color-text-muted)]">
                Sekolah yang berlangganan kami bantu langsung lewat WhatsApp, dari menyiapkan akun sampai hari-H.
              </p>
              <ol className="mt-7 max-w-[520px]">
                {[
                  "Menyiapkan akun sekolah dan guru",
                  "Mengimpor soal dari file yang sudah ada",
                  "Simulasi bersama siswa sebelum hari-H",
                  "Siaga saat ujian pertama berlangsung",
                ].map((t, i) => (
                  <li key={t} className="flex gap-4 border-t border-[var(--color-border)] py-3.5 text-[17px]">
                    <span className="w-3.5 tabular-nums text-[var(--color-text-muted)]">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
              <div className="mt-7 flex flex-wrap gap-3">
                <BigLink href={WA_HREF} external icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>
                  Jadwalkan lewat WhatsApp
                </BigLink>
                <BigLink href="/panduan" kind="secondary" icon={<Icon name="play" size={18} />}>
                  Tonton video panduan
                </BigLink>
              </div>
            </div>
            <figure className="min-w-0 flex-[1_1_520px]">
              <Image
                src="/foto/ruang-guru.webp"
                alt="Guru berdiskusi di depan laptop, menyiapkan ujian di ruang guru"
                width={1200}
                height={900}
                sizes="(min-width: 1200px) 600px, 100vw"
                className="aspect-[4/3] h-auto w-full rounded-[var(--radius-md)] object-cover"
              />
            </figure>
          </div>
        </section>

        {/* ── Testimoni (dikelola super admin; tidak tampil bila kosong) ── */}
        <TestimonialsSection items={testimonials} />

        {/* ── Harga ── */}
        <PricingSection plans={pricing.plans} durations={pricing.durations} />

        {/* ── FAQ ── */}
        <FaqSection />

        {/* ── Ajakan ── */}
        <section id="kontak" className="bg-[var(--color-nav)] px-5 py-20 text-white sm:px-8">
          <div className={clsx(INNER, "flex flex-wrap items-end justify-between gap-8")}>
            <div className="max-w-[640px]">
              <h2 className={H2}>Siapkan ujian berikutnya di ujiancbt.space</h2>
              <p className="mt-4 text-lg leading-relaxed text-[#C7CEE8]">
                Daftar dalam beberapa menit, atau tanya dulu lewat WhatsApp{" "}
                <span className="whitespace-nowrap">0881-0363-91654</span> dan email{" "}
                <a href={`mailto:${CONTACT.email}`} className="text-white underline-offset-2 hover:underline">
                  {CONTACT.email}
                </a>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <BigLink href="/register" kind="light">
                Daftar sekarang
              </BigLink>
              <BigLink href={WA_HREF} kind="outline-light" external icon={<WhatsAppIcon className="h-[18px] w-[18px]" />}>
                Chat WhatsApp
              </BigLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--color-surface)] px-5 py-9 sm:px-8">
        <div className={clsx(INNER, "flex flex-wrap items-center justify-between gap-5")}>
          <div className="flex items-center gap-2.5">
            <img src="/logo-mark.png" alt="" className="app-logo h-7 w-7 object-contain" />
            <Wordmark className="text-[17px]" />
          </div>
          <nav aria-label="Tautan bawah" className="flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-[var(--color-text-muted)]">
            <a href="#harga" className="hover:text-[var(--color-text)]">Harga</a>
            <Link href="/panduan" className="hover:text-[var(--color-text)]">Video panduan</Link>
            <Link href="/faq" className="hover:text-[var(--color-text)]">FAQ</Link>
            <Link href="/syarat-ketentuan" className="hover:text-[var(--color-text)]">Syarat &amp; Ketentuan</Link>
            <Link href="/kebijakan-privasi" className="hover:text-[var(--color-text)]">Privasi</Link>
            <Link href="/refund-policy" className="hover:text-[var(--color-text)]">Refund</Link>
            <Link href="/kontak" className="hover:text-[var(--color-text)]">Kontak</Link>
            <Link href="/login" className="hover:text-[var(--color-text)]">Masuk</Link>
          </nav>
          <span className="text-sm text-[var(--color-text-muted)]">
            {CONTACT.email} · © {new Date().getFullYear()}
          </span>
        </div>
      </footer>
      <WhatsAppFab />
    </div>
  );
}
