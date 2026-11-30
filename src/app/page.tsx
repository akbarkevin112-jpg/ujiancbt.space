/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Button from "@/components/ui/button";
import MarketingNav from "@/components/marketing/MarketingNav";
import PricingSection from "@/components/marketing/PricingSection";
import FaqSection from "@/components/marketing/FaqSection";
import TestimonialsSection from "@/components/marketing/TestimonialsSection";
import ScreenshotShowcase from "@/components/marketing/ScreenshotShowcase";
import CtaButton from "@/components/marketing/CtaButton";
import WhatsAppFab, { WhatsAppIcon, WA_WEBSITE_TEXT } from "@/components/marketing/WhatsAppFab";
import { waLink } from "@/lib/legal";
import TutorialCard from "@/components/tutorial/TutorialCard";
import { listPublishedTestimonials } from "@/app/actions/testimonials";
import { getPricingConfig } from "@/app/actions/pricing";
import { FEATURES, STEPS, CONTACT } from "@/lib/marketing";
import { canWatch, getTutorial } from "@/lib/tutorials";

export const metadata: Metadata = {
  title: "Ujian CBT — Ujian sekolah yang aman & terpercaya",
  description:
    "Platform Computer-Based Test untuk sekolah: aman dengan Safe Exam Browser, pemantauan real-time, anti-cheat, beragam jenis soal, dan penilaian otomatis.",
};

// Landing tetap statis/ISR — testimoni dibaca cookieless (service client), jadi
// halaman ter-cache & disegarkan tiap 5 menit; mutasi super admin memanggil
// revalidatePath("/") untuk pembaruan instan.
export const revalidate = 300;

function Icon({ d }: { d: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
      <path fillRule="evenodd" d={d} clipRule="evenodd" />
    </svg>
  );
}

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

