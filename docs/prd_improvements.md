# PRD — Peningkatan Platform Ujian CBT (UI, Fitur Dasar, Paket & Kupon)

- **Status:** Draft v1 untuk ditinjau
- **Tanggal:** 2026-06-05
- **Penulis:** Tim Ujian CBT (disusun bersama Claude)
- **Konteks produk:** SaaS CBT multi-tenant untuk sekolah Indonesia (founding: SRMA 14 Bandung Barat). Stack Next.js 16 + Supabase. Sudah ada: peran super_admin/admin/teacher/student, paket (gratis/basic/pro/institusi), trial, isolasi tenant (RLS + guard terpusat), dashboard super admin, ekspor (Excel/PDF/Word), akses rekap & akses edit, SEB, minigame opsional.

---

## 1. Ringkasan & Tujuan

Platform sudah matang secara fungsional. Fase ini fokus pada **kualitas pengalaman** dan **kesiapan monetisasi**: tampilan yang konsisten & enak dipakai, umpan-balik loading di semua proses, sistem paket yang benar-benar ditegakkan, landing page yang menjual, dan sistem kupon untuk promosi/onboarding.

**Tujuan utama:**

1. **Konsistensi & kenyamanan UI** di seluruh panel admin/guru/super-admin.
2. **Tidak ada "dead click"** — setiap proses async punya indikator loading (kecuali antarmuka mengerjakan siswa, yang harus tetap bersih/fokus).
3. **Sistem paket yang ditegakkan** (bukan sekadar tampil) + landing page yang selaras dengan entitlement.
4. **Sistem kupon** untuk diskon/perpanjangan/aktivasi paket.
5. **Menutup celah fitur dasar** (Pengaturan/Profil, notifikasi, dll.).

**Non-tujuan (di luar fase ini):** ujian adaptif, proktoring AI, mobile app native, integrasi LMS eksternal.

---

## 2. Kondisi Saat Ini (grounding)

| Area | Status sekarang | Celah |
|---|---|---|
| Design tokens | CSS variables (`--color-*`, radius, shadow) sudah ada | Masih ada warna/utility hardcoded sebagian; dark-mode belum diaudit menyeluruh |
| Komponen UI | Button, Input/Select, Modal, Table, Card, Badge, Toast, Dropdown, EmptyState ada | Belum ada Skeleton baku, Tabs, Tooltip, Pagination konsisten |
| Loading | Sebagian: `Button loading`, `useTransition`, indikator ekspor & autosave | Banyak navigasi data-heavy & aksi tanpa skeleton/spinner |
| Layout/IA | DashboardLayout + sidebar + ExamNav (breadcrumb kontekstual) | Sidebar belum collapsible/mobile-drawer rapi; page header belum seragam |
| Paket | `lib/plan.ts` (`PLAN_LIMITS`, `getEffectivePlan`), trial on-the-fly | Limit **belum ditegakkan** (maxConcurrent, import, bank soal, jumlah guru hanya ditampilkan) |
| Landing/pricing | `app/page.tsx`, `components/marketing/PricingSection.tsx`, `lib/marketing.ts` | Paket di landing belum dijamin 1:1 dengan `PLAN_LIMITS`; CTA/flow upgrade belum tuntas |
| Kupon | **Belum ada** | Perlu dibangun dari nol |
| Pengaturan/Profil | **Belum ada halaman** | Guru/admin tak bisa ubah biodata/password/identitas sekolah |

---

## 3. Sasaran & Metrik Sukses

- **UI konsistensi:** 0 warna hex hardcoded di komponen halaman (semua via token); audit kontras WCAG AA lulus.
- **Loading:** 100% aksi async (di luar UI siswa) menampilkan indikator dalam < 100 ms; 0 navigasi data-heavy tanpa skeleton.
- **Paket:** 100% limit kunci ditegakkan server-side; upaya melampaui kuota ditolak dengan pesan jelas.
- **Kupon:** kupon valid mengurangi/aktivasi paket; invalid/expired/kuota habis ditolak; tercatat di audit.
- **Onboarding/konversi:** waktu dari daftar → ujian pertama dibuat turun (ukur via event).

