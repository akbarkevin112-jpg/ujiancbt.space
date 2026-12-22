"use client";

import { usePathname } from "next/navigation";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Halaman yang dipakai siswa saat ujian. Tampilannya tidak ikut desain ulang. */
function isStudentRoute(pathname: string | null) {
  return !!pathname && (pathname.startsWith("/exam") || pathname.startsWith("/seb-quit"));
}

export default function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const student = isStudentRoute(pathname);
  return (
    <NextThemesProvider
      attribute="data-theme"
      // Siswa tetap gelap seperti sebelumnya (kunci penyimpanan lama), supaya
      // layar ujian di lab tidak tiba-tiba berubah. Dashboard, landing, dan
      // halaman masuk memakai desain baru yang terang; mode gelap dipilih
      // sendiri dari menu akun.
      storageKey={student ? "theme" : "tema"}
      defaultTheme={student ? "dark" : "light"}
      enableSystem={false}
      disableTransitionOnChange={false}
    >
      {children}
    </NextThemesProvider>
  );
}
