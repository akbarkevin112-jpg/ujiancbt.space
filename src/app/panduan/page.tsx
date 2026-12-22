import type { Metadata } from "next";
import MarketingNav from "@/components/marketing/MarketingNav";
import SiteFooter from "@/components/marketing/SiteFooter";
import TutorialLibrary from "@/components/tutorial/TutorialLibrary";
import Icon from "@/components/ui/icon";
import { LEGAL, waLink } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Video panduan — Ujian CBT",
  description: "Belajar memakai Ujian CBT lewat video singkat untuk guru, siswa, pengawas, dan admin sekolah.",
};

export default function PanduanPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface)]">
      <MarketingNav />

      <main className="flex-1">
        <TutorialLibrary />

        <section className="px-5 pb-14 pt-10 sm:px-8 lg:pb-14">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-5 border-t-[1.5px] border-[var(--color-text)] pt-7">
            <div>
              <h2 className="text-2xl font-semibold sm:text-[28px]">Masih ada yang bingung?</h2>
              <p className="mt-1.5 text-base text-[var(--color-text-muted)] sm:text-[17px]">
                Tanya langsung lewat WhatsApp {LEGAL.phone}, kami bantu sampai jalan.
              </p>
            </div>
            <a
              href={waLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-6 text-base font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
            >
              <Icon name="whatsapp" size={18} />
              Chat WhatsApp
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