---

## 4. Persona

- **Super Admin** (pemilik platform): kelola sekolah, paket, kupon, kesehatan sistem.
- **Admin Sekolah:** kelola guru, roster, ujian, langganan sekolahnya.
- **Guru:** buat & kelola ujian/soal, rekap, ekspor.
- **Siswa:** mengerjakan ujian (UI harus tetap fokus & ringan — **dikecualikan** dari penambahan loading yang mengganggu).
- **Calon pembeli (landing):** mengevaluasi paket & mendaftar trial.

---

## 5. Persyaratan per Workstream

### WS1 — Design System & Tampilan Dasar
**Tujuan:** konsistensi visual & komponen yang dapat dipakai ulang.
**Requirements:**
- Audit & konsolidasi token (warna, spacing, radius, shadow, tipografi); hilangkan nilai hardcoded.
- Lengkapi komponen baku: **Skeleton**, **Tabs**, **Tooltip**, **Pagination**, **Stat/KPI**, **EmptyState**, **ErrorState** (seragamkan yang ada).
- Audit **dark mode** (kontras, ikon native seperti date input).
- Empty/error/loading state konsisten di semua tabel & list.
- Micro-interaction: focus-ring, hover, transition halus & seragam.
**Acceptance:**
- Storybook-lite/halaman "Komponen" internal (opsional) atau checklist audit lulus.
- Semua halaman utama lulus audit kontras AA & responsif (320px–1440px).

### WS2 — Tata Letak & Navigasi (User-Friendly)
**Tujuan:** menemukan fitur cepat, navigasi konsisten.
**Requirements:**
- **PageHeader** seragam (eyebrow + judul + deskripsi + aksi) di semua halaman.
- **Sidebar** collapsible (desktop) + drawer (mobile); state aktif jelas.
- **Breadcrumb** di semua sub-halaman (perluas pola `ExamNav`).
- Dashboard: susun ulang prioritas (KPI → perlu perhatian → aksi cepat → daftar).
- (Opsional) **Command palette / pencarian global** (Ctrl+K) untuk ujian/siswa.
**Acceptance:** fitur utama ≤ 2 klik; breadcrumb & page header konsisten; sidebar nyaman di mobile.

### WS3 — Loading States Global (KECUALI antarmuka mengerjakan siswa)
**Tujuan:** umpan-balik untuk setiap proses; tidak ada kebingungan "kepencet apa belum".
**Requirements:**
- **Route-level `loading.tsx`** (skeleton) untuk halaman data-heavy admin/guru/super-admin.
- **Skeleton tabel/kartu** saat fetch awal.
- **Tombol aksi**: state loading + disabled untuk semua mutasi (audit form & aksi).
- Pola standar: `Skeleton` untuk load, `Spinner`/`Button loading` untuk aksi, toast untuk hasil.
- **Pengecualian:** halaman mengerjakan ujian siswa (`/exam/[sessionId]`) tetap minimalis — hanya indikator yang sudah ada (autosave/koneksi). Layar tunggu/exit siswa boleh diberi loading ringan.
**Acceptance:** audit per route: setiap navigasi/aksi async punya indikator; 0 dead-click di panel non-siswa.

### WS4 — Fitur Dasar (menutup celah)
**Tujuan:** kebutuhan dasar yang masih kosong.
**Requirements:**
- **Halaman Pengaturan/Profil** (guru/admin/super-admin): nama, no HP, mapel (guru), ganti password; admin: identitas sekolah (nama, logo, slug). (Sebelumnya direncanakan, belum dibangun.)
- **Notifikasi in-app** ringan: guru pending approval (admin), trial mau habis, essay belum dinilai.
- **Audit log UI** untuk admin/super-admin (baca `security_audit_events`).
- **Pencarian** konsisten di list besar (ujian/guru/siswa) + paginasi.
**Acceptance:** tiap fitur punya user story + kriteria terukur (lihat lampiran).

