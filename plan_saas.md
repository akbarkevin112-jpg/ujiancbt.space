# Plan Transformasi SaaS — Portal Ujian CBT

> Dokumen ini adalah cetak biru (blueprint) untuk mengubah Portal Ujian CBT dari aplikasi **satu sekolah (single-tenant)** menjadi **platform SaaS multi-sekolah** yang menjual layanan ujian CBT (internal + eksternal) dengan posisi: **"Platform ujian CBT paling aman & terpercaya di Indonesia."**
>
> Dokumen `plan.md` (Non-SaaS) tetap berlaku sebagai fondasi produk. Dokumen ini membangun di atasnya. **Jangan eksekusi kode dulu** — ini tahap perencanaan & keputusan bisnis.

---

## 0. Ringkasan Eksekutif

| Aspek | Sekarang | Target SaaS |
|---|---|---|
| Tenant | 1 sekolah (SRMA 14) | Ribuan sekolah, terisolasi total |
| Pengguna | Admin/Guru per sekolah | + Super Admin platform, + alur daftar mandiri |
| Monetisasi | Tidak ada | Langganan 1/3/6/12 bulan + Freemium terbatas |
| Login | Email/password | + Google OAuth (admin/guru), siswa tetap token |
| Halaman depan | Tombol login saja | Landing page marketing penuh |
| Pembayaran | — | Payment gateway lokal (Midtrans/Xendit), server-side aman |
| Kepercayaan | Implisit | Eksplisit: isolasi data, audit, SLA, kepatuhan UU PDP |

**Urutan kerja besar:** Multi-tenancy (fondasi) → Billing & Paket → Landing & Onboarding → Super Admin → Trust/Compliance → Go-to-market.

---

## 1. Prinsip Desain SaaS

1. **Isolasi data mutlak.** Data sekolah A tidak boleh pernah terlihat oleh sekolah B — ditegakkan di level database (RLS), bukan hanya di aplikasi.
2. **Server adalah sumber kebenaran.** Status langganan, pembayaran, kuota, dan kunci jawaban tidak pernah dipercaya dari client.
3. **Aman saat gagal (fail-safe).** Jika webhook pembayaran hilang, ada job rekonsiliasi. Jika langganan habis, ada masa tenggang sebelum suspend.
4. **Privasi sejak desain (privacy by design).** Minimalkan PII, enkripsi data sensitif, sediakan ekspor & hapus data (UU PDP).
5. **Skalabel & hemat.** Mulai dari arsitektur shared-DB murah, naik kelas hanya saat metrik menuntut.
6. **Pengalaman onboarding nol-friksi.** Sekolah bisa daftar, coba gratis, dan jalan ujian pertama tanpa menunggu sales.

---

## 2. Arsitektur Multi-Tenant (FONDASI — wajib pertama)

### 2.1 Pilihan isolasi data

| Opsi | Cara | Pro | Kontra | Rekomendasi |
|---|---|---|---|---|
| **A. Shared DB + `tenant_id` + RLS** | Satu database, setiap tabel punya kolom `institution_id`, dipagari Row Level Security | Murah, mudah dikelola, cocok 1–5.000 sekolah, Supabase RLS native | "Noisy neighbor" jika ada query berat | ✅ **DIPILIH** |
| B. Schema-per-tenant | 1 schema PostgreSQL per sekolah | Isolasi lebih kuat | Migrasi & maintenance ribet di skala besar | Tidak untuk sekarang |
| C. DB-per-tenant | 1 database per sekolah | Isolasi maksimal | Mahal & operasional berat | Hanya untuk Enterprise khusus |

**Keputusan: Opsi A (Shared DB + RLS).** Ini standar industri SaaS B2B tahap awal (dipakai banyak SaaS besar) dan paling pas dengan Supabase.

### 2.2 Perubahan skema (high-level)

