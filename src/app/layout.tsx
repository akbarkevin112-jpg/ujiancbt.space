import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Jost } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "katex/dist/katex.min.css";

// Satu keluarga huruf untuk teks dan judul (Jost), plus mono untuk kode,
// token, dan angka yang harus dibaca per karakter.
const sans = Jost({
  variable: "--font-sans-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ujiancbt.space"),
  title: "Ujian CBT — Platform Ujian Online Sekolah",
  description:
    "Ujian CBT adalah platform ujian berbasis komputer (CBT) untuk sekolah — aman dengan Safe Exam Browser, anti-cheat, pemantauan langsung, beragam jenis soal, dan penilaian otomatis.",
  applicationName: "Ujian CBT",
  keywords: [
    "ujian online",
    "ujian berbasis komputer",
    "computer based test",
    "CBT sekolah",
    "aplikasi ujian",
    "safe exam browser",
    "anti-cheat ujian",
    "ujian SAS STS",
    "penilaian otomatis",
  ],
  authors: [{ name: "Ujian CBT" }],
  creator: "Ujian CBT",
  publisher: "Ujian CBT",
  alternates: { canonical: "/" },
  // Favicon ditangani oleh konvensi file App Router (src/app/icon.png) yang
  // otomatis meng-inject <link rel="icon"> dengan URL ber-hash yang benar.
  // JANGAN set metadata.icons manual — itu menggantikan konvensi & sebelumnya
  // menunjuk "/icon" (404) sehingga favicon tidak muncul.
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://ujiancbt.space",
    siteName: "Ujian CBT",
    title: "Ujian CBT — Platform Ujian Online Sekolah",
    description:
      "Platform ujian berbasis komputer untuk sekolah: aman, anti-cheat, terpantau langsung, dan penilaian otomatis.",
    images: [{ url: "/og.png?v=2", width: 1200, height: 630, alt: "Ujian CBT — Platform Ujian Online Sekolah" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ujian CBT — Platform Ujian Online Sekolah",
    description:
      "Platform ujian berbasis komputer untuk sekolah: aman, anti-cheat, terpantau langsung, penilaian otomatis.",
    images: ["/og.png?v=2"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

// Warna theme address-bar/PWA adaptif tema + viewport-fit cover (aman utk
// notch/status bar saat dibungkus jadi aplikasi). Hanya didukung di Server
// Component (layout ini server component).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1230" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
import ThemeProvider from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/ui/toast";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
