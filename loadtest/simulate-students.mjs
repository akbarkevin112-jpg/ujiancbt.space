#!/usr/bin/env node
/**
 * Simulator uji beban siswa — mengukur KAPASITAS DATABASE (Supabase), bottleneck
 * utama saat ujian serentak. Tiap "siswa virtual" menjalankan urutan DB nyata:
 * login (insert sesi) -> ambil soal -> simpan N jawaban -> submit.
 *
 * ⚠️  PERINGATAN
 *  - Skrip ini MENULIS data. Jalankan saat TAK ADA ujian berlangsung. Idealnya di
 *    proyek STAGING; bila di produksi, pakai ujian uji khusus + cleanup setelahnya.
 *  - Butuh SERVICE ROLE KEY (bypass RLS). Jangan commit/sebar key.
 *  - Data uji bernama "[LOADTEST]" → bersihkan dengan --cleanup.
 *  - Guard: batal otomatis bila ada sesi siswa NYATA sedang in_progress.
 *
 * MODE
 *  (a) Sekali jalan:
 *      node loadtest/simulate-students.mjs --students=200 --answers=30 --ramp=20 --confirm
 *  (b) AUTO staircase (cari titik patah, lalu BERHENTI — tidak meng-crash):
 *      node loadtest/simulate-students.mjs --auto --confirm
 *      opsi auto: --start=25 --max=1000 --errPct=5 --p95=2000 --answers=15 --ramp=0
 *  (c) Bersihkan data uji:
 *      node loadtest/simulate-students.mjs --cleanup --confirm
 *
 * Catatan: mengukur ceiling DB (melewati Vercel/Next). Angka end-to-end nyata
 * sedikit lebih rendah; dengan ruang tunggu (login tersebar) malah lebih tinggi.
 */
import { createClient } from "@supabase/supabase-js";

const NAME_PREFIX = "[LOADTEST]";
const CLASS_TAG = "LOADTEST";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function arg(name, def) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.split("=")[1];
  if (process.argv.includes(`--${name}`)) return true;
  return def;
}