- Tabel baru `institutions` (sekolah): `id`, `nama`, `slug`, `logo_url`, `status` (`trial|active|past_due|suspended|canceled`), `created_at`.
- Tabel baru `subscriptions`: `id`, `institution_id`, `plan_id`, `status`, `period_start`, `period_end`, `billing_cycle` (`1m|3m|6m|12m`), `auto_renew`, dst.
- Tabel baru `plans`: definisi paket + kuota (lihat §3).
- Tabel baru `invoices` / `payments`: riwayat tagihan & transaksi gateway.
- Tabel baru `usage_counters`: metering pemakaian (jumlah ujian bulan ini, peserta puncak, dst).
- **Tambah `institution_id`** ke semua tabel inti yang sudah ada: `profiles`, `exams`, `questions`, `options`, `student_sessions`, `student_answers`, `seb_quit_codes`, bank soal, dll.
- Profil `role` diperluas: `super_admin` (pemilik platform), `admin` (admin sekolah), `teacher`.

### 2.3 RLS multi-tenant

- Fungsi helper `current_institution_id()` (ambil dari JWT claim / tabel profiles).
- Setiap policy difilter `institution_id = current_institution_id()`.
- `super_admin` bypass (god mode) lewat fungsi `is_super_admin()`.
- Akses siswa tetap **server-side via Service Role**; payload siswa difilter per-`institution_id` + per-`session`.

### 2.4 Migrasi data SRMA 14 (existing)

1. Buat 1 baris `institutions` untuk SRMA 14.
2. Backfill `institution_id` ke semua baris lama dengan ID sekolah tersebut.
3. Jadikan akun admin sekarang sebagai admin sekolah itu.
4. Uji isolasi: buat sekolah dummy ke-2, pastikan datanya tidak saling bocor.

> ⚠️ Ini perubahan paling berisiko & paling fondasional. Harus ada migration SQL terpisah, backup penuh, dan diuji di staging dulu.

### 2.5 Founding Institution — SRMA 14 Bandung Barat (TIDAK perlu bayar)

**Keputusan policy: SRMA 14 mendapat status `founding_free` — akses penuh Pro/Institusi selamanya, tanpa biaya, tanpa masa habis.**

**Alasan:**
- SRMA 14 adalah sekolah yang **melahirkan** platform ini — guinea pig, testing ground, dan inspirasi asal.
- Secara moral dan bisnis tidak masuk akal menagih sekolah yang menjadi alasan platform ini ada.
- Sebagai **social proof**: *"Digunakan oleh Sekolah Rakyat SRMA 14 Bandung Barat sebagai pengguna pertama"* — testimonial & studi kasus gratis di landing page.
- Tetap aktif memberi feedback jujur karena tidak ada tekanan billing.

**Implementasi teknis (catat, jangan eksekusi dulu):**
- Tabel `institutions`: tambah kolom `founding BOOLEAN DEFAULT false` atau gunakan nilai enum `status = 'founding_free'`.
- Server-side: jika `institution.founding = true` **atau** `institution.status = 'founding_free'` → skip semua pengecekan kuota, skip paywall, skip billing, akses fitur Pro/Institusi penuh.
- Tidak masuk dalam pipeline subscription/invoice sama sekali.
- Super Admin tidak bisa secara tidak sengaja men-suspend atau men-downgrade akun ini (tambah guard).
- Kolom `founding` bisa dipakai untuk memberi beberapa sekolah pilot status serupa di masa depan (beta tester, mitra dinas, dsb).

**Apa yang SRMA 14 dapatkan:**
- Semua fitur Pro/Institusi: peserta tak terbatas, ujian tak terbatas, bank soal tak terbatas, akun guru tak terbatas, SEB penuh, randomisasi, analisis butir soal, ekspor, ekstensi, monitoring real-time.
- Tidak pernah ter-suspend karena billing.
- Bisa jadi referensi & showcase resmi platform.

> Catatan: Jika di masa depan ada lebih dari 1 sekolah founding/pilot, cukup set `founding = true` di baris `institutions`-nya — tidak perlu logika tambahan.

---

## 3. Model Bisnis & Paket Langganan

### 3.1 Sumbu nilai (apa yang membedakan paket)

Penggerak biaya utama = **beban server saat ujian serentak** + fitur premium. Maka paket dibedakan oleh:

- Kapasitas **peserta bersamaan (concurrent)** saat ujian.
- Jumlah **ujian aktif** & ukuran **bank soal**.
- Jumlah **akun guru**.
- Fitur lanjutan: SEB lockdown, anti-cheat penuh, randomisasi, **analisis butir soal**, ekspor (Excel/PDF), ekstensi alat bantu, white-label (logo & subdomain), prioritas dukungan, SSO.

### 3.2 Paket (rekomendasi — angka IDR masih draft, validasi ke pasar)

