import { FAQS } from "@/lib/marketing";

/** FAQ landing: semua jawaban langsung terbaca (tanpa buka-tutup), judul + cerita singkat di kiri. */
export default function FaqSection() {
  return (
    <section id="faq" className="border-t border-[var(--color-border)] px-5 py-20 sm:px-8 lg:py-24">
      <div className="mx-auto flex max-w-[1240px] flex-wrap gap-14">
        <div className="min-w-0 flex-[1_1_320px]">
          <h2 className="max-w-[380px] text-3xl font-semibold leading-[1.06] tracking-[-0.01em] sm:text-4xl lg:text-[46px]">
            Pertanyaan yang sering masuk
          </h2>
          <p className="mt-7 max-w-[380px] text-[17px] leading-relaxed text-[var(--color-text-muted)]">
            ujiancbt.space berawal dari kebutuhan SRMA 14 Bandung Barat akan ujian digital yang aman dan mudah dipakai guru,
            lalu dibuka untuk sekolah lain di seluruh Indonesia.
          </p>
        </div>
        <dl className="m-0 min-w-0 flex-[2_1_620px]">
          {FAQS.map((item) => (
            <div key={item.q} className="border-t border-[var(--color-border)] py-5">
              <dt className="text-lg font-semibold">{item.q}</dt>
              <dd className="mt-2 text-[17px] leading-relaxed text-[var(--color-text-muted)]">
                {item.a}
                {item.links && item.links.length > 0 && (
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {item.links.map((l) => (
                      <a
                        key={l.href}
                        href={l.href}
                        className="font-medium text-[var(--color-primary-light)] underline-offset-2 hover:underline"
                      >
                        {l.label}
                      </a>
                    ))}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
