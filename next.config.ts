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
};

export default nextConfig;