| Fitur / Paket | 🆓 **Gratis** (Freemium) | 🟦 **Basic** | 🟪 **Pro** (Rekomendasi) | 🟨 **Institusi** (Enterprise) |
|---|---|---|---|---|
| Harga dasar / bulan* | Rp 0 | ± Rp 149.000 | ± Rp 399.000 | Custom (mulai ± Rp 1.5jt) |
| Peserta bersamaan | 20 | 100 | 300 | 1.000+ |
| Ujian aktif | 1 | Tak terbatas | Tak terbatas | Tak terbatas |
| Bank soal (total) | 50 soal | 1.000 | Tak terbatas | Tak terbatas |
| Akun guru | 1 | 5 | Tak terbatas | Tak terbatas |
| Ujian Internal (CBT) | ✅ | ✅ | ✅ | ✅ |
| Ujian Eksternal (GForm dll, embed) | ✅ | ✅ | ✅ | ✅ |
| 6 jenis soal + gambar | ✅ Terbatas (PG saja) | ✅ | ✅ | ✅ |
| Import Word/PDF/CSV | ❌ | ✅ | ✅ | ✅ |
| Anti-cheat & SEB lockdown | Dasar | ✅ | ✅ Penuh | ✅ Penuh |
| Randomisasi soal & opsi | ❌ | ✅ | ✅ | ✅ |
| Live monitoring real-time | ✅ (≤20) | ✅ | ✅ | ✅ |
| Analisis butir soal | ❌ | ❌ | ✅ | ✅ |
| Ekspor Excel/CSV | ❌ | ✅ | ✅ | ✅ |
| Ekstensi alat bantu (27) | ❌ | Sebagian | ✅ | ✅ |
| White-label (logo + subdomain) | ❌ (watermark "Powered by") | ❌ | Logo | Penuh + subdomain |
| Dukungan | Komunitas | Email | Prioritas (WA) | Dedicated + SLA |
| Retensi data hasil | 30 hari | 1 tahun | 3 tahun | Custom |

*Harga dasar = harga bulanan paket 1 bulan. Diskon untuk durasi lebih panjang, lihat §3.3.

### 3.3 Durasi & diskon (1 / 3 / 6 / 12 bulan)

Strategi: **semakin panjang, semakin murah per bulan** (menaikkan arus kas di muka & menurunkan churn).

| Durasi | Diskon vs bulanan | Contoh harga Pro (dasar Rp 399rb/bln) | Total dibayar di muka |
|---|---|---|---|
| 1 bulan | 0% | Rp 399.000/bln | Rp 399.000 |
| 3 bulan | 5% | ± Rp 379.000/bln | ± Rp 1.137.000 |
| 6 bulan | 12% | ± Rp 351.000/bln | ± Rp 2.106.000 |
| 12 bulan | 20% | ± Rp 319.000/bln | ± Rp 3.831.000 (paling hemat) |

- Tandai **12 bulan = "Paling Hemat"** dan **Pro = "Paling Populer"** (psikologi pricing).
- Model **prabayar (prepaid term)**, bukan auto-charge kartu — paling aman & cocok kultur sekolah Indonesia (bayar di muka, masa aktif jelas). Auto-renew opsional via reminder, bukan auto-debit.
- Pertimbangkan harga **musiman**: lonjakan saat SAS/STS. Bisa tawarkan "paket per gelombang ujian" sebagai add-on.

### 3.4 Freemium / Trial (gratis tapi sangat terbatas)

Tujuan: biarkan sekolah membuktikan nilai sebelum bayar, tanpa membebani server.

- **Mode A — Freemium permanen:** Paket Gratis di atas (1 ujian, 20 peserta, 50 soal, watermark). Selalu bisa dipakai.
- **Mode B — Trial Pro 14 hari:** Saat daftar, sekolah otomatis dapat akses penuh fitur Pro selama 14 hari (atau "1 gelombang ujian"). Setelah habis → turun ke Gratis kecuali berlangganan.
- **Rekomendasi: gabungkan keduanya** — daftar → Trial Pro 14 hari → lanjut bayar atau jatuh ke Gratis.
- Batasi penyalahgunaan: 1 trial per institusi (deteksi via domain email/identitas), kuota keras ditegakkan server-side.

---

