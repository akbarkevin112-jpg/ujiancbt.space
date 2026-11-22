/**
 * Uji beban alur siswa lewat server action asli aplikasi (bukan tiruan query).
 *
 *   node scripts/loadtest/run.mjs <jumlah-siswa> [menit-login] [port,port,... | https://alamat-deploy]
 *
 * Membaca scripts/loadtest/out/seed.json (hasil seed.mjs): token ujian dan ID soal/opsi.
 * Setiap siswa virtual: cek token -> login -> buka halaman ujian -> jawab semua soal
 * -> kumpulkan. Sebagian mengumpulkan sendiri, sisanya terkumpul otomatis saat waktu
 * habis dengan jeda acak dan percobaan ulang, persis seperti ExamShell.
 * Selama berjalan, CPU database diambil dari endpoint metrik Supabase.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const OUT = path.join(ROOT, "scripts/loadtest/out");
const env = loadEnv(path.join(ROOT, ".env.loadtest"));
const seed = JSON.parse(fs.readFileSync(path.join(OUT, "seed.json"), "utf8"));
const manifest = process.env.ACTIONS_FILE ? {} : JSON.parse(fs.readFileSync(path.join(process.env.APP_DIR || ROOT, ".next/server/server-reference-manifest.json"), "utf8"));

const prodUrl = loadEnv(path.join(ROOT, ".env.local")).NEXT_PUBLIC_SUPABASE_URL?.replace(/^"|"$/g, "");
if (!env.LOADTEST_SUPABASE_URL || env.LOADTEST_SUPABASE_URL === prodUrl) throw new Error("STOP: URL uji beban kosong atau sama dengan produksi.");

const N = Number(process.argv[2] ?? 50);
const LOGIN_MINUTES = Number(process.argv[3] ?? 2);
// Target: daftar port server lokal, atau alamat deploy (mis. https://xxx.vercel.app).
const PORTS = (process.argv[4] ?? "3101").split(",").map((t) => (/^https?:\/\//.test(t) ? t.replace(/\/$/, "") : `http://localhost:${Number(t)}`));

// ID action berbeda di tiap build: untuk deploy, pakai hasil discover-actions.mjs (ACTIONS_FILE).
const ACTION = process.env.ACTIONS_FILE ? JSON.parse(fs.readFileSync(process.env.ACTIONS_FILE, "utf8")) : {};
if (!process.env.ACTIONS_FILE) for (const [id, v] of Object.entries(manifest.node ?? {})) {
  if (["lookupExamToken", "studentLoginAction", "saveAnswer", "submitExam", "toggleDoubt"].includes(v.exportedName)) ACTION[v.exportedName] = id;
}

function loadEnv(file) {
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0 && !line.startsWith("#")) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

// ---- pencatatan ----
const stats = {};
const errors = {};
function record(name, ms, ok, detail) {
  (stats[name] ??= { ms: [], ok: 0, fail: 0 }).ms.push(ms);
  if (ok) stats[name].ok++;
  else {
    stats[name].fail++;
    const key = `${name}: ${String(detail).slice(0, 120)}`;
    errors[key] = (errors[key] ?? 0) + 1;
  }
}
const timeline = [];

// ---- pemanggilan server action ----
async function callAction(port, page, name, args, { form } = {}) {
  const t0 = performance.now();
  let res, text;
  try {
    const headers = { "Next-Action": ACTION[name], Origin: port, Accept: "text/x-component" };
    let body;
    if (form) {
      // Bentuk kiriman React untuk (prevState, formData): bagian "0" = argumen, isian form diberi awalan "_1_".
      body = new FormData();
      // Isian form harus mendahului argumen "0": server membaca form secara berurutan.
      for (const [k, v] of Object.entries(form)) body.append(`_1_${k}`, v);
      body.append("0", JSON.stringify([args[0], "$K1"]));
    } else {
      headers["Content-Type"] = "text/plain;charset=UTF-8";
      body = JSON.stringify(args);
    }
    res = await fetch(`${port}${page}`, { method: "POST", headers, body, redirect: "manual", signal: AbortSignal.timeout(60_000) });
    text = await res.text();
  } catch (e) {
    record(name, performance.now() - t0, false, e.name === "TimeoutError" ? "timeout 60 dtk" : e.message);
    return { failed: true };
  }
  const ms = performance.now() - t0;
  const redirect = res.headers.get("x-action-redirect");
  if (!res.ok && !redirect) {
    record(name, ms, false, `HTTP ${res.status}`);
    return { failed: true };
  }
  // "$undefined" = nilai kosong hasil serialisasi React, bukan error. "Ragu-ragu ... tidak aktif" = fitur dimatikan admin.
  const raw = text.match(/"error":"([^"]+)"/)?.[1];
  const err = raw && raw !== "$undefined" && !raw.includes("Ragu-ragu sedang tidak aktif") ? raw : undefined;
  record(name, ms, !err, err);
  return { redirect, error: err, text };
}

async function getPage(port, url, name) {
  const t0 = performance.now();
  try {
    const res = await fetch(`${port}${url}`, { signal: AbortSignal.timeout(60_000) });
    const html = await res.text();
    const bad = !res.ok || html.includes("Waktu ujian telah berakhir") || html.includes("Sesi tidak ditemukan");
    record(name, performance.now() - t0, !bad, bad ? `HTTP ${res.status}` : "");
    return !bad;
  } catch (e) {
    record(name, performance.now() - t0, false, e.name === "TimeoutError" ? "timeout 60 dtk" : e.message);
    return false;
  }
}

function payloadFor(q) {
  if (q.jenis === "essay") return { type: "essay", jawaban_teks: "Jawaban uraian siswa untuk uji beban. ".repeat(3) };
  if (q.jenis === "ganda_kompleks") return { type: "ganda_kompleks", jawaban_json: q.options.slice(0, 2) };
  return { type: "pilihan_ganda", option_id: q.options[Math.floor(Math.random() * q.options.length)] };
}

// ---- satu siswa virtual ----
async function student(i, examEnd) {
  const exam = seed.exams[i % seed.exams.length];
  const port = PORTS[i % PORTS.length];
  await sleep(rand(0, LOGIN_MINUTES * 60_000));

  await callAction(port, "/exam", "lookupExamToken", [exam.token]);
  const login = await callAction(port, "/exam", "studentLoginAction", [{}], {
    form: { nama: `Siswa Uji ${i}`, kelas: `X-${(i % 8) + 1}`, token: exam.token },
  });
  const sessionId = login.redirect?.match(/\/exam\/([0-9a-f-]{36})/)?.[1];
  if (!sessionId) {
    if (!login.failed && !login.error) record("studentLoginAction", 0, false, "tidak ada redirect ke halaman ujian");
    return;
  }
  const page = `/exam/${sessionId}`;
  await getPage(port, page, "bukaHalamanUjian");

  // Jawab semua soal tersebar sampai sekitar 1 menit sebelum waktu habis.
  const order = [...exam.questions].sort(() => Math.random() - 0.5);
  const manual = Math.random() < 0.4; // 40% mengumpulkan sendiri sebelum waktu habis
  const answerUntil = examEnd - (manual ? rand(90_000, 150_000) : 60_000);
  for (const q of order) {
    const left = answerUntil - Date.now();
    const remaining = order.length - order.indexOf(q);
    await sleep(Math.max(500, rand(0.6, 1.4) * (left / remaining)));
    if (Date.now() > examEnd) break;
    await callAction(port, page, "saveAnswer", [sessionId, q.id, payloadFor(q)]);
    if (q.jenis === "essay") await callAction(port, page, "saveAnswer", [sessionId, q.id, payloadFor(q)]);
    if (Math.random() < 0.08) await callAction(port, page, "toggleDoubt", [sessionId, q.id, true]);
  }

  if (manual) {
    await callAction(port, page, "submitExam", [sessionId, "submitted"]);
    return;
  }
  // Waktu habis: sama seperti ExamShell — jeda acak 0-45 dtk, lalu coba ulang bila gagal.
  await sleep(Math.max(0, examEnd - Date.now()) + rand(0, 45_000));
  for (const wait of [3_000, 6_000, 12_000, null]) {
    const r = await callAction(port, page, "submitExam", [sessionId, "time_expired"]);
    if (!r.failed && !r.error) return;
    if (wait === null) return;
    await sleep(wait);
  }
}

// ---- pengawas: Live Monitor refresh tiap 10 detik (query sama dengan getMonitorPayload) ----
const { createClient } = (await import("node:module")).createRequire(path.join(ROOT, "package.json"))("@supabase/supabase-js");
// Batas waktu 30 dtk per permintaan: bila database macet, pengawas tidak boleh menggantung selamanya.
const svc = createClient(env.LOADTEST_SUPABASE_URL, env.LOADTEST_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
  global: { fetch: (url, init = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }) },
});
const PROCTORS_PER_EXAM = Number(process.env.PENGAWAS ?? 5);
let monitorRows = 0;
async function proctor(exam, examEnd) {
  await sleep(rand(0, 10_000));
  while (Date.now() < examEnd + 30_000) {
    const t0 = performance.now();
    const results = await Promise.all([
      svc.from("exams").select("id, mapel, waktu_mulai, waktu_selesai, tipe_ujian, kategori, created_by, institution_id").eq("id", exam.id).single(),
      svc.from("questions").select("id, bobot", { count: "exact" }).eq("exam_id", exam.id),
      svc.from("student_sessions").select("id, nama, kelas, status, waktu_login, waktu_selesai_pengerjaan, score, infraction_count").eq("exam_id", exam.id),
      svc.from("seb_quit_codes").select("id, code, expires_at, is_active, created_at").eq("exam_id", exam.id).eq("is_active", true),
    ]);
    let err = results.find((r) => r.error)?.error?.message;
    // Tiru getMonitorPayload apa adanya: bila RPC monitor_answer_stats tidak ada (seperti di
    // produksi saat ini), semua jawaban ditarik per 1.000 baris dengan filter in(session_id).
    const ids = (results[2].data ?? []).map((r) => r.id);
    let rows = 0;
    if (!err && ids.length) {
      const rpc = await svc.rpc("monitor_answer_stats", { p_exam_id: exam.id });
      if (rpc.error) {
        for (let from = 0; ; from += 1000) {
          const page = await svc.from("student_answers").select("session_id, question_id, option_id, jawaban_teks, jawaban_json, nilai_diperoleh").in("session_id", ids).range(from, from + 999);
          if (page.error) { err = "jawaban: " + page.error.message; break; }
          rows += page.data.length;
          if (page.data.length < 1000) break;
        }
      }
    }
    monitorRows = Math.max(monitorRows, rows);
    record("monitorPengawas", performance.now() - t0, !err, err);
    await sleep(10_000);
  }
}

// ---- metrik database (CPU) dan CPU mesin lokal ----
async function dbCpu() {
  try {
    const auth = Buffer.from(`service_role:${env.LOADTEST_SERVICE_ROLE_KEY}`).toString("base64");
    const res = await fetch(`${env.LOADTEST_SUPABASE_URL}/customer/v1/privileged/metrics`, { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(8000) });
    const txt = await res.text();
    let idle = 0, total = 0, conns = 0, iowait = 0, memAvail = null, swapUsed = null, ioTime = 0;
    let swapTotal = 0, swapFree = 0;
    for (const line of txt.split("\n")) {
      const m = line.match(/^node_cpu_seconds_total\{[^}]*mode="(\w+)"[^}]*\} ([\d.e+]+)/);
      if (m) { total += Number(m[2]); if (m[1] === "idle" || m[1] === "iowait") idle += Number(m[2]); if (m[1] === "iowait") iowait += Number(m[2]); }
      const mem = line.match(/^node_memory_(MemAvailable|SwapTotal|SwapFree)_bytes\S* ([\d.e+]+)/);
      if (mem?.[1] === "MemAvailable") memAvail = Number(mem[2]);
      if (mem?.[1] === "SwapTotal") swapTotal = Number(mem[2]);
      if (mem?.[1] === "SwapFree") swapFree = Number(mem[2]);
      const io = line.match(/^node_disk_io_time_seconds_total\{[^}]*\} ([\d.e+]+)/);
      if (io) ioTime += Number(io[1]);
      const c = line.match(/^pg_stat_database_num_backends\{[^}]*datname="postgres"[^}]*\} ([\d.]+)/) ?? line.match(/^pg_stat_activity_count\{[^}]*\} ([\d.]+)/);
      if (c) conns += Number(c[1]);
    }
    if (swapTotal) swapUsed = swapTotal - swapFree;
    return { idle, total, conns, iowait, memAvail, swapUsed, ioTime, at: Date.now() };
  } catch {
    return null;
  }
}
function localCpu() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) { idle += c.times.idle; total += Object.values(c.times).reduce((a, b) => a + b, 0); }
  return { idle, total };
}

function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
}

// ---- jalankan ----
const start = Date.now();
const examEnd = new Date(seed.exams[0].waktu_selesai).getTime();
console.log(`Uji ${N} siswa, login tersebar ${LOGIN_MINUTES} menit, ${PORTS.length} server lokal, waktu habis ${new Date(examEnd).toLocaleTimeString("id-ID")}`);
let prevDb = await dbCpu();
let prevLocal = localCpu();
const sampler = setInterval(async () => {
  const db = await dbCpu();
  const loc = localCpu();
  const point = { t: Math.round((Date.now() - start) / 1000) };
  if (db && prevDb && db.total > prevDb.total) point.dbCpu = Math.round(100 * (1 - (db.idle - prevDb.idle) / (db.total - prevDb.total)));
  if (db) point.dbConn = db.conns;
  if (db && prevDb && db.total > prevDb.total) point.ioWait = Math.round((100 * (db.iowait - prevDb.iowait)) / (db.total - prevDb.total));
  if (db && prevDb && db.ioTime > prevDb.ioTime) point.diskBusy = Math.round((100 * (db.ioTime - prevDb.ioTime)) / ((db.at - prevDb.at) / 1000));
  if (db?.memAvail != null) point.memMB = Math.round(db.memAvail / 1e6);
  if (db?.swapUsed != null) point.swapMB = Math.round(db.swapUsed / 1e6);
  point.localCpu = Math.round(100 * (1 - (loc.idle - prevLocal.idle) / (loc.total - prevLocal.total)));
  const done = Object.values(stats).reduce((a, s) => a + s.ok + s.fail, 0);
  point.req = done;
  timeline.push(point);
  prevDb = db ?? prevDb;
  prevLocal = loc;
  process.stdout.write(`t=${point.t}s req=${done} dbCPU=${point.dbCpu ?? "?"}% iowait=${point.ioWait ?? "?"}% disk=${point.diskBusy ?? "?"}% RAM=${point.memMB ?? "?"}MB swap=${point.swapMB ?? "?"}MB lokalCPU=${point.localCpu}% gagal=${Object.values(stats).reduce((a, s) => a + s.fail, 0)}\n`);
}, 5000);

await Promise.all([
  ...Array.from({ length: N }, (_, i) => student(i, examEnd)),
  ...seed.exams.flatMap((exam) => Array.from({ length: PROCTORS_PER_EXAM }, () => proctor(exam, examEnd))),
]);
clearInterval(sampler);

const summary = {
  siswa: N,
  durasiDetik: Math.round((Date.now() - start) / 1000),
  aksi: Object.fromEntries(Object.entries(stats).map(([k, s]) => [k, { jumlah: s.ok + s.fail, gagal: s.fail, p50: pct(s.ms, 50), p95: pct(s.ms, 95), p99: pct(s.ms, 99), maks: pct(s.ms, 100) }])),
  errors,
  puncakDbCpu: Math.max(0, ...timeline.map((p) => p.dbCpu ?? 0)),
  puncakIowait: Math.max(0, ...timeline.map((p) => p.ioWait ?? 0)),
  ramTersisaMinMB: Math.min(...timeline.map((p) => p.memMB ?? Infinity)),
  swapMaksMB: Math.max(0, ...timeline.map((p) => p.swapMB ?? 0)),
  barisJawabanPerRefreshMonitor: monitorRows,
  puncakLokalCpu: Math.max(0, ...timeline.map((p) => p.localCpu ?? 0)),
  timeline,
};
fs.writeFileSync(path.join(OUT, `hasil-${N}.json`), JSON.stringify(summary, null, 2));
console.table(summary.aksi);
console.log("error:", summary.errors);
console.log(`puncak CPU database ${summary.puncakDbCpu}% | puncak CPU mesin lokal ${summary.puncakLokalCpu}%`);
