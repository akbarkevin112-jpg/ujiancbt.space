#!/usr/bin/env node
/**
 * Simulator uji beban siswa — mengukur KAPASITAS DATABASE (Supabase), yang
 * merupakan bottleneck utama saat ujian serentak. Tiap "siswa virtual"
 * menjalankan urutan DB nyata: login (insert sesi) -> ambil soal+opsi ->
 * simpan N jawaban -> submit (baca jawaban + update sesi).
 *
 * ⚠️  PERINGATAN
 *  - JALANKAN DI PROYEK STAGING, bukan produksi (skrip ini MENULIS data).
 *  - Butuh SERVICE ROLE KEY (bypass RLS). Jangan commit key. Jangan jalankan
 *    dari mesin yang tidak tepercaya.
 *  - Semua data uji diberi nama berawalan "[LOADTEST]" dan bisa dibersihkan
 *    dengan flag --cleanup.
 *
 * PEMAKAIAN (PowerShell):
 *   $env:SUPABASE_URL="https://xxxx.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="..."
 *   $env:EXAM_ID="<uuid ujian uji>"
 *   node loadtest/simulate-students.mjs --students=200 --answers=30 --ramp=30 --confirm
 *   node loadtest/simulate-students.mjs --cleanup --confirm   # bersihkan data uji
 *
 * Catatan: skrip ini melewati lapisan Vercel/Next (mengukur DB murni). Angka
 * nyata end-to-end biasanya sedikit lebih rendah karena overhead jaringan/SSR.
 */
import { createClient } from "@supabase/supabase-js";

const NAME_PREFIX = "[LOADTEST]";
const CLASS_TAG = "LOADTEST";

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.split("=")[1];
  if (process.argv.includes(`--${name}`)) return true;
  return def;
}

const URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const EXAM_ID = process.env.EXAM_ID;
const CONFIRM = process.argv.includes("--confirm");
const CLEANUP = process.argv.includes("--cleanup");
const STUDENTS = parseInt(arg("students", "100"), 10);
const ANSWERS = parseInt(arg("answers", "20"), 10);
const RAMP_SEC = parseInt(arg("ramp", "20"), 10); // sebar login selama N detik (ruang tunggu)