### WS5 — Landing Page & Penyesuaian Paket
**Tujuan:** landing yang menjual & selaras dengan sistem.
**Requirements:**
- **Pricing** 4 paket (Gratis/Basic/Pro/Institusi): harga, fitur, batas (peserta, import, bank soal, jumlah guru), CTA.
- **Single source of truth:** fitur/limit di landing diturunkan dari `PLAN_LIMITS` (hindari drift).
- Tabel **perbandingan fitur**, **FAQ**, **CTA** daftar/trial yang jelas; (opsional) toggle bulanan/tahunan.
- Section "cek kebutuhan/paket" — rekomendasikan paket dari jumlah siswa/guru.
**Acceptance:** paket di landing 1:1 dengan entitlement; mobile rapi; CTA mengarah ke daftar/trial.

### WS6 — Sistem Paket & Entitlement (Pengecekan & Penegakan)
**Tujuan:** paket benar-benar ditegakkan, bukan sekadar label.
**Requirements:**
- **Tegakkan limit** server-side:
  - `maxConcurrentStudents`: tolak/antrekan peserta ke-(N+1) saat melebihi kuota paket (waiting room).
  - `canImport`/`canRandomize`/`canAnalytics`: gating fitur + UI "upgrade".
  - `bankSoalLimit`, `teacherLimit`: cegah penambahan melebihi batas.
- **Status langganan**: trial → expired → turun ke gratis (sudah on-the-fly) + **pengingat** sebelum habis.
- **Gating UI**: komponen `<PlanGate feature=...>` menampilkan kunci + ajakan upgrade.
- **Alur upgrade**: minimal "minta upgrade" (super admin set paket) → idealnya self-serve (lihat WS8 billing).
**Acceptance:** tiap limit punya tes; upaya melampaui ditolak dgn pesan + jalur upgrade; tak ada bypass via raw request.

### WS7 — Sistem Kupon
**Tujuan:** diskon/aktivasi/perpanjangan paket via kode.
**Model data (migrasi additive):**
- `coupons`: `code` (unik), `type` (`percent`|`fixed`|`free_days`|`set_plan`), `value`, `plan_scope` (nullable), `max_redemptions`, `redeemed_count`, `valid_from`, `valid_until`, `active`, `created_by`.
- `coupon_redemptions`: `coupon_id`, `institution_id`, `redeemed_by`, `redeemed_at`, `result` (jsonb).
**Requirements:**
- **Super admin**: CRUD kupon di dashboard (buat, nonaktifkan, lihat pemakaian).
- **Penukaran**: admin sekolah memasukkan kode → validasi **server-side** (aktif, dalam rentang waktu, kuota tersisa, scope cocok, belum dipakai institusi ini bila single-use) → terapkan (diskon harga / set paket / perpanjang trial) → catat redemption + audit event.
- **Keamanan**: validasi 100% di server, **rate-limit** percobaan (anti brute-force), increment `redeemed_count` atomik, kode tak bisa dipakai ulang melebihi batas.
**Acceptance:** kupon valid memberi efek benar; invalid/expired/kuota-habis/scope-salah ditolak dgn pesan spesifik; race-condition aman (kuota tak terlampaui); tercatat.

### WS8 — Saran Tambahan (rekomendasi)
- **Billing/pembayaran** (Midtrans/Xendit) untuk upgrade berbayar self-serve — kalau mau monetisasi nyata (kupon nyambung ke checkout).
- **Onboarding** sekolah baru: checklist (buat ujian pertama, undang guru, isi roster, unduh SEB).
- **Email transaksional**: undangan guru, reset password, pengingat trial (cek konfigurasi SMTP/Resend).
- **Analytics produk** (event funnel: daftar → ujian pertama → upgrade).
- **Aksesibilitas (WCAG AA)** & kesiapan **i18n**.
- **Performa**: lazy-load modul berat, optimasi gambar, audit sisa N+1.
- **Status/health** untuk super admin (uptime, error rate).
- **Ekspor/hapus data sekolah** (kepatuhan privasi).

