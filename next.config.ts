import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Paket yang HANYA dipakai di server (pipeline impor .docx & rumus). Ditandai
  // eksternal agar tak dibundel webpack (sebagian pakai dynamic require) — di-load
  // saat runtime dari node_modules. Aman di serverless Node.
  serverExternalPackages: ["pdf-parse", "omml2mathml", "mathml-to-latex", "@xmldom/xmldom"],
};

export default nextConfig;