if (!URL || !KEY) {
  console.error("ERROR: set SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
if (!CONFIRM) {
  console.error("ERROR: tambahkan --confirm (skrip ini MENULIS data uji ke DB).");
  process.exit(1);
}

const db = createClient(URL, KEY, { auth: { persistSession: false } });

async function cleanup() {
  console.log(`Membersihkan sesi ${NAME_PREFIX}* ...`);
  const { data: sessions } = await db
    .from("student_sessions")
    .select("id")
    .like("nama", `${NAME_PREFIX}%`);
  const ids = (sessions || []).map((s) => s.id);
  if (ids.length) {
    // hapus per batch agar tidak kena limit
    for (let i = 0; i < ids.length; i += 200) {
      const batch = ids.slice(i, i + 200);
      await db.from("student_answers").delete().in("session_id", batch);
      await db.from("student_sessions").delete().in("id", batch);
    }
  }
  console.log(`Selesai. ${ids.length} sesi uji dihapus.`);
}

function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
}

async function oneStudent(i, questions) {
  const t = {};
  const mark = async (label, fn) => {
    const start = performance.now();
    try {
      const r = await fn();
      t[label] = performance.now() - start;
      return r;
    } catch (e) {
      t[label] = -1;
      t.error = (e && e.message) || String(e);
      throw e;
    }
  };

  // 1) login: buat sesi
  const { data: session, error: sErr } = await mark("login", async () =>
    db
      .from("student_sessions")
      .insert({
        exam_id: EXAM_ID,
        nama: `${NAME_PREFIX}-${i}`,
        kelas: CLASS_TAG,
        status: "in_progress",
        waktu_login: new Date().toISOString(),
      })
      .select("id")
      .single()
  );
  if (sErr || !session) throw sErr || new Error("no session");

  // 2) ambil soal sudah dilakukan sekali di luar (questions param)
  t.fetch = 0;

  // 3) simpan N jawaban (pilih opsi pertama bila ada)
  const toSave = questions.slice(0, ANSWERS);
  const saveStart = performance.now();
  for (const q of toSave) {
    const opt = (q.options || [])[0];
    await db.from("student_answers").insert({
      session_id: session.id,
      question_id: q.id,
      option_id: opt ? opt.id : null,
      jawaban_teks: opt ? null : "loadtest",
    });
  }
  t.saveTotal = performance.now() - saveStart;
  t.savePer = toSave.length ? t.saveTotal / toSave.length : 0;

  // 4) submit: baca jawaban + update sesi
  await mark("submit", async () => {
    await db.from("student_answers").select("id", { count: "exact", head: true }).eq("session_id", session.id);
    return db
      .from("student_sessions")
      .update({ status: "submitted", waktu_selesai_pengerjaan: new Date().toISOString() })
      .eq("id", session.id);
  });

  return t;
}

async function run() {
  console.log(`Ambil soal ujian ${EXAM_ID} ...`);
  const { data: questions, error: qErr } = await db
    .from("questions")
    .select("id, options(id)")
    .eq("exam_id", EXAM_ID)
    .order("order_num", { ascending: true });
  if (qErr || !questions?.length) {
    console.error("Gagal ambil soal / ujian kosong:", qErr?.message);
    process.exit(1);
  }
  console.log(`Ujian punya ${questions.length} soal. Simulasi ${STUDENTS} siswa, ${ANSWERS} jawaban/siswa, ramp ${RAMP_SEC}s.`);

  // Jangan ganggu ujian live: batalkan bila ada sesi siswa NYATA sedang in_progress.
  const { count: activeReal } = await db
    .from("student_sessions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", EXAM_ID)
    .eq("status", "in_progress")
    .not("nama", "like", `${NAME_PREFIX}%`);
  if ((activeReal ?? 0) > 0) {
    console.error(
      `BATAL: ada ${activeReal} sesi siswa NYATA sedang in_progress di ujian ini. ` +
        "Gunakan ujian uji khusus atau jalankan saat tak ada ujian berlangsung."
    );
    process.exit(1);
  }

  const results = [];
  const errors = [];
  const wallStart = performance.now();

  const launch = async (i) => {
    if (RAMP_SEC > 0) await new Promise((r) => setTimeout(r, Math.random() * RAMP_SEC * 1000));
    try {
      results.push(await oneStudent(i, questions));
    } catch (e) {
      errors.push((e && e.message) || String(e));
    }
  };

  await Promise.all(Array.from({ length: STUDENTS }, (_, i) => launch(i)));

  const wall = (performance.now() - wallStart) / 1000;
  const logins = results.map((r) => r.login).filter((x) => x > 0);
  const saves = results.map((r) => r.savePer).filter((x) => x > 0);
  const submits = results.map((r) => r.submit).filter((x) => x > 0);

  console.log("\n================ HASIL ================");
  console.log(`Siswa sukses : ${results.length}/${STUDENTS}  | error: ${errors.length}`);
  console.log(`Total waktu  : ${wall.toFixed(1)} s`);
  console.log(`login   ms   : p50 ${pct(logins, 50)}  p95 ${pct(logins, 95)}  p99 ${pct(logins, 99)}`);
  console.log(`save/ans ms  : p50 ${pct(saves, 50)}  p95 ${pct(saves, 95)}  p99 ${pct(saves, 99)}`);
  console.log(`submit  ms   : p50 ${pct(submits, 50)}  p95 ${pct(submits, 95)}  p99 ${pct(submits, 99)}`);
  if (errors.length) console.log(`Contoh error : ${errors.slice(0, 3).join(" | ")}`);
  console.log("\nBersihkan data uji: node loadtest/simulate-students.mjs --cleanup --confirm");
  console.log("Panduan baca angka: lihat loadtest/README.md");
}

(async () => {
  if (CLEANUP) {
    await cleanup();
    return;
  }
  if (!EXAM_ID) {
    console.error("ERROR: set EXAM_ID (uuid ujian uji di staging).");
    process.exit(1);
  }
  await run();
})();
