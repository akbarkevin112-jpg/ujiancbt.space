import type { MetadataRoute } from "next";

// Web App Manifest — membuat portal installable sebagai PWA (Add to Home Screen)
// dan menjadi dasar pembungkusan APK. Konvensi file App Router Next 16:
// menghasilkan /manifest.webmanifest. Lihat node_modules/next/dist/docs/.../manifest.md
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ujian CBT — Portal Pengelola",
    short_name: "Ujian CBT",
    description:
      "Kelola ujian, pantau langsung, lihat hasil & rapor — aplikasi pengelola untuk admin & guru.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0B1020",
    theme_color: "#0B1020",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