// Bersihkan nilai env dari penanda placeholder yang sering kebawa saat copas:
// tanda kurung sudut <...>, kutip, dan spasi di tepi.
const clean = (v) => (v ? String(v).trim().replace(/^[<"'\s]+|[>"'\s]+$/g, "") : v);
const URL = clean(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
const KEY = clean(process.env.SUPABASE_SERVICE_ROLE_KEY);
const EXAM_ID = clean(process.env.EXAM_ID);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONFIRM = process.argv.includes("--confirm");
const CLEANUP = process.argv.includes("--cleanup");
const AUTO = process.argv.includes("--auto");

const STUDENTS = parseInt(arg("students", "100"), 10);
const ANSWERS = parseInt(arg("answers", AUTO ? "15" : "20"), 10);
const RAMP_SEC = parseInt(arg("ramp", AUTO ? "0" : "20"), 10);
// Parameter mode auto:
const START = parseInt(arg("start", "25"), 10);
const MAX_N = parseInt(arg("max", "1000"), 10);
const ERR_PCT = parseFloat(arg("errPct", "5"));
const P95_MS = parseInt(arg("p95", "2000"), 10);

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
  const { data: sessions } = await db
    .from("student_sessions")
    .select("id")
    .like("nama", `${NAME_PREFIX}%`);
  const ids = (sessions || []).map((s) => s.id);
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    await db.from("student_answers").delete().in("session_id", batch);
    await db.from("student_sessions").delete().in("id", batch);
  }
  return ids.length;
}

function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
}

async function oneStudent(i, questions, answersCount) {
  const t = {};
  const t0 = performance.now();
  const { data: session, error: sErr } = await db
    .from("student_sessions")
    .insert({
      exam_id: EXAM_ID,
      nama: `${NAME_PREFIX}-${i}`,
      kelas: CLASS_TAG,
      status: "in_progress",
      waktu_login: new Date().toISOString(),
    })
    .select("id")
    .single();
  t.login = performance.now() - t0;
  if (sErr || !session) throw sErr || new Error("gagal buat sesi");

  const toSave = questions.slice(0, answersCount);
  const saveStart = performance.now();
  for (const q of toSave) {
    const opt = (q.options || [])[0];
    const { error: aErr } = await db.from("student_answers").insert({
      session_id: session.id,
      question_id: q.id,
      option_id: opt ? opt.id : null,
      jawaban_teks: opt ? null : "loadtest",
    });
    if (aErr) throw aErr;
  }
  t.savePer = toSave.length ? (performance.now() - saveStart) / toSave.length : 0;

  const subStart = performance.now();
  await db.from("student_answers").select("id", { count: "exact", head: true }).eq("session_id", session.id);
  const { error: uErr } = await db
    .from("student_sessions")
    .update({ status: "submitted", waktu_selesai_pengerjaan: new Date().toISOString() })
    .eq("id", session.id);
  if (uErr) throw uErr;
  t.submit = performance.now() - subStart;
  return t;
}

async function simulateBatch(n, answersCount, ramp, questions) {
  const results = [];
  const errors = [];
  const wallStart = performance.now();
  const launch = async (i) => {
    if (ramp > 0) await sleep(Math.random() * ramp * 1000);
    try {
      results.push(await oneStudent(i, questions, answersCount));
    } catch (e) {
      errors.push((e && e.message) || String(e));
    }
  };
  await Promise.all(Array.from({ length: n }, (_, i) => launch(i)));
  const wall = (performance.now() - wallStart) / 1000;
  return {
    n,
    success: results.length,
    errors: errors.length,
    errPct: n ? (errors.length / n) * 100 : 0,
    loginP95: pct(results.map((r) => r.login).filter((x) => x > 0), 95),
    saveP95: pct(results.map((r) => r.savePer).filter((x) => x > 0), 95),
    submitP95: pct(results.map((r) => r.submit).filter((x) => x > 0), 95),
    submitP99: pct(results.map((r) => r.submit).filter((x) => x > 0), 99),
    wall,
    sampleErr: [...new Set(errors)].slice(0, 3),
  };
}

function printBatch(s) {
  console.log(
    `N=${String(s.n).padStart(4)}  ok ${s.success}/${s.n}  err ${s.errors} (${s.errPct.toFixed(1)}%)` +
      `  | login p95 ${s.loginP95}ms  save/ans p95 ${s.saveP95}ms  submit p95 ${s.submitP95}ms  | ${s.wall.toFixed(1)}s`
  );
  if (s.errors) console.log(`        contoh error: ${s.sampleErr.join(" | ")}`);
}

async function fetchQuestions() {
  const { data: questions, error } = await db
    .from("questions")
    .select("id, options(id)")
    .eq("exam_id", EXAM_ID)
    .order("order_num", { ascending: true });
  if (error || !questions?.length) {
    console.error("Gagal ambil soal / ujian kosong:", error?.message);
    process.exit(1);
  }
  // Guard: jangan ganggu ujian live.
  const { count: activeReal } = await db
    .from("student_sessions")
    .select("id", { count: "exact", head: true })
    .eq("exam_id", EXAM_ID)
    .eq("status", "in_progress")
    .not("nama", "like", `${NAME_PREFIX}%`);
  if ((activeReal ?? 0) > 0) {
    console.error(`BATAL: ada ${activeReal} sesi siswa NYATA in_progress di ujian ini. Jalankan saat tak ada ujian berlangsung.`);
    process.exit(1);
  }
  return questions;
}

async function runSingle(questions) {
  console.log(`Simulasi ${STUDENTS} siswa, ${ANSWERS} jawaban/siswa, ramp ${RAMP_SEC}s (${questions.length} soal).`);
  const s = await simulateBatch(STUDENTS, ANSWERS, RAMP_SEC, questions);
  console.log("\n================ HASIL ================");
  printBatch(s);
  console.log("\nBersihkan: node loadtest/simulate-students.mjs --cleanup --confirm");
}

async function runAuto(questions) {
  console.log(
    `MODE AUTO (${questions.length} soal, ${ANSWERS} jawaban/siswa, ramp ${RAMP_SEC}s).\n` +
      `Naik bertahap dari ${START}; BERHENTI saat error > ${ERR_PCT}% atau submit p95 > ${P95_MS}ms (cap ${MAX_N}).\n`
  );
  let lastHealthy = 0;
  let brokeAt = null;
  let n = START;
  for (;;) {
    const s = await simulateBatch(n, ANSWERS, RAMP_SEC, questions);
    printBatch(s);
    await cleanup(); // bersihkan sebelum level berikutnya (ukuran tabel stabil)
    const healthy = s.success > 0 && s.errPct <= ERR_PCT && s.submitP95 <= P95_MS;
    if (healthy) lastHealthy = n;
    else {
      brokeAt = n;
      console.log(`\n>>> TITIK PATAH di N=${n} (error ${s.errPct.toFixed(1)}%, submit p95 ${s.submitP95}ms).`);
      break;
    }
    if (n >= MAX_N) {
      console.log(`\n>>> Mencapai cap --max=${MAX_N} tanpa patah. Naikkan --max untuk lanjut.`);
      break;
    }
    await sleep(2000); // beri DB napas antar tingkat
    n = Math.min(MAX_N, Math.max(n + 25, Math.round(n * 1.6)));
  }
  console.log("\n================ RINGKASAN ================");
  console.log(`Kapasitas AMAN (burst serentak, ramp=${RAMP_SEC}s): ~${lastHealthy} siswa.`);
  if (brokeAt) console.log(`Mulai pecah di           : ~${brokeAt} siswa.`);
  console.log(`Ambang sehat             : error ≤ ${ERR_PCT}% & submit p95 ≤ ${P95_MS}ms.`);
  console.log(`Dengan ruang tunggu (login tersebar), kapasitas nyata biasanya LEBIH TINGGI dari angka ini.`);
  console.log(`Naikkan kapasitas: upgrade compute Supabase + pastikan phase7 (index) sudah jalan.`);
}

(async () => {
  if (CLEANUP) {
    const removed = await cleanup();
    console.log(`Selesai. ${removed} sesi uji dihapus.`);
    return;
  }
  if (!EXAM_ID) {
    console.error("ERROR: set EXAM_ID (uuid ujian uji).");
    process.exit(1);
  }
  if (!UUID_RE.test(EXAM_ID)) {
    console.error(`ERROR: EXAM_ID bukan UUID valid: "${EXAM_ID}". Jangan sertakan tanda < >; contoh benar: 50fe812a-6656-44f5-8120-89c1715499db`);
    process.exit(1);
  }
  const questions = await fetchQuestions();
  if (AUTO) await runAuto(questions);
  else await runSingle(questions);
})();
