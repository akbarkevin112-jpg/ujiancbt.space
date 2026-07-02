import type { Metadata } from "next";
import { LEGAL, waLink } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Kontak — Ujian CBT",
  description: "Hubungi tim Ujian CBT: email, WhatsApp, dan alamat usaha.",
};

const items = [
  {
    label: "Email",
    value: LEGAL.email,
    href: `mailto:${LEGAL.email}`,
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75l9.75 6.75 9.75-6.75M2.25 6.75A2.25 2.25 0 014.5 4.5h15a2.25 2.25 0 012.25 2.25m-19.5 0v10.5A2.25 2.25 0 004.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75" />
    ),
  },
  {
    label: "Telepon / WhatsApp",
    value: LEGAL.phone,
    href: waLink("Halo, saya ingin bertanya tentang Ujian CBT."),
    external: true,
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
    ),
  },
  {
    label: "Alamat Usaha",
    value: LEGAL.address,
    icon: (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
      </>
    ),
  },
];

export default function KontakPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hubungi Kami</h1>
      <p className="mt-3 text-base leading-relaxed text-[var(--color-text-muted)]">
        Ada pertanyaan seputar layanan, langganan, atau pembayaran? Tim <b>Ujian CBT</b> siap membantu.
        Layanan ini dioperasikan oleh <b>{LEGAL.operator}</b>.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {items.map((it) => {
          const inner = (
            <div className="flex h-full items-start gap-4 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-accent-light)]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-brand text-white">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6">
                  {it.icon}
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">{it.label}</span>
                <span className="mt-1 block break-words text-sm font-semibold text-[var(--color-text)]">{it.value}</span>
              </span>
            </div>
          );
          return it.href ? (
            <a key={it.label} href={it.href} target={it.external ? "_blank" : undefined} rel={it.external ? "noopener noreferrer" : undefined}>
              {inner}
            </a>
          ) : (
            <div key={it.label}>{inner}</div>
          );
        })}
      </div>

      <div className="mt-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5 text-sm leading-relaxed text-[var(--color-text-muted)]">
        <p className="font-semibold text-[var(--color-text)]">Jam operasional</p>
        <p className="mt-1">Senin–Jumat, 08.00–17.00 WIB. Pesan di luar jam tersebut akan kami balas pada hari kerja berikutnya.</p>
        <p className="mt-3">
          Untuk respons tercepat, hubungi kami via WhatsApp di{" "}
          <a href={waLink()} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-accent-fg)] hover:underline">{LEGAL.phone}</a>.
        </p>
      </div>
    </div>
  );
}