---

## 6. Persyaratan Non-Fungsional
- **Performa:** skeleton < 100 ms; halaman utama LCP wajar di laptop sekolah.
- **Keamanan:** pertahankan isolasi tenant (RLS + guard terpusat); kupon/entitlement divalidasi server-side; rate-limit endpoint sensitif.
- **Reliabilitas:** migrasi **additive & idempoten** (no destruktif); fitur defensif bila kolom belum dimigrasi.
- **Aksesibilitas:** target WCAG 2.1 AA.
- **Observabilitas:** audit event untuk aksi paket/kupon/admin.

---

## 7. Roadmap Berfase (usulan)
- **Fase 0 — Quick wins (dampak cepat):** WS3 loading global + WS1 audit token/komponen + WS4 halaman Pengaturan/Profil.
- **Fase 1 — Pengalaman:** WS2 layout/navigasi + WS5 landing/pricing selaras.
- **Fase 2 — Monetisasi inti:** WS6 penegakan paket + gating UI.
- **Fase 3 — Promosi:** WS7 sistem kupon (+ opsional WS8 billing).
- **Fase 4 — Pelengkap:** notifikasi, audit-log UI, onboarding, analytics.

---

## 8. Risiko & Mitigasi
- **Scope besar** → kerjakan per workstream, rilis bertahap.
- **Mengganggu UX siswa** → loading global TIDAK menyentuh UI mengerjakan ujian.
- **Drift paket** (landing vs sistem) → satu sumber kebenaran dari `PLAN_LIMITS`.
- **Race condition kupon/kuota** → increment atomik + rate-limit.
- **Migrasi merusak** → selalu additive/idempoten; kode defensif.

---

## 9. Keputusan Terbuka (perlu input)
1. **Monetisasi:** pakai payment gateway (self-serve) atau aktivasi manual oleh super admin dulu?
2. **Harga final** tiap paket (bulanan/tahunan)?
3. **Jenis kupon** yang diprioritaskan: diskon %, potongan tetap, perpanjang trial, atau set-paket gratis (founding)?
4. **Gaya loading default:** skeleton (disukai untuk data) vs spinner — atau campur sesuai konteks?
5. **Urutan build:** mulai dari Fase 0 (quick wins) atau langsung monetisasi (paket+kupon)?

---

## 10. Lampiran — Contoh User Stories & Acceptance (cuplikan)
- *Sebagai guru*, saat membuka "Daftar Ujian", saya melihat **skeleton** selama data dimuat, agar tahu sistem bekerja. **AC:** skeleton muncul < 100 ms; hilang saat data siap; tak ada layar kosong berkedip.
- *Sebagai admin*, saat sekolah saya mencapai batas peserta paket, peserta berlebih **masuk waiting room** dengan pesan jelas, bukan error. **AC:** peserta ke-(limit+1) ditahan; pesan + info upgrade; tak membebani DB.
- *Sebagai admin*, saya memasukkan **kode kupon** saat upgrade dan mendapat diskon/aktivasi. **AC:** kode valid → efek benar + tercatat; invalid → pesan spesifik; kuota/َexpiry ditegakkan.
- *Sebagai super admin*, saya **membuat & memantau kupon** dari dashboard. **AC:** CRUD; lihat `redeemed_count`/sisa kuota; nonaktifkan kapan saja.
- *Sebagai guru/admin*, saya bisa **mengubah biodata & password** di halaman Pengaturan. **AC:** simpan aman; validasi; feedback sukses/gagal.
