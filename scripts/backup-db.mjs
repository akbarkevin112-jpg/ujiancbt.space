/**
 * Backup database produksi ke folder di LUAR repo (../backup-db/<tanggal>_<jam>-WIB/).
 *
 *   node scripts/backup-db.mjs
 *
 * Butuh Docker (image postgres:18) dan file .env.backup berisi:
 *   PROD_DB_URL=postgresql://...   (connection string database produksi)
 * Kunci Supabase dibaca dari .env.local. Skrip ini hanya MEMBACA produksi.
 *
 * Hasil:
 *   schema.sql         struktur skema public (tabel, fungsi, policy RLS)
 *   data.sql           data public + auth (akun guru/admin, termasuk hash password) + metadata storage
 *   storage/<bucket>/  salinan file Storage (gambar soal, logo)
 *   BACA-DULU.txt      isi backup dan cara memulihkan
 *
 * Jangan commit hasil backup ke git: berisi data pribadi siswa dan guru.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
const read = (f) => Object.fromEntries(fs.readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
const prod = read(".env.local");
const env = read(".env.backup");
if (!env.PROD_DB_URL) throw new Error("Isi PROD_DB_URL di .env.backup");

const ref = new URL(prod.NEXT_PUBLIC_SUPABASE_URL).host.split(".")[0];
if (!env.PROD_DB_URL.includes(ref)) throw new Error("PROD_DB_URL bukan milik project produksi di .env.local");

// Alamat "Direct" (db.<ref>.supabase.co) hanya IPv6; pakai Session pooler region Seoul (IPv4).
function candidates(url) {
  const u = new URL(url);
  if (!u.hostname.startsWith("db.")) return [url];
  return ["aws-1-ap-northeast-2.pooler.supabase.com", "aws-0-ap-northeast-2.pooler.supabase.com"].map((h) => {
    const c = new URL(url);
    c.hostname = h;
    c.port = "5432";
    c.username = `postgres.${ref}`;
    return c.toString();
  });
}

// Nama folder memakai jam lokal (WIB), misalnya 2026-11-22_10-47-WIB.
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-WIB`;
const OUT = path.resolve(ROOT, "..", "backup-db", stamp);
fs.mkdirSync(OUT, { recursive: true });
const IMAGE = "postgres:18";
const docker = (args, dbUrl) => spawnSync("docker", ["run", "--rm", "-e", "SRC", "-v", `${OUT.replace(/\\/g, "/")}:/out`, IMAGE, "sh", "-c", args], { env: { ...process.env, SRC: dbUrl, MSYS_NO_PATHCONV: "1" }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const hide = (s) => (s || "").replace(/postgres(ql)?:\/\/\S+/g, "***");

let DB = null;
for (const c of candidates(env.PROD_DB_URL)) {
  const r = docker('psql "$SRC" -tAc "select 1"', c);
  if (r.stdout.trim() === "1") { DB = c; break; }
}
if (!DB) throw new Error("Gagal konek ke database produksi. Periksa password di PROD_DB_URL.");

console.log(`Backup ke ${OUT}`);
// Format SQL biasa, mengikuti panduan backup/restore Supabase.
const steps = [
  ["schema.sql", 'pg_dump "$SRC" --schema-only --schema=public --no-owner -f /out/schema.sql'],
  ["data.sql", 'pg_dump "$SRC" --data-only --schema=public --schema=auth --schema=storage --exclude-table=auth.schema_migrations --exclude-table=storage.migrations --no-owner -f /out/data.sql'],
];
for (const [name, cmd] of steps) {
  const r = docker(cmd, DB);
  if (r.status !== 0) throw new Error(`${name} gagal: ${hide(r.stderr).slice(0, 400)}`);
  console.log(`  ${name}: ${(fs.statSync(path.join(OUT, name)).size / 1e6).toFixed(2)} MB`);
}

// Ringkasan isi: jumlah baris per tabel (estimasi cepat dari statistik Postgres).
const counts = docker(`psql "$SRC" -tA -F" " -c "select relname, n_live_tup from pg_stat_user_tables where schemaname='public' order by n_live_tup desc"`, DB).stdout.trim();

// Salin file Storage lewat API (hanya baca).
const { createClient } = createRequire(path.join(ROOT, "package.json"))("@supabase/supabase-js");
const sb = createClient(prod.NEXT_PUBLIC_SUPABASE_URL, prod.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
let files = 0, bytes = 0;
const { data: buckets, error: bErr } = await sb.storage.listBuckets();
if (bErr) console.log("  storage: gagal membaca daftar bucket:", bErr.message);
async function walk(bucket, prefix) {
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error || !data?.length) return;
    for (const item of data) {
      const p = prefix ? `${prefix}/${item.name}` : item.name;
      if (!item.id) { await walk(bucket, p); continue; } // folder
      const { data: blob, error: dErr } = await sb.storage.from(bucket).download(p);
      if (dErr) { console.log(`  gagal unduh ${bucket}/${p}: ${dErr.message}`); continue; }
      const dest = path.join(OUT, "storage", bucket, p);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const buf = Buffer.from(await blob.arrayBuffer());
      fs.writeFileSync(dest, buf);
      files++; bytes += buf.length;
    }
    if (data.length < 1000) return;
  }
}
for (const b of buckets ?? []) await walk(b.name, "");
console.log(`  storage: ${files} file, ${(bytes / 1e6).toFixed(2)} MB dari ${(buckets ?? []).length} bucket`);

fs.writeFileSync(path.join(OUT, "BACA-DULU.txt"), `Backup database ujiancbt.space — ${new Date().toLocaleString("id-ID")}
Project Supabase: ${ref}

PERHATIAN: berisi data pribadi siswa dan guru. Jangan dibagikan dan jangan di-commit ke git.

Isi:
- schema.sql         : struktur skema public (tabel, fungsi, policy RLS, index)
- data.sql           : data public (sekolah, ujian, soal, sesi, jawaban, nilai, dll.),
                       data auth (akun guru/admin termasuk hash password), dan metadata storage
- storage/<bucket>/  : salinan file di Supabase Storage (gambar soal, logo)

Cara memulihkan ke project Supabase baru (panduan resmi Supabase "Backup and Restore"; butuh Docker):
1. Pulihkan struktur lalu data dalam satu transaksi:
   docker run --rm -e DST -v "<folder ini>:/in" postgres:18 sh -c 'psql "$DST" --single-transaction -v ON_ERROR_STOP=1 -f /in/schema.sql -c "SET session_replication_role = replica" -f /in/data.sql'
   (DST = connection string Session pooler project baru.)
2. Unggah ulang isi folder storage/ ke bucket dengan nama yang sama (bucket question-images bersifat publik).
3. Bila URL project berubah, ganti alamat gambar di kolom questions.gambar dan options.gambar,
   lalu ganti URL dan key Supabase di environment variable Vercel.

Jumlah baris per tabel saat backup (perkiraan):
${counts}
`);
console.log("Selesai. Lihat BACA-DULU.txt di folder backup.");