## 4. Sistem Pembayaran (skema PALING AMAN — best practice)

### 4.1 Prinsip wajib

1. **Jangan pernah menyentuh data kartu.** Gunakan halaman pembayaran milik gateway (Midtrans **Snap** / Xendit **Invoice**). Bebas beban PCI-DSS.
2. **Server adalah sumber kebenaran status bayar** — JANGAN aktifkan langganan hanya karena client ter-redirect ke "halaman sukses".
3. **Verifikasi webhook dengan tanda tangan.** Midtrans: cek `signature_key` (SHA512 dari `order_id+status_code+gross_amount+server_key`). Xendit: cek header `x-callback-token`.
4. **Idempoten.** Webhook bisa terkirim berkali-kali — proses sekali saja (dedupe via `order_id` + status, simpan event mentah).
5. **Job rekonsiliasi harian.** Poll status transaksi ke gateway untuk menangkap webhook yang hilang.
6. **Audit semua peristiwa billing** (siapa, kapan, jumlah, status, IP).

### 4.2 Pilihan gateway (Indonesia)

| Gateway | Kelebihan | Catatan |
|---|---|---|
| **Midtrans** (rekomendasi utama) | Snap popup mudah, dukungan VA semua bank, e-wallet (GoPay/QRIS), dokumentasi matang | Bagian dari GoTo |
| **Xendit** | Invoice link rapi, VA, QRIS, retail (Alfamart/Indomaret), e-wallet | Sangat cocok B2B |
| Manual transfer + konfirmasi | Tanpa biaya gateway | Rawan human-error, tidak skalabel — hanya cadangan |

> Rekomendasi: **Midtrans Snap** atau **Xendit Invoice** sebagai metode utama, dengan **VA + QRIS + e-wallet** (cara bayar paling lazim di Indonesia). QRIS penting karena instan & murah.

### 4.3 Alur pembayaran (server-side)

```
Sekolah pilih paket+durasi
   → Server buat `order` (amount dihitung di server, BUKAN dari client)
   → Server minta token Snap / buat Invoice ke gateway
   → Client buka halaman bayar gateway
   → Sekolah bayar (VA/QRIS/e-wallet)
   → Gateway kirim WEBHOOK ke server (terverifikasi signature)
   → Server set subscription = active, period_end = now + durasi
   → Kirim invoice/email + buka kuota
(paralel) Job rekonsiliasi harian menyamakan status yang webhook-nya hilang
```

### 4.4 State machine langganan

`trialing → active → (mendekati habis: reminder H-7/H-3/H-1) → past_due → grace_period (3–7 hari) → suspended → (bayar lagi) active | canceled`

- **Saat suspended:** ujian yang sedang berjalan tidak diputus (jangan korbankan siswa), tapi tidak bisa buat ujian/akses fitur baru.
- **Grace period:** beri waktu agar tidak langsung mati saat telat bayar.

### 4.5 Faktur & pajak

- Generate **invoice PDF** otomatis (nomor urut, NPWP sekolah opsional, rincian paket).
- Pertimbangkan **PPN** bila usaha sudah PKP — konsultasikan ke akuntan; siapkan kolom pajak sejak awal di skema `invoices`.
- Kebijakan **refund** yang jelas (mis. pro-rata 7 hari pertama untuk paket panjang) → tulis di ToS.

---

## 5. Autentikasi & Login Google — **BISA, dan direkomendasikan**

### 5.1 Jawaban singkat: **Ya, sangat mungkin dan disarankan.**

Supabase Auth mendukung **Google OAuth** secara native (tinggal aktifkan provider + set OAuth client di Google Cloud Console). Tidak perlu bangun dari nol.

### 5.2 Untuk siapa?

| Peran | Metode login | Alasan |
|---|---|---|
| **Admin & Guru** | **Google OAuth + Email/Password** (dua-duanya) | Onboarding cepat, tanpa kelola password, dipercaya. Tetap sediakan email/password untuk sekolah tanpa akun Google. |
| **Super Admin** | Email/password + 2FA | Akun paling sensitif — wajib 2FA. |
| **Siswa** | **Tetap Nama + Kelas + Token** (TIDAK pakai Google) | Siswa anonim per-sesi, tidak perlu akun. Ini sengaja & aman untuk konteks ujian + SEB. |

### 5.3 Pertimbangan & rekomendasi

