/**
 * Salin STRUKTUR skema public dari produksi ke project uji beban (tanpa data).
 *   node scripts/loadtest/copy-schema.mjs
 * Butuh Docker (image postgres). Connection string diteruskan lewat variabel
 * lingkungan ke container, tidak muncul di argumen perintah.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const read = (f) => Object.fromEntries(fs.readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
const env = read(".env.loadtest");
const prod = read(".env.local");

const ref = (url) => new URL(url).host.split(".")[0];
const prodRef = ref(prod.NEXT_PUBLIC_SUPABASE_URL);
const testRef = ref(env.LOADTEST_SUPABASE_URL);
if (!env.PROD_DB_URL || !env.LOADTEST_DB_URL) throw new Error("Isi PROD_DB_URL dan LOADTEST_DB_URL di .env.loadtest");
if (prodRef === testRef) throw new Error("STOP: project uji beban sama dengan produksi.");
if (!env.PROD_DB_URL.includes(prodRef)) throw new Error("PROD_DB_URL bukan milik project produksi.");
if (!env.LOADTEST_DB_URL.includes(testRef) || env.LOADTEST_DB_URL.includes(prodRef)) throw new Error("STOP: LOADTEST_DB_URL bukan milik project uji beban.");

// Alamat "Direct" (db.<ref>.supabase.co) hanya IPv6. Ubah ke Session pooler (IPv4) memakai
// server pooler yang sama dengan project uji (region sama), password tetap.
function toPooler(direct, poolerSample) {
  const d = new URL(direct);
  if (!d.hostname.startsWith("db.")) return [direct];
  const ref = d.hostname.split(".")[1];
  const host = new URL(poolerSample).hostname;
  const hosts = [...new Set([host, host.replace(/^aws-0-/, "aws-1-"), host.replace(/^aws-1-/, "aws-0-")])];
  return hosts.map((h) => {
    const u = new URL(direct);
    u.hostname = h;
    u.port = "5432";
    u.username = `postgres.${ref}`;
    return u.toString();
  });
}

// Pakai image postgres terbaru yang sudah ada di laptop (pg_dump harus >= versi server).
const local = spawnSync("docker", ["images", "--format", "{{.Repository}}:{{.Tag}}"], { encoding: "utf8" }).stdout.split("\n").filter((t) => t.startsWith("postgres:"));
const major = (t) => Number(t.split(":")[1].match(/^\d+/)?.[0] ?? 0);
const IMAGE = local.sort((a, b) => major(b) - major(a))[0];
if (!IMAGE) throw new Error("Belum ada image postgres di Docker. Jalankan: docker pull postgres:18");
let PROD_URL = null;
let ver = null;
for (const candidate of toPooler(env.PROD_DB_URL, env.LOADTEST_DB_URL)) {
  ver = spawnSync("docker", ["run", "--rm", "-e", "SRC", IMAGE, "sh", "-c", 'psql "$SRC" -tAc "show server_version_num"'], { env: { ...process.env, SRC: candidate }, encoding: "utf8" });
  if (Number(ver.stdout.trim()) > 0) { PROD_URL = candidate; break; }
}
const serverMajor = Math.floor(Number(ver?.stdout.trim() ?? 0) / 10000);
if (!PROD_URL) throw new Error("Gagal konek ke produksi: " + (ver?.stderr || "").replace(/postgres(ql)?:\/\/\S+/g, "***").slice(0, 300));
if (serverMajor > major(IMAGE)) throw new Error(`Produksi Postgres ${serverMajor}, image lokal ${IMAGE} terlalu lama. Jalankan: docker pull postgres:${serverMajor}`);
console.log(`Memakai ${IMAGE} untuk server Postgres ${serverMajor}.`);
const out = path.join(ROOT, "scripts/loadtest/out");
fs.mkdirSync(out, { recursive: true });

console.log("Menyalin struktur skema public dari produksi (tanpa data)...");
const dump = spawnSync("docker", ["run", "--rm", "-e", "SRC", IMAGE, "sh", "-c", 'pg_dump --schema-only --schema=public --no-owner "$SRC"'], {
  env: { ...process.env, SRC: PROD_URL },
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (dump.status !== 0) throw new Error("pg_dump gagal: " + dump.stderr.slice(0, 500));
// Skema public sudah ada di project baru; baris pembuatnya tidak perlu.
const schema = dump.stdout.replace(/^CREATE SCHEMA public;$/m, "").replace(/^COMMENT ON SCHEMA public IS .*;$/m, "");
fs.writeFileSync(path.join(out, "schema.sql"), schema);
console.log(`Struktur tersalin: ${schema.split("\n").length} baris. Menerapkan ke project uji beban...`);

// Baca dari file yang di-mount: lewat stdin, psql sempat berhenti di tengah tanpa pesan ERROR.
const apply = spawnSync("docker", ["run", "--rm", "-e", "DST", "-v", `${out.replace(/\\/g, "/")}:/w`, IMAGE, "sh", "-c", 'psql "$DST" -q -v ON_ERROR_STOP=0 -f /w/schema.sql'], {
  env: { ...process.env, DST: env.LOADTEST_DB_URL, MSYS_NO_PATHCONV: "1" },
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const errs = (apply.stderr || "").split("\n").filter((l) => l.includes("ERROR"));
const unique = [...new Set(errs.map((l) => l.replace(/^.*ERROR:\s*/, "")))];
console.log(`Selesai. ${errs.length} error${unique.length ? ":" : ""}`);
unique.slice(0, 20).forEach((e) => console.log("  -", e));
