# PRD — Ujian CBT (ujiancbt.space)
### Peningkatan Makro & Lingkup MVP yang Benar-benar Dibutuhkan User

> Dokumen ini menentukan **arah produk (makro)** dan **lingkup MVP** yang fungsional & relevan
> untuk Ujian CBT — SaaS ujian berbasis komputer multi-tenant untuk sekolah di Indonesia.
> Fokus: hal yang **memblok pemakaian nyata** dan **paling dibutuhkan** ketiga persona, bukan fitur "wah".

---

## 1. Visi & North Star
**Visi:** Sekolah bisa menjalankan ujian digital yang **aman, lancar, dan rapi** — dari membuat soal sampai nilai keluar — **dalam hitungan menit, tanpa drama teknis.**

**North Star Metric:** **Jumlah sesi-ujian yang selesai sukses per bulan** (peserta menyelesaikan ujian tanpa kegagalan teknis). Ini menyatukan akuisisi (sekolah baru), aktivasi (benar-benar ujian), dan keandalan.

**Prinsip:**
1. **Keandalan di atas fitur** — sekolah paling takut "ujian ngadat".
2. **Cepat ke nilai** — guru ingin hasil & rekap, bukan kerja manual.
3. **Mandiri** — sekolah bisa onboarding & jalan tanpa bantuan.

---

## 2. Persona & Job-to-be-done
| Persona | Tujuan inti |
|---|---|
| **Admin sekolah** | Siapkan ruang sekolah, kelola guru, pantau pelaksanaan, kelola paket. |
| **Guru** | Buat/kelola soal & ujian, pantau saat berlangsung, nilai, lihat & bagikan hasil. |
| **Siswa** | Masuk ujian dengan mudah, mengerjakan dengan nyaman & aman, yakin jawabannya tersimpan & terkumpul. |
| **Super admin (kami)** | Kelola seluruh sekolah, langganan, status. |

---

## 3. Kondisi Saat Ini (snapshot)
**Sudah ada & berfungsi:**
- Multi-tenant (isolasi data per sekolah via RLS) + onboarding mandiri + undangan guru + Google OAuth + verifikasi email.
- 6 jenis soal, rich text, gambar soal/opsi; **import Word/PDF/CSV** multi-jenis + ekstraksi gambar.
- Ujian internal & eksternal (embed Google Form), **Safe Exam Browser + anti-cheat + PIN pengawas**, ruang tunggu, timer sinkron server, autosave + deteksi offline.
- **Monitoring real-time**, scoring di server + koreksi manual essay, rekap nilai, **ekspor Excel/CSV**, analisis butir.
- Bank soal, ekstensi alat bantu, kelola kode SEB.
- Paket Gratis/Basic/Pro/Institusi + **penegakan kuota peserta**, founding gratis.
- Super Admin console, SEO/metadata + branding (logo, OG, favicon).

**Gap yang teridentifikasi (jadi bahan MVP):**
- ❌ **Tidak ada reset/lupa password** → guru/admin bisa terkunci permanen.
- ⚠️ **Email masih default Supabase** (belum produksi/terverifikasi) → verifikasi & undangan rawan masuk spam/gagal.
- ⚠️ **Identitas peserta = teks bebas** (nama + kelas + token) → rekap rawan typo/duplikat/impersonasi.
- ⚠️ **Hasil untuk siswa** terbatas (halaman selesai) → nilai belum bisa dirilis terkontrol.
- ❌ **Billing belum diimplementasi** (baru teks paket) → belum bisa monetisasi.
- ❌ **Belum ada notifikasi** (in-app/email) untuk pengingat & tindakan tertunda.
- ⚠️ **Dashboard** belum actionable (kurang ringkasan "yang perlu dikerjakan").

---

## 4. Tujuan & Metrik MVP
**Tujuan MVP:** Produk **cukup lengkap & tepercaya** bagi sekolah untuk menjalankan ujian nyata **end-to-end** secara mandiri, dengan identitas peserta rapi dan hasil yang berguna.

**Metrik sukses:**
| Metrik | Definisi | Target awal |
|---|---|---|
| Aktivasi | % sekolah daftar → menjalankan ≥1 ujian berisi peserta | ≥ 50% |
| Keandalan | % sesi peserta selesai tanpa error/submit gagal | ≥ 99% |
| Time-to-Value | Median waktu daftar → ujian pertama selesai | < 1 hari |
| Retensi | Sekolah menjalankan ujian pada ≥2 minggu berbeda | ≥ 40% |
| (Pasca-billing) Konversi | Trial/Gratis → berbayar | ≥ 5% |

---

## 5. Lingkup MVP — Epic P0 (wajib)

### E1 — Pemulihan akun & email tepercaya
**Masalah:** Tanpa reset password, satu guru lupa sandi = terkunci & harus minta admin/DB. Email default rawan tak sampai → verifikasi & undangan gagal.
**Cakupan:**
- Halaman **"Lupa password"** (kirim tautan reset via Supabase `resetPasswordForEmail`) + halaman **set password baru**.
- **Email produksi** (Resend) dengan domain terverifikasi (SPF/DKIM/DMARC) untuk: verifikasi, undangan guru, reset password.
- Template email berbrand (logo + ujiancbt.space).
**Kriteria terima:** Guru bisa reset sandi sendiri ≤ 2 menit; email verifikasi/undangan/reset tiba di inbox (bukan spam) pada Gmail/Outlook.
**Catatan:** Reset password bisa dibangun sekarang (Supabase). Deliverabilitas penuh menunggu akun Resend + DNS.