- **Pro:** kurangi friksi daftar, tak ada reset password, email terverifikasi otomatis, kesan profesional.
- **Kontra:** sebagian sekolah pakai email non-Google (Yahoo/email dinas) → makanya **wajib sediakan fallback email/password**.
- **Rekomendasi:** Tahap awal aktifkan **Google OAuth + Email/Password**. Tambahkan **"Login with Microsoft"** nanti jika banyak sekolah pakai Office 365. Untuk Enterprise, sediakan **SSO/SAML** (paket Institusi).
- **Penting:** saat seseorang daftar via Google, mereka harus tetap melalui langkah **"buat / gabung institusi"** agar `institution_id`-nya jelas (jangan biarkan akun yatim tanpa tenant).

---

## 6. Landing Page (halaman paling awal, sebelum login)

Halaman publik marketing di route `/` (yang sekarang halaman dashboard digeser ke `/app` atau setelah login). Bahasa Indonesia, ringan, mobile-friendly, SEO-ready.

### 6.1 Struktur section

1. **Hero** — headline kuat ("Ujian CBT paling aman & terpercaya untuk sekolah Anda"), subjudul, 2 CTA: **"Coba Gratis"** & **"Lihat Paket"**. Visual: mockup dashboard/ujian.
2. **Logo bar / social proof** — logo sekolah pengguna / jumlah ujian terlaksana / testimoni singkat (isi belakangan saat ada data).
3. **Fitur unggulan** — kartu ikon: Anti-cheat & SEB, Real-time monitoring, 6 jenis soal + import, Randomisasi, Ujian internal & eksternal, Ekspor nilai, 27 alat bantu. Tekankan **keamanan**.
4. **Kenapa kami (keunggulan)** — pembeda vs Google Form / Quizizz: lockdown SEB, isolasi data, pantauan pelanggaran real-time, skor otomatis, dukungan lokal.
5. **Cara kerja / flow penggunaan** — langkah bernomor: (1) Daftar & buat sekolah → (2) Buat ujian / import soal → (3) Bagikan token + kode SEB → (4) Siswa ujian terkunci → (5) Pantau real-time → (6) Lihat & ekspor hasil. Sertakan diagram/animasi ringan.
6. **Paket & harga (pricing)** — tabel 4 paket (§3) + **toggle durasi 1/3/6/12 bulan** yang memperlihatkan harga & diskon berubah. Tandai "Paling Populer" (Pro) & "Paling Hemat" (12 bulan). Tombol per paket.
7. **Perbandingan fitur lengkap** — tabel matriks fitur antar paket (collapsible).
8. **Rekomendasi paket** — kuis singkat / panduan: "Sekolah < 100 siswa? → Basic. Sering ujian serentak besar? → Pro." Bantu user memilih.
9. **Panduan & dokumentasi** — link ke pusat bantuan, panduan format soal, panduan setup SEB, video tutorial.
10. **Tentang kami** — cerita & misi (lahir dari kebutuhan Sekolah Rakyat SRMA 14), kredibilitas, komitmen keamanan data.
11. **FAQ** — keamanan data, apakah butuh SEB, bisa ujian eksternal?, cara bayar, refund, kapasitas.
12. **Kontak** — form kontak + WhatsApp + email + (opsional) alamat. CTA demo.
13. **Footer** — link legal (Syarat & Ketentuan, Kebijakan Privasi), sitemap, sosial media, status page.

### 6.2 Catatan teknis

- Halaman publik = Server Components, statis/ISR untuk SEO & cepat.
- Pisahkan layout marketing (`(marketing)`) dari layout app (dashboard).
- Tambah metadata/OpenGraph, sitemap.xml, robots.txt, favicon — sudah sebagian ada.

---

## 7. Onboarding Mandiri (Self-Serve)

Alur agar sekolah bisa jalan tanpa sales:

```
Klik "Coba Gratis" → Daftar (Google / email)
  → Buat Institusi (nama sekolah, logo, slug)  → otomatis jadi Admin
  → Mulai Trial Pro 14 hari
  → Wizard "3 langkah pertama": buat ujian contoh / import soal / undang guru
  → Jalankan ujian pertama
  → Saat trial mau habis: prompt pilih paket + bayar
```

