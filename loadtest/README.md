# Uji Beban — Kapasitas Ujian Serentak (E4)

Mengukur **berapa siswa bisa ujian bersamaan** dengan menstres komponen yang jadi
bottleneck: **database (Supabase)**. Skrip `simulate-students.mjs` memutar urutan DB
nyata tiap siswa: login → ambil soal → simpan N jawaban → submit.

> Skrip ini mengukur **ceiling DB** (paling menentukan). Angka end-to-end nyata
> biasanya sedikit di bawahnya karena ada overhead Vercel/SSR/jaringan.

## ⚠️ Wajib
- **Pakai proyek STAGING**, bukan produksi (skrip MENULIS data). Skrip menolak URL
  yang mengandung `ujicbt`/`prod`.
- Butuh **Service Role Key** (bypass RLS). Jangan commit / sebar key ini.
- Data uji bernama berawalan `[LOADTEST]` → bersihkan dengan `--cleanup`.
- Siapkan **1 ujian uji** di staging yang sudah berisi soal (mis. 20–40 soal).

## Cara menjalankan (PowerShell)
```powershell
$env:SUPABASE_URL="https://<staging>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key-staging>"
$env:EXAM_ID="<uuid-ujian-uji>"

# Simulasi 200 siswa, 30 jawaban/siswa, login tersebar 30 detik (meniru ruang tunggu)
node loadtest/simulate-students.mjs --students=200 --answers=30 --ramp=30 --confirm

# Skenario terberat: semua login serentak (ramp=0)
node loadtest/simulate-students.mjs --students=200 --answers=30 --ramp=0 --confirm

# Bersihkan semua data uji
node loadtest/simulate-students.mjs --cleanup --confirm
```

Naikkan `--students` bertahap (100 → 200 → 300 → 500) sampai p95 melonjak / muncul error.
Itulah **kapasitas praktismu** pada plan Supabase saat ini.

## Membaca hasil
```
Siswa sukses : 200/200  | error: 0
login   ms   : p50 40   p95 120  p99 180
save/ans ms  : p50 25   p95 90   p99 140
submit  ms   : p50 60   p95 200  p99 350
```
- **error > 0** atau **p95 > ~1500 ms** → mendekati/melewati batas → naikkan compute Supabase.
- **p95 stabil & error 0** pada N siswa → aman di angka itu (beri margin ~30%).

## Kriteria terima E4 (PRD)
Simulasikan ≥1 kelas (≥40) **plus** cabut koneksi acak di perangkat nyata
(matikan wifi 1–2 laptop saat mengerjakan) → pastikan **0 jawaban hilang** dan
semua sesi bisa lanjut & submit. Skrip ini menutup sisi beban DB; uji cabut-koneksi
dilakukan manual di perangkat.

## Acuan kasar (lihat diskusi kapasitas)
| Plan | Nyaman | Mentok |
|---|---|---|
| Supabase Free | ~100–150 | ~200 |
| Supabase Pro ($25) | ~500 | ~800 |
| Pro + compute add-on | 1.000–2.000+ | sesuai vCPU |

Lever termurah menaikkan kapasitas: **upgrade compute Supabase** + pastikan index
`phase7_security_hardening.sql` sudah jalan (cek `db_health_check.sql`).
