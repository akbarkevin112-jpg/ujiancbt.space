/**
 * Build aplikasi yang terhubung ke project uji beban, lalu jalankan beberapa server lokal.
 *   node scripts/loadtest/serve.mjs [jumlah-server] [--skip-build]
 * Variabel lingkungan proses menimpa .env.local, jadi build ini memakai project uji.
 * Sebelum server dinyalakan, hasil build diperiksa: tidak boleh ada alamat produksi.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const read = (f) => Object.fromEntries(fs.readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
const env = read(".env.loadtest");
const prod = read(".env.local");
const prodRef = new URL(prod.NEXT_PUBLIC_SUPABASE_URL).host.split(".")[0];
const testRef = new URL(env.LOADTEST_SUPABASE_URL).host.split(".")[0];
if (prodRef === testRef) throw new Error("STOP: project uji beban sama dengan produksi.");

const COUNT = Number(process.argv[2] ?? 4);
const BASE = Number(process.env.BASE_PORT ?? 3101);
// Aplikasi bisa dijalankan dari salinan di luar OneDrive (APP_DIR); .env tetap dibaca dari ROOT.
const APP = process.env.APP_DIR || ROOT;
const NEXT_BIN = path.join(APP, "node_modules/next/dist/bin/next");
const childEnv = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: env.LOADTEST_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: env.LOADTEST_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: env.LOADTEST_SERVICE_ROLE_KEY,
  NEXT_TELEMETRY_DISABLED: "1",
};
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (!process.argv.includes("--skip-build")) {
  console.log("Build aplikasi untuk project uji beban...");
  const b = spawnSync(process.execPath, [NEXT_BIN, "build"], { cwd: APP, env: childEnv, stdio: "inherit" });
  if (b.status !== 0) throw new Error("build gagal");
}

// Pengaman: hasil build tidak boleh menyimpan alamat project produksi.
function scan(dir) {
  let hitProd = false, hitTest = false;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name === "cache" || e.name === "dev") continue; const r = scan(p); hitProd ||= r.hitProd; hitTest ||= r.hitTest; }
    else if (/\.(js|json|html|rsc)$/.test(e.name)) { const t = fs.readFileSync(p, "utf8"); hitProd ||= t.includes(prodRef); hitTest ||= t.includes(testRef); }
  }
  return { hitProd, hitTest };
}
const { hitProd, hitTest } = scan(path.join(APP, ".next"));
if (hitProd || !hitTest) throw new Error(`STOP: build tidak menunjuk ke project uji beban (produksi=${hitProd}, uji=${hitTest}).`);
console.log("Build aman: menunjuk ke project uji beban, tidak ada alamat produksi.");

// Nyalakan bergantian: di folder OneDrive, banyak proses membaca file yang sama sekaligus
// bisa gagal "UNKNOWN: read". Server yang mati saat start dicoba lagi.
function startServer(port, attempt = 1) {
  const p = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(port)], { cwd: APP, env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
  p.stdout.on("data", (d) => { if (/Ready|error/i.test(d)) process.stdout.write(`[${port}] ${d}`); });
  p.stderr.on("data", (d) => { if (/Error|error/.test(d)) process.stdout.write(`[${port}] ${String(d).split("\n")[0]}\n`); });
  p.on("exit", (code) => {
    process.stdout.write(`[${port}] berhenti (kode ${code})\n`);
    if (attempt < 5) setTimeout(() => startServer(port, attempt + 1), 5000);
  });
}
for (let i = 0; i < COUNT; i++) {
  startServer(BASE + i);
  await new Promise((r) => setTimeout(r, 12000));
}
console.log(`Menyalakan ${COUNT} server di port ${BASE}-${BASE + COUNT - 1}.`);
