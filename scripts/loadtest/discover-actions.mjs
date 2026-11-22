/**
 * Ambil ID server action dari sebuah deploy (ID berbeda di tiap build).
 *   node scripts/loadtest/discover-actions.mjs https://alamat-deploy
 * Membaca token dari out/seed.json, login sekali sebagai siswa uji, lalu mencari ID
 * di bundle halaman /exam dan /exam/<sesi>. Hasil: out/actions.json (dipakai run.mjs
 * lewat ACTIONS_FILE).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const OUT = path.join(ROOT, "scripts/loadtest/out");
const B = process.argv[2].replace(/\/$/, "");
const seed = JSON.parse(fs.readFileSync(path.join(OUT, "seed.json"), "utf8"));
const NAMES = ["lookupExamToken", "studentLoginAction", "saveAnswer", "submitExam", "toggleDoubt"];

async function scan(pagePath, found) {
  const html = await (await fetch(B + pagePath)).text();
  let all = html;
  for (const c of new Set(html.match(/\/_next\/static\/[^"'\\]+\.js/g) ?? [])) all += await (await fetch(B + c)).text();
  for (const m of all.matchAll(/"([0-9a-f]{40,44})"[^"]{0,200}?"(\w+)"/g)) if (NAMES.includes(m[2])) found[m[2]] ??= m[1];
}

const found = {};
await scan("/exam", found);
if (!found.studentLoginAction) throw new Error("ID login tidak ditemukan di /exam");

const body = new FormData();
body.append("_1_nama", "Siswa Pencari ID");
body.append("_1_kelas", "X-1");
body.append("_1_token", seed.exams[0].token);
body.append("0", JSON.stringify([{}, "$K1"]));
const res = await fetch(B + "/exam", { method: "POST", headers: { "Next-Action": found.studentLoginAction, Origin: B, Accept: "text/x-component" }, body, redirect: "manual" });
const sessionId = res.headers.get("x-action-redirect")?.match(/\/exam\/([0-9a-f-]{36})/)?.[1];
if (!sessionId) throw new Error(`Login uji gagal (HTTP ${res.status}): ${(await res.text()).slice(0, 200)}`);
await scan(`/exam/${sessionId}`, found);

const missing = NAMES.filter((n) => !found[n]);
fs.writeFileSync(path.join(OUT, "actions.json"), JSON.stringify(found, null, 2));
console.log(`ID ditemukan: ${Object.keys(found).join(", ")}${missing.length ? ` | BELUM: ${missing.join(", ")}` : ""}`);
