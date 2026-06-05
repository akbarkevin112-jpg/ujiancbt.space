// Regenerate public/og.png (kartu OG WhatsApp/Twitter) dari logo aktif.
// Jalankan: node scripts/gen-og.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";

const W = 1200;
const H = 630;
const logo = readFileSync("public/logo-mark.png").toString("base64");

const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1e3a8a"/>
      <stop offset="0.5" stop-color="#3b54e6"/>
      <stop offset="1" stop-color="#4f46e5"/>
    </linearGradient>
    <filter id="white" x="0" y="0" width="100%" height="100%">
      <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <image x="150" y="200" width="230" height="230" filter="url(#white)" href="data:image/png;base64,${logo}"/>
  <text x="430" y="295" font-family="Arial, Helvetica, sans-serif" font-size="92" font-weight="800" fill="#ffffff">Ujian CBT</text>
  <text x="432" y="352" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="600" fill="#ffffff" fill-opacity="0.92">Platform Ujian Online Sekolah</text>
  <text x="433" y="402" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="500" fill="#ffffff" fill-opacity="0.72">Aman &#8226; Anti-cheat &#8226; Terpantau langsung &#8226; ujiancbt.space</text>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile("public/og.png");
console.log("public/og.png regenerated");