### E2 — Identitas peserta yang rapi (roster)
**Masalah:** Nama & kelas diketik bebas → "Andi"/"andi "/"Andi S" jadi 3 baris di rekap; siswa bisa salah/iseng masuk.
**Cakupan:**
- **Daftar siswa per kelas** (opsional per ujian): admin/guru impor roster (CSV/tempel) → nama & kelas terstandar.
- Mode ujian **"hanya dari roster"** (peserta pilih nama dari daftar kelas) **atau** "bebas" (seperti sekarang) — toggle per ujian.
- Cegah **double-login** nama yang sama pada satu ujian (lanjut sesi, bukan buat baru).
**Kriteria terima:** Rekap nilai bersih tanpa duplikat ejaan; bisa jalan tanpa roster (mode bebas tetap ada).

### E3 — Hasil & rapor yang berguna
**Masalah:** Guru butuh hasil cepat & bisa dibagikan; siswa ingin tahu nilainya.
**Cakupan:**
- **Rekap per ujian**: tabel nilai, rata-rata, distribusi, status (selesai/belum), peserta belum dinilai (essay).
- **Detail per siswa**: jawaban vs kunci, skor per soal, koreksi essay.
- **Rilis nilai ke siswa** (opsional, dikontrol guru): siswa lihat skor/keterangan setelah dirilis di halaman selesai.
- **Penanda remedial** (di bawah KKM) + ekspor (sudah ada Excel/CSV — pastikan lengkap per-kelas).
**Kriteria terima:** Guru bisa dari "ujian selesai" → "nilai siap & terekspor" tanpa hitung manual; siswa melihat hasil hanya setelah dirilis.

### E4 — Keandalan hari-H
**Masalah:** Koneksi siswa putus, perangkat mati, listrik padam — jawaban tak boleh hilang & sesi harus bisa lanjut.
**Cakupan:**
- **Resume sesi** mulus setelah reload/putus (jawaban tersimpan dimuat ulang) — perkuat & uji.
- **Autosave + indikator** (ada) + retry saat online kembali (ada) — verifikasi tuntas.
- **Ruang tunggu** untuk meratakan login serentak (ada) — uji beban mendekati kuota (mis. Pro 500).
- **Monitor live** pengawas: status, progres, pelanggaran (ada) — pastikan akurat & real-time.
- **Pesan jelas** saat error/offline/waktu habis (ada sebagian) — rapikan copy.
**Kriteria terima:** Simulasi 1 kelas (≥40) + cabut koneksi acak → 0 jawaban hilang, semua bisa lanjut & submit.

### E5 — Dashboard yang actionable
**Masalah:** Admin/guru harus klik ke mana-mana untuk tahu "apa yang harus dikerjakan".
**Cakupan:**
- **Dashboard guru**: ujian akan datang & yang sedang berlangsung (jumlah peserta live), **koreksi essay tertunda**, pintasan buat ujian/import.
- **Dashboard admin**: ringkasan sekolah (guru pending approval, ujian aktif, **kuota peserta terpakai vs batas**, total soal/ujian).
**Kriteria terima:** Tindakan utama (mulai pantau, koreksi, approve guru) tercapai dari dashboard dalam 1 klik.

---

## 6. Pasca-MVP Dekat (P1)
- **Monetisasi — Billing & langganan** (Midtrans/Xendit): checkout 1/3/6/12 bln, webhook → ubah status/paket institusi, riwayat tagihan. *(Dependensi: akun payment gateway.)*
- **Feature-gating di UI per paket** + prompt upgrade saat menyentuh batas (import, randomisasi, analisis, kuota).
- **Notifikasi** (in-app + email): pengingat ujian (H-1/H), "ada essay perlu dinilai", "guru bergabung", "kuota hampir penuh".
- **Bank soal++**: tag mapel/topik/tingkat, pencarian, reuse soal ke ujian, duplikat massal.
- **Onboarding & bantuan**: panduan "ujian pertama", data contoh, pusat bantuan/FAQ in-app, kontak WA.
- **Halaman legal**: Ketentuan Layanan & Kebijakan Privasi (wajib sebelum publik/berbayar & untuk OAuth consent).

---

## 7. Di Luar Lingkup (sekarang)
Proktor webcam/rekam layar, deteksi AI kecurangan, bank soal adaptif/IRT, integrasi LMS/Dapodik, aplikasi mobile native, multi-bahasa, marketplace soal antar-sekolah. Dipertimbangkan setelah MVP terbukti dipakai.

---

## 8. Dependensi & Risiko
| Item | Dampak | Mitigasi |
|---|---|---|
| Akun **Resend + DNS** | E1 (deliverabilitas), notifikasi email | Bangun reset password dulu (kode siap), aktifkan email saat akun siap |
| Akun **Midtrans/Xendit** | Monetisasi (P1) | Trial→Gratis tetap jalan tanpa billing; siapkan arsitektur webhook lebih dulu |
| **Skala concurrency** (Pro 500) | Keandalan E4 | Uji beban + ruang tunggu + autosave; pantau Supabase pooler |
| **Email spam/deliverability** | Onboarding macet | SPF/DKIM/DMARC + domain warming |

---

## 9. Urutan Eksekusi (saran)
1. **E1 reset password** (cepat, tanpa dependensi) → aktifkan email produksi saat Resend siap.
2. **E4 keandalan hari-H** (resume/monitor/uji beban) — paling menentukan kepercayaan sekolah.
3. **E2 roster** + **E3 hasil/rapor** (alur inti rapi & berguna).
4. **E5 dashboard** actionable.
5. **P1**: billing (saat akun siap) → feature-gating → notifikasi → bank soal++ → onboarding & legal.

> Setiap epic dipecah jadi task teknis terpisah saat eksekusi, dengan gerbang verifikasi (tsc/eslint/test) + uji manual sebelum rilis ke `main`.