- **Undang guru**: admin kirim undangan (email/link) → guru gabung ke `institution_id` yang sama.
- **Checklist onboarding** di dashboard (progress bar) untuk menaikkan aktivasi.

---

## 8. Super Admin / Konsol Platform (untuk Anda sebagai pemilik)

Dashboard terpisah (`/super-admin`) — hanya `super_admin`:

- Daftar semua sekolah + status langganan + pemakaian.
- Lihat/aktifkan/suspend/perpanjang langganan manual (untuk pembayaran manual / kasus khusus).
- Lihat metrik bisnis: MRR, jumlah trial, konversi, churn, sekolah aktif.
- Kelola paket & harga (tanpa deploy ulang bila disimpan di DB).
- Lihat audit log lintas-tenant, tangani laporan/abuse.
- **Impersonate** (login-as) sekolah untuk dukungan — dengan audit ketat.
- Kelola kupon/diskon & referral.

---

## 9. Keamanan & Kepercayaan (pembeda utama "paling terpercaya")

1. **Isolasi data** via RLS (sudah §2) — uji penetrasi antar-tenant.
2. **Audit log** menyeluruh (login, ubah ujian, akses hasil, billing, impersonate).
3. **Enkripsi**: TLS in-transit (default Vercel/Supabase) + kolom sensitif at-rest bila perlu.
4. **Rate limiting & proteksi lonjakan** — sudah ada sebagian (verify-quit). Perkuat untuk login & start-ujian massal (Waiting Room sudah membantu).
5. **Backup & disaster recovery** — Supabase PITR (Point-in-Time Recovery), uji restore berkala.
6. **Pemisahan rahasia** — kunci jawaban, exit_code, token tidak pernah ke client (sudah jadi prinsip). Pertahankan di multi-tenant.
7. **Anti-cheat & SEB** sebagai nilai jual utama — sudah kuat, jadikan headline marketing.
8. **Halaman Status & SLA** (uptime) untuk paket berbayar — bangun kepercayaan.
9. **2FA** untuk super_admin & opsional admin sekolah.
10. **Kebijakan retensi & penghapusan data** per paket.

---

## 10. Kepatuhan Hukum (Indonesia)

- **UU PDP (UU No. 27/2022)** — Pelindungan Data Pribadi: sediakan dasar pemrosesan, hak akses/koreksi/hapus data, dan pemberitahuan kebocoran.
- **Syarat & Ketentuan (ToS)** + **Kebijakan Privasi** + **Kebijakan Refund** — wajib sebelum jualan.
- **Perjanjian Pengolahan Data (DPA)** untuk sekolah/dinas yang menuntut.
- **Lokasi data**: pertimbangkan region Supabase (Singapura terdekat). Untuk instansi pemerintah, mungkin minta data di Indonesia — catat sebagai kebutuhan Enterprise.
- Persetujuan orang tua/sekolah untuk data siswa (minor) — minimalkan PII siswa (cukup nama + kelas).

---

## 11. Observability, Email & Operasional

- **Error tracking**: Sentry (frontend + server actions).
- **Analytics produk**: sudah ada Vercel Analytics; tambah event funnel (daftar→trial→bayar).
- **Email transaksional**: Resend / Postmark / Supabase SMTP — untuk verifikasi, undangan guru, invoice, reminder perpanjangan, notifikasi pelanggaran (opsional).
- **Notifikasi in-app** & WhatsApp (opsional, via penyedia WA Business API) untuk pengingat pembayaran.
- **Cron jobs** (Vercel Cron / Supabase scheduled): rekonsiliasi pembayaran, kirim reminder H-7/3/1, hitung ulang `usage_counters`, downgrade trial yang habis.

### 11.1 Email Bisnis & Domain Setup

Aset: domain `ujiancbt.space` + email bisnis `halo@ujiancbt.space`.

**Pemetaan penggunaan email:**

| Alamat | Status | Fungsi |
|---|---|---|
| `halo@ujiancbt.space` | ✅ sudah ada | Kontak publik (landing, footer, FAQ), balasan dukungan, kontak legal untuk permintaan data UU PDP, registrasi layanan pihak ketiga |
| `noreply@ujiancbt.space` | 🔲 bikin alias | Pengirim email otomatis sistem (verifikasi, undangan guru, reset password, notifikasi) — TIDAK untuk dibalas |
| `billing@ujiancbt.space` | 🔲 bikin alias | Invoice & komunikasi pembayaran |