export default async function HomePage() {
  const [testimonials, pricing] = await Promise.all([listPublishedTestimonials(), getPricingConfig()]);
  const explainer = getTutorial("A1");
  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MarketingNav />

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="surface-mesh relative overflow-hidden">
          <div className="mx-auto max-w-4xl px-4 pb-12 pt-20 text-center sm:pb-14 sm:pt-28">
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] shadow-token-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success-fg)]" />
              Untuk SMA / SMK / MA & Sekolah Rakyat se-Indonesia
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-6xl">
              Ujian sekolah yang{" "}
              <span className="text-gradient-brand">aman, rapi, dan terpantau</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base text-[var(--color-text-muted)] sm:text-lg">
              Platform Computer-Based Test untuk pelaksanaan SAS, STS, dan ulangan harian — terintegrasi
              Safe Exam Browser, anti-cheat, dan pemantauan langsung untuk pengawas.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" prefetch={false} className="w-full sm:w-auto">
                <CtaButton size="lg" className="w-full min-w-[200px] sm:w-auto">Coba Gratis</CtaButton>
              </Link>
              <a href="#harga" className="w-full sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full min-w-[200px] sm:w-auto">Lihat Paket</Button>
              </a>
            </div>
            <p className="mt-4 text-xs text-[var(--color-text-muted)]">Gratis untuk dicoba • Tanpa kartu kredit</p>
          </div>
          <div className="mx-auto max-w-6xl px-4 pb-16 sm:pb-20">
            <Image
              src="/foto/lab-ujian.webp"
              alt="Siswa mengerjakan ujian berbasis komputer di lab sekolah sementara pengawas berkeliling"
              width={1600}
              height={900}
              priority
              sizes="(min-width: 1152px) 1120px, 100vw"
              className="h-auto w-full rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-token-md"
            />
          </div>
        </section>

        {canWatch(explainer) && (
          <section className="mx-auto max-w-3xl px-4 pt-14">
            <TutorialCard tutorial={explainer} />
          </section>
        )}

        {/* ── Screenshot Showcase ── */}
        <ScreenshotShowcase />

        {/* ── Features ── */}
        <section id="fitur" className="mx-auto max-w-6xl px-4 py-20">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Fitur Unggulan</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Semua yang dibutuhkan untuk ujian digital</h2>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-token-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-token-md">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]">
                  <Icon d={f.icon} />
                </div>
                <h3 className="font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Keunggulan / Why ── */}
        <section className="bg-gradient-brand-soft py-20">
          <div className="mx-auto max-w-5xl px-4">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Kenapa Kami</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Bukan sekadar Google Form</h2>
                <p className="mt-4 text-[var(--color-text-muted)]">
                  Dibangun khusus untuk ujian sekolah yang menuntut keamanan dan kontrol penuh — sesuatu yang tidak diberikan form biasa.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Lockdown Safe Exam Browser — siswa tidak bisa keluar atau menyontek.",
                    "Isolasi data per sekolah di level database, bukan sekadar aplikasi.",
                    "Pemantauan pelanggaran real-time langsung ke layar pengawas.",
                    "Skor & analisis otomatis, dukungan lokal berbahasa Indonesia.",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success-fg)]">
                        <Icon d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" />
                      </span>
                      <span className="text-sm text-[var(--color-text)]">{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <figure className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-md">
                <Image
                  src="/foto/kertas-ujian.webp"
                  alt="Tumpukan lembar jawaban kertas dan pena merah di meja guru"
                  width={1000}
                  height={1067}
                  sizes="(min-width: 1024px) 480px, 100vw"
                  className="h-auto w-full"
                />
                <figcaption className="px-5 py-3 text-sm text-[var(--color-text-muted)]">
                  Yang digantikan: fotokopi, tumpukan lembar jawaban, dan koreksi berhari-hari.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section id="cara-kerja" className="mx-auto max-w-6xl px-4 py-20">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Cara Kerja</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dari setup ke hasil, dalam 6 langkah</h2>
          </div>
          <div className="relative mt-10 aspect-[16/9] overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] sm:aspect-[21/9]">
            <Image
              src="/foto/pengawas-papan.webp"
              alt="Pengawas menulis token ujian di papan tulis sebelum siswa masuk"
              fill
              sizes="(min-width: 1152px) 1120px, 100vw"
              className="object-cover object-[50%_35%]"
            />
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-token-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-brand font-display text-lg font-bold text-white shadow-token-sm">
                  {s.n}
                </div>
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Aplikasi Mobile ── */}
        <section id="aplikasi" className="mx-auto max-w-5xl px-4 py-16">
          <div className="flex flex-col items-center gap-6 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center shadow-token-sm sm:flex-row sm:text-left">
            <div className="relative h-56 w-full shrink-0 overflow-hidden rounded-[var(--radius-lg)] sm:h-48 sm:w-40">
              <Image
                src="/foto/guru-hp.webp"
                alt="Guru memantau ujian lewat HP di lab komputer"
                fill
                sizes="(min-width: 640px) 160px, 100vw"
                className="object-cover object-top"
              />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Aplikasi Mobile</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Kelola ujian langsung dari HP</h2>
              <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                Aplikasi Android untuk Admin &amp; Guru — pantau ujian, buat soal, dan cek hasil kapan saja tanpa buka browser.
                (Siswa tetap ujian lewat Safe Exam Browser di laptop, tidak berubah.)
              </p>
            </div>
            <a href="/downloads/UjianCBT.apk" download className="w-full sm:w-auto">
              <Button size="lg" className="w-full min-w-[220px] sm:w-auto">Download APK Android</Button>
            </a>
          </div>
        </section>

        {/* ── Pricing ── */}
        <PricingSection plans={pricing.plans} durations={pricing.durations} />

        {/* ── About ── */}
        <section id="tentang" className="mx-auto max-w-3xl px-4 py-20 text-center">
          <Image
            src="/foto/ruang-guru.webp"
            alt="Tiga guru berdiskusi di depan laptop di ruang guru"
            width={1200}
            height={900}
            sizes="(min-width: 768px) 720px, 100vw"
            className="mb-10 h-auto w-full rounded-[var(--radius-xl)] border border-[var(--color-border)]"
          />
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Tentang Kami</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Lahir dari kebutuhan nyata sekolah</h2>
          <p className="mt-5 text-[var(--color-text-muted)]">
            Ujian CBT bermula dari kebutuhan Sekolah Rakyat SRMA 14 Bandung Barat akan ujian digital yang aman dan
            mudah dipakai guru. Kami membangunnya dengan obsesi pada keamanan data, kemudahan pemakaian, dan dukungan lokal —
            lalu membukanya agar sekolah lain di seluruh Indonesia bisa ikut merasakannya.
          </p>
        </section>

        {/* ── Testimoni (dikelola super admin) ── */}
        <TestimonialsSection items={testimonials} />

        {/* ── FAQ ── */}
        <FaqSection />

        {/* ── Contact / CTA ── */}
        <section id="kontak" className="mx-auto max-w-5xl px-4 py-16">
          <div className="overflow-hidden rounded-[var(--radius-xl)] bg-gradient-brand p-10 text-center text-white shadow-token-lg">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Siap memulai ujian yang lebih aman?</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/85">
              Coba gratis sekarang, atau hubungi kami untuk demo dan paket Institusi.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/register" prefetch={false}>
                <CtaButton size="lg" variant="secondary" className="min-w-[180px] !bg-white !text-[var(--color-primary)] hover:!bg-white/90">
                  Coba Gratis
                </CtaButton>
              </Link>
              <a href={waLink(WA_WEBSITE_TEXT)} target="_blank" rel="noopener noreferrer">
                <Button size="lg" className="min-w-[180px] border border-white/40 !bg-white/10 text-white hover:!bg-white/20">
                  <WhatsAppIcon className="mr-2 h-5 w-5" />
                  Chat WhatsApp
                </Button>
              </a>
            </div>
            <p className="mt-5 text-sm text-white/75">
              WhatsApp 0881-0363-91654 · Email{" "}
              <a href={`mailto:${CONTACT.email}`} className="font-semibold text-white underline-offset-2 hover:underline">
                {CONTACT.email}
              </a>
            </p>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row">
          <div className="flex items-center gap-2">
            <img src="/logo-mark.png" alt="Ujian CBT" className="app-logo h-8 w-auto object-contain" />
            <span className="text-sm font-semibold">Ujian CBT</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[var(--color-text-muted)]">
            <a href="#harga" className="hover:text-[var(--color-text)]">Harga</a>
            <a href="#aplikasi" className="hover:text-[var(--color-text)]">Aplikasi Mobile</a>
            <Link href="/panduan" className="hover:text-[var(--color-text)]">Video Panduan</Link>
            <Link href="/faq" className="hover:text-[var(--color-text)]">FAQ</Link>
            <Link href="/syarat-ketentuan" className="hover:text-[var(--color-text)]">Syarat &amp; Ketentuan</Link>
            <Link href="/kebijakan-privasi" className="hover:text-[var(--color-text)]">Privasi</Link>
            <Link href="/refund-policy" className="hover:text-[var(--color-text)]">Refund</Link>
            <Link href="/kontak" className="hover:text-[var(--color-text)]">Kontak</Link>
            <Link href="/login" className="hover:text-[var(--color-text)]">Masuk</Link>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">© {new Date().getFullYear()} ujiancbt.space</p>
        </div>
      </footer>
      <WhatsAppFab />
    </div>
  );
}
