import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin root proyek: cegah Turbopack salah pilih workspace root gara-gara ada
  // lockfile lain di direktori induk (mis. C:\Users\akbar\package-lock.json).
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Paket yang HANYA dipakai di server (pipeline impor .docx & rumus). Ditandai
  // eksternal agar tak dibundel webpack (sebagian pakai dynamic require) — di-load
  // saat runtime dari node_modules. Aman di serverless Node.
  serverExternalPackages: ["pdf-parse", "omml2mathml", "mathml-to-latex", "@xmldom/xmldom"],
  // Impor soal Word/PDF mengunggah file via Server Action. Default Next = 1MB →
  // file 1–5MB (mis. dokumen ber-gambar/tabel) DITOLAK diam-diam di level
  // framework SEBELUM action jalan, bikin importer "nyangkut". Samakan dengan
  // batas action (5MB) + sedikit overhead multipart.
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