> Prinsip: **jangan pakai `halo@` sebagai pengirim email otomatis.** Pisahkan email manusia (`halo@`, bisa dibalas) dari email mesin (`noreply@`). Mayoritas penyedia email domain (Google Workspace/Zoho/hosting) bisa bikin alias atau catch-all gratis.

**Titik pakai `halo@` di produk & operasional:**
- Landing page: section Kontak, Footer, Tentang Kami, FAQ.
- **ToS & Kebijakan Privasi**: titik kontak permintaan subjek data (wajib UU PDP).
- Registrasi: Payment gateway (Midtrans/Xendit) email merchant, **Google Cloud OAuth consent screen** (support email yang tampil ke user saat login Google), Supabase, Vercel, registrar domain, penyedia email transaksional.
- Google Business Profile & akun sosial media.

**⚠️ Deliverability — WAJIB sebelum kirim email apa pun dari domain:**
Jika kirim email lewat Resend/Postmark/Supabase SMTP, set 3 DNS record di `ujiancbt.space`, kalau tidak email masuk **spam** (invoice & verifikasi sekolah tidak sampai):
- **SPF** — otorisasi server pengirim.
- **DKIM** — tanda tangan kriptografis email.
- **DMARC** — kebijakan anti-spoofing + laporan.

Verifikasi domain pengirim di penyedia email transaksional (Resend/Postmark) sebelum produksi. Uji kirim ke Gmail/Outlook/Yahoo dan cek tidak masuk spam.

**Branding domain:** `ujiancbt.space` jalan untuk sekarang. Untuk kepercayaan instansi pendidikan, pertimbangkan domain `.id` / `.co.id` di masa depan (lihat §16 keputusan nama & domain).

---

## 12. Hal Lain yang Direkomendasikan Claude (jawaban "apa lagi yang perlu ada")

Yang **sering terlupa** tapi penting untuk SaaS ujian:

1. **Penegakan kuota (quota enforcement)** real-time — cegah sekolah Gratis menjalankan 500 siswa. Cek kuota di server sebelum start-ujian.
2. **Mode "gelombang ujian" / load planning** — fitur jadwal + estimasi beban; dorong Waiting Room saat peserta banyak (sudah ada — jadikan andalan kapasitas).
3. **White-label bertingkat** — logo sekolah (Pro), subdomain `sekolahmu.namaapp.id` (Enterprise). Butuh routing per-tenant by subdomain/slug.
4. **Migrasi & impor data sekolah** — impor daftar siswa/kelas (CSV) agar guru tak input manual; bank soal portabel antar ujian (sudah ada Bank Soal — perluas).
5. **Pusat Bantuan / Knowledge Base** + video — kurangi beban support; jadi konten SEO.
6. **Program referral/affiliate** — sekolah ajak sekolah dapat diskon. Pertumbuhan organik murah.
7. **Kupon & promo** — kode diskon untuk early adopter / event.
8. **Halaman status & changelog publik** — transparansi = kepercayaan.
9. **Backup ekspor mandiri** — sekolah bisa unduh semua data mereka (portabilitas, syarat UU PDP).
10. **Aksesibilitas (a11y)** — kontras, keyboard nav, agar layak dipakai instansi pemerintah.
11. **Uji beban (load test) sebelum jualan** — buktikan klaim "aman untuk N peserta serentak" (K6/Artillery). Klaim kapasitas harus jujur & teruji.
12. **Soft-launch / program beta** — rekrut 5–10 sekolah pilot, kumpulkan testimoni & studi kasus untuk landing page.
13. **Analisis kompetitor** — bandingkan dengan Google Form, Quizizz, Wordwall, dan platform CBT lokal; pertegas pembeda (lockdown SEB + isolasi data + dukungan lokal).
14. **Branding & domain** — nama produk, logo, domain `.id`, email bisnis. (Saat ini domain repo `ujiancbt.space` — pertimbangkan `.id`/`.sch.id`-friendly.)
15. **Onboarding "done-for-you"** opsional berbayar — bantu setup untuk sekolah gaptek (sumber revenue tambahan).
16. **Multi-bahasa** (nanti) — ID dulu, EN belakangan jika ekspansi.

---

## 13. Roadmap Bertahap (urutan eksekusi yang disarankan)

