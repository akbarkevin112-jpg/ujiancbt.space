/**
 * Isi data uji ke project Supabase KHUSUS uji beban (bukan produksi).
 *
 *   node scripts/loadtest/seed.mjs <menit-ujian> [jumlah-sekolah]
 *
 * Membuat sekolah (paket Pro, kuota longgar) dan satu ujian per sekolah berisi 40 soal:
 * 30 pilihan ganda, 5 ganda kompleks, 5 essay. Ujian sudah dimulai dan berakhir
 * <menit-ujian> menit lagi. Hasil (token + ID soal/opsi) ditulis ke out/seed.json.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const { createClient } = createRequire(path.join(ROOT, "package.json"))("@supabase/supabase-js");
const read = (f) => Object.fromEntries(fs.readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; }));
const env = read(".env.loadtest");
const prod = read(".env.local");

if (!env.LOADTEST_SUPABASE_URL || !env.LOADTEST_SERVICE_ROLE_KEY) throw new Error("Isi LOADTEST_SUPABASE_URL dan LOADTEST_SERVICE_ROLE_KEY di .env.loadtest");
if (env.LOADTEST_SUPABASE_URL === prod.NEXT_PUBLIC_SUPABASE_URL) throw new Error("STOP: URL uji beban sama dengan produksi.");

const MINUTES = Number(process.argv[2] ?? 12);
const SCHOOLS = Number(process.argv[3] ?? 3);
const sb = createClient(env.LOADTEST_SUPABASE_URL, env.LOADTEST_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const now = Date.now();
const waktuMulai = new Date(now - 60_000).toISOString();
const waktuSelesai = new Date(now + MINUTES * 60_000).toISOString();
const text = (i) => `Soal nomor ${i}. ` + "Bacalah wacana berikut dengan saksama, lalu tentukan jawaban yang paling tepat berdasarkan isi bacaan. ".repeat(2);

const exams = [];
for (let s = 1; s <= SCHOOLS; s++) {
  const [inst] = must(await sb.from("institutions").insert({
    nama: `Sekolah Uji Beban ${s}`, slug: `uji-beban-${s}-${crypto.randomBytes(3).toString("hex")}`,
    status: "active", plan: "pro", founding: false, institution_type: "school",
    plan_expires_at: new Date(now + 30 * 864e5).toISOString(), max_concurrent_students: 5000, max_students_override: 5000,
  }).select("id"), "institutions");

  const token = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  const [exam] = must(await sb.from("exams").insert({
    institution_id: inst.id, mapel: `Uji Beban ${s}`, token, tipe_ujian: "internal",
    waktu_mulai: waktuMulai, waktu_selesai: waktuSelesai, durasi_minimal_tombol_selesai: 0,
    acak_soal: true, acak_opsi: true, peserta_mode: "bebas", kkm: 75, kategori: "sas",
    aktif: true, soal_per_halaman: 1, ulang_aktif: false, allow_minigame: false, results_published: false,
  }).select("id, token, waktu_selesai"), "exams");

  const jenis = (i) => (i <= 30 ? "pilihan_ganda" : i <= 35 ? "ganda_kompleks" : "essay");
  const qs = must(await sb.from("questions").insert(
    Array.from({ length: 40 }, (_, k) => ({ exam_id: exam.id, teks_soal: text(k + 1), bobot: 2.5, order_num: k + 1, jenis_soal: jenis(k + 1) }))
  ).select("id, order_num, jenis_soal"), "questions");

  const optRows = [];
  for (const q of qs) {
    if (q.jenis_soal === "essay") continue;
    for (let o = 0; o < 5; o++) optRows.push({ question_id: q.id, teks_pilihan: `Pilihan ${"ABCDE"[o]} untuk soal ${q.order_num}`, is_correct: q.jenis_soal === "ganda_kompleks" ? o < 2 : o === 0 });
  }
  const opts = must(await sb.from("options").insert(optRows).select("id, question_id"), "options");

  exams.push({
    id: exam.id, token: exam.token, waktu_selesai: exam.waktu_selesai,
    questions: qs.sort((a, b) => a.order_num - b.order_num).map((q) => ({ id: q.id, jenis: q.jenis_soal, options: opts.filter((o) => o.question_id === q.id).map((o) => o.id) })),
  });
}

fs.mkdirSync(path.join(ROOT, "scripts/loadtest/out"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "scripts/loadtest/out/seed.json"), JSON.stringify({ dibuat: new Date().toISOString(), exams }, null, 2));
console.log(`${exams.length} ujian siap, waktu habis ${new Date(waktuSelesai).toLocaleTimeString("id-ID")}. Token: ${exams.map((e) => e.token).join(", ")}`);