> Tiap fase: rancang → migration SQL terpisah → uji staging → verifikasi (tsc/lint/test/QA) → rilis.

| Fase | Fokus | Hasil |
|---|---|---|
| **F1. Multi-tenancy** | `institutions` (+ kolom `founding`), `institution_id` di semua tabel, RLS, migrasi SRMA 14 dengan set `founding = true` | Data terisolasi; SRMA 14 otomatis founding-free |
| **F2. Auth & Onboarding** | Google OAuth + fallback, alur buat/gabung institusi, undang guru | Sekolah bisa daftar mandiri |
| **F3. Paket & Kuota** | tabel `plans`, `subscriptions`, `usage_counters`, penegakan kuota server-side, gating fitur | Batas paket berfungsi |
| **F4. Billing** | Integrasi Midtrans/Xendit, webhook aman + idempoten, invoice, state machine, cron reminder & rekonsiliasi | Bisa terima uang dengan aman |
| **F5. Landing & Marketing** | Halaman publik penuh (§6), SEO, legal (ToS/Privacy) | Siap dipromosikan |
| **F6. Super Admin Console** | Kelola tenant, billing manual, metrik bisnis, impersonate | Operasional terkendali |
| **F7. Trust & Compliance** | Audit log lengkap, 2FA, backup/restore drill, status page, ekspor/hapus data | Layak "paling terpercaya" |
| **F8. Growth** | Referral, kupon, white-label, knowledge base, beta program, load test publik | Skala & akuisisi |

**MVP komersial minimum = F1–F5** (bisa jual & terima bayar). F6–F8 menyusul.

---

## 14. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kebocoran data antar-tenant | Fatal (kepercayaan hancur) | RLS ketat + uji penetrasi + audit |
| Webhook bayar hilang → langganan tak aktif | Komplain & refund | Job rekonsiliasi harian + status reconcile |
| Lonjakan login serentak | Server down saat ujian | Waiting Room + rate limit + uji beban |
| Migrasi multi-tenant merusak data lama | Kehilangan data SRMA 14 | Backup penuh + staging + rollback plan |
| Penyalahgunaan trial | Beban server gratis | 1 trial/institusi + kuota keras server-side |
| Klaim kapasitas tak terbukti | Reputasi | Load test sebelum klaim di marketing |

---

## 15. Metrik Sukses (KPI SaaS)

- **Aktivasi**: % sekolah daftar yang menjalankan ujian pertama.
- **Konversi trial → bayar**.
- **MRR / ARR** (Monthly/Annual Recurring Revenue).
- **Churn** (sekolah berhenti perpanjang) & **retensi**.
- **Kapasitas teruji** (peserta serentak tanpa error).
- **Uptime** (target mis. 99.9% saat jam ujian).
- **NPS / kepuasan** sekolah.

---

## 16. Keputusan yang Perlu Anda Ambil (Open Questions)

1. **Harga final** tiap paket (angka di §3 masih draft — validasi ke 3–5 sekolah nyata).
2. **Gateway**: Midtrans atau Xendit? (atau dua-duanya). Metode bayar prioritas (QRIS/VA/e-wallet)?
3. **Model trial**: Freemium permanen, Trial 14 hari, atau gabungan?
4. **Nama & domain produk** final (`ujiancbt.space` lanjut atau ganti `.id`?).
5. **Target pasar awal**: jaringan Sekolah Rakyat dulu, atau umum SMA/SMK/MA se-Indonesia?
6. **Per-institusi flat** (rekomendasi) atau per-siswa?
7. **Kapan mulai**: kerjakan F1 (multi-tenant) sekarang, atau pilot manual dulu dengan beberapa sekolah pakai akun terpisah?
8. **Founding schools lain**: selain SRMA 14, adakah sekolah pilot/mitra lain yang layak mendapat status `founding = true`? (mis. sekolah dalam jaringan Sekolah Rakyat, mitra awal yang bantu testing). ✅ **SRMA 14 sudah diputuskan: founding-free selamanya.**

---

> **Catatan:** Belum ada baris kode yang diubah oleh dokumen ini. Setelah Anda memilih arah pada §16, kita bisa mulai dari **Fase 1 (Multi-tenancy)** dengan migration SQL terpisah dan pengujian isolasi data yang ketat.
