# Plan Improvement CBT Non-SaaS

Dokumen ini menjadi rencana kerja peningkatan Portal Ujian CBT yang sudah ada. Fokus fase ini adalah memperbaiki stabilitas, keamanan, UX, dashboard, monitoring, import soal, dan SEB workflow tanpa masuk dulu ke membership, billing, multi-tenant, atau SaaS.

## Prinsip Fase Ini

1. Jangan menambah kompleksitas SaaS dulu.
2. Dahulukan flow ujian yang stabil dan aman.
3. Jangan sampai siswa kehilangan jawaban.
4. Jangan sampai data sensitif bocor ke browser siswa.
5. Dashboard admin/guru harus lebih mudah dipakai.
6. SEB harus punya alur dan SOP yang jelas.
7. Semua perubahan penting harus diverifikasi dengan build/lint/test/manual QA.

## Skill Yang Digunakan

| Skill | Fungsi Dalam Plan Ini |
|---|---|
| `supabase-postgres-best-practices` | Audit schema, RLS, query, index, dan keamanan data |
| `vercel-react-best-practices` | Refactor Next.js/React, Server/Client boundary, performa, state |
| `frontend-design` | Poles UI dashboard, halaman siswa, empty state, loading state |
| `skill-creator` | Opsional: bikin skill custom khusus Portal Ujian CBT |
| `find-skills` | Opsional: cari skill tambahan jika ada kebutuhan spesifik |

Azure skills belum dipakai di fase ini, kecuali nanti ada kebutuhan khusus untuk AI, storage, observability, atau deployment Azure.

## Level Reasoning Yang Disarankan

| Level | Cocok Untuk |
|---|---|
| Low | Copy kecil, label, teks bantuan, edit minor |
| Medium | UI polish, loading state, dokumentasi, cleanup ringan |
| High | Flow siswa, SEB, autosave, submit, database, RLS, security, import soal |
| Extra High | Audit arsitektur besar, migrasi database besar, SaaS/multi-tenant |

Strategi hemat:

```text
Medium untuk UI/copy/loading/docs
High untuk flow ujian/security/database
Extra High hanya untuk audit besar atau redesign arsitektur
```

## Urutan Kerja Utama

```text
1. Cleanup exit_code lama
2. Stabilkan flow siswa
3. Poles dashboard admin/guru
4. Improve monitoring realtime
5. Improve import soal
6. Rapikan SEB workflow
7. Audit database + security
8. Baru pikirkan SaaS
```

## Phase 0 - Audit Kondisi Sekarang

Tujuan: mengetahui kondisi repo sebelum perubahan besar.

Skill:

```text
supabase-postgres-best-practices
vercel-react-best-practices
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| A0.1 | P0 | Medium | Jalankan `npm run build` | Build production lolos atau daftar error terdokumentasi |
| A0.2 | P0 | Medium | Jalankan `npm run lint` | Tidak ada lint error; warning dicatat |
| A0.3 | P0 | High | Audit route/action siswa | Flow login, save answer, submit, exit, dan proctor pin dipahami |
| A0.4 | P0 | High | Audit data sensitif ke client | `token`, `proctor_pin`, `is_correct`, dan kode SEB tidak bocor ke siswa |
| A0.5 | P1 | Medium | Catat file/komponen dashboard utama | Daftar file admin/guru/siswa terdokumentasi |

Output yang disarankan:

```text
docs/audit_current_cbt.md
```

## Phase 1 - Cleanup Flow Lama `exit_code`

Tujuan: menghapus sisa alur `exit_code` lama agar tidak membingungkan dan tidak membuka jalur status lama.

Skill:

```text
vercel-react-best-practices
supabase-postgres-best-practices
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| C1.1 | P0 | High | Cari semua referensi `exit_code` | Semua referensi ditemukan dan dikategorikan: masih dipakai, legacy, atau harus dihapus |
| C1.2 | P0 | High | Hapus route legacy `/exam/[sessionId]/verify-exit` jika tidak lagi dipakai | Tidak ada flow siswa yang mengarah ke route legacy |
| C1.3 | P0 | High | Hapus `exit_code` dari type/schema/action yang tidak relevan | Type dan schema sesuai flow terbaru |
| C1.4 | P0 | Medium | Rapikan copywriting kode | Hanya ada istilah `Kode Pengawas` dan `Kode Keluar SEB` |
| C1.5 | P0 | High | Pastikan halaman selesai hanya mengarah ke `/seb-quit` untuk keluar SEB | Flow selesai ujian bersih dan tidak punya form exit code lama |
| C1.6 | P0 | High | Verifikasi build/lint | Build lolos, lint tanpa error |

Flow final yang diharapkan:

```text
/exam/[sessionId]/exit
-> /seb-quit
-> /api/seb/verify-quit
-> /api/seb/quit-trigger
```

## Phase 2 - Stabilitas Flow Siswa

Tujuan: membuat pengalaman ujian siswa aman, jelas, dan tahan error.

Skill:

```text
vercel-react-best-practices
frontend-design
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| S2.1 | P0 | High | Audit login siswa by token | Error token/waktu/status muncul jelas dan tidak bocor detail sensitif |
| S2.2 | P0 | High | Audit submit manual dan time expired | Status session benar, score dihitung, redirect ke halaman selesai |
| S2.3 | P1 | High | Tambah indikator autosave | Siswa melihat status `Menyimpan`, `Tersimpan`, atau `Gagal menyimpan` |
| S2.4 | P1 | Medium | Tambah confirmation modal submit | Submit manual tidak terjadi karena salah klik |
| S2.5 | P1 | Medium | Tambah peringatan waktu | Warning 10 menit, 5 menit, dan 1 menit muncul jelas |
| S2.6 | P1 | High | Audit anti-cheat lock/unlock | Kode pengawas bekerja dan tidak bocor ke client |
| S2.7 | P2 | Medium | Tambah indikator koneksi sederhana | Siswa/pengawas tahu jika koneksi bermasalah |
| S2.8 | P0 | High | Verifikasi flow siswa manual | Login -> jawab -> autosave -> submit -> selesai -> keluar SEB berjalan |

Catatan:

- Jangan menambah login siswa permanen.
- Jangan menambah fitur SaaS.
- Fokus ke reliabilitas ujian.

## Phase 2B - Guard Auto-Submit Time Expired

Tujuan: memastikan waktu habis benar-benar mengunci ujian tanpa mengorbankan jawaban terakhir yang sedang tersimpan.

Skill:

```text
vercel-react-best-practices
supabase-postgres-best-practices
frontend-design
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| T2B.1 | P0 | High | Audit race condition autosave vs timer habis | Titik rawan jawaban terakhir belum tersimpan terdokumentasi |
| T2B.2 | P0 | High | Kunci UI saat timer habis | Siswa tidak bisa mengganti jawaban setelah waktu habis |
| T2B.3 | P0 | High | Flush autosave terakhir sebelum submit otomatis | Jika ada autosave `saving`, sistem menunggu selesai atau timeout pendek sebelum `time_expired` |
| T2B.4 | P0 | High | Pastikan status final mengunci perubahan jawaban | Setelah `submitted`, `time_expired`, atau `exit_verified`, server menolak save/submit ulang yang mengubah data |
| T2B.5 | P1 | Medium | Tambah feedback visual saat auto-submit | Siswa melihat status seperti `Waktu habis, menyimpan jawaban terakhir...` |
| T2B.6 | P0 | High | Verifikasi manual time expired | Jawaban yang tersimpan sebelum deadline dihitung, jawaban setelah status final ditolak |

Catatan:

- Auto-submit `time_expired` tidak boleh bergantung pada klik siswa.
- Timeout flush autosave harus pendek dan deterministik agar ujian tetap selesai.
- Phase ini boleh dikerjakan setelah Phase 4 atau sebelum Phase 5 jika reliabilitas time-expired dianggap prioritas.

Status eksekusi:

- Implementasi client selesai di `src/components/student/ExamShell.tsx`, `QuestionPanel.tsx`, dan `QuestionNav.tsx`.
- Jawaban teks sekarang langsung masuk state utama, sementara save ke server tetap didebounce agar tidak terlalu banyak request.
- Saat timer habis, UI dikunci, debounce pending dipaksa flush, autosave yang sedang berjalan ditunggu sampai timeout pendek, lalu `submitExam(..., "time_expired")` dipanggil.
- Setelah auto-submit mulai berjalan, siswa tidak bisa mengubah jawaban, pindah soal, atau menandai ragu-ragu.
- Server-side guard final status sudah ada di `saveAnswer`, sehingga jawaban setelah status final tetap ditolak.
- Verifikasi: lint, test, dan build production pass.

## Phase 3 - Dashboard Admin/Guru Lebih Siap Pakai

Tujuan: admin/guru lebih cepat memahami apa yang harus dilakukan setelah login.

Skill:

```text
frontend-design
vercel-react-best-practices
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| D3.1 | P1 | Medium | Redesign dashboard home admin/guru secara operasional | Ada ringkasan dan shortcut utama |
| D3.2 | P1 | Medium | Tambah shortcut `Buat Ujian`, `Import Soal`, `Monitoring`, `Hasil`, `Kode SEB` | Aksi utama mudah ditemukan |
| D3.3 | P1 | Medium | Tambah loading state dashboard | Tidak ada proses yang terasa diam tanpa feedback |
| D3.4 | P1 | Medium | Tambah empty state yang membantu | Halaman kosong memberi CTA jelas |
| D3.5 | P1 | Medium | Rapikan form ujian | Token, jadwal, tipe ujian, kode pengawas, randomisasi, dan ekstensi lebih jelas |
| D3.6 | P1 | Medium | Tambah copy button token/kode pengawas | Admin/guru bisa copy tanpa seleksi manual |
| D3.7 | P2 | Medium | Tambah filter ujian aktif/selesai/belum mulai | Daftar ujian lebih mudah discan |
| D3.8 | P0 | Medium | Verifikasi build/lint | Build lolos, lint tanpa error |

Dashboard home ideal:

```text
Ringkasan:
- Ujian aktif
- Siswa login hari ini
- Ujian selesai
- Hasil terbaru

Shortcut:
- Buat Ujian
- Import Soal
- Monitoring
- Hasil
- Kode SEB
```

## Phase 4 - Monitoring Realtime dan Hasil

Tujuan: monitoring bisa dipercaya pengawas dan mudah dipakai saat ujian berlangsung.

Skill:

```text
supabase-postgres-best-practices
vercel-react-best-practices
frontend-design
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| M4.1 | P1 | High | Audit query monitoring | Query tidak mengambil data berlebihan |
| M4.2 | P1 | High | Pastikan status siswa konsisten | Status hanya memakai enum yang valid |
| M4.3 | P1 | Medium | Tambah filter kelas dan status | Pengawas bisa fokus ke siswa tertentu |
| M4.4 | P1 | Medium | Highlight siswa bermasalah | Pelanggaran/timeout/submit terlihat jelas |
| M4.5 | P1 | High | Tampilkan progress jawaban | Jumlah terjawab/total akurat |
| M4.6 | P2 | Medium | Tambah refresh manual yang konsisten | Tombol refresh tidak reload browser penuh |
| M4.7 | P1 | High | Audit export hasil | CSV/XLSX tetap akurat setelah improvement |
| M4.8 | P0 | High | Verifikasi dengan data ujian dummy | Monitoring menunjukkan status/progress benar |

Status siswa yang valid:

```text
login
in_progress
submitted
time_expired
exit_verified
```

## Phase 5 - Import Soal Lebih Aman

Tujuan: import soal membantu guru tanpa merusak data soal.

Skill:

```text
supabase-postgres-best-practices
vercel-react-best-practices
frontend-design
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| I5.1 | P1 | High | Audit importer DOCX/CSV/PDF | Alur parser dan insert dipahami |
| I5.2 | P1 | High | Tambah/rapikan preview sebelum simpan | Guru melihat hasil parse sebelum insert |
| I5.3 | P1 | High | Validasi jumlah opsi dan kunci jawaban | Soal invalid tidak langsung masuk database |
| I5.4 | P1 | Medium | Tampilkan daftar soal gagal parse | Guru tahu bagian yang harus diperbaiki |
| I5.5 | P2 | Medium | Beri label PDF eksperimental jika parser belum stabil | Ekspektasi user jelas |
| I5.6 | P2 | High | Tambah guard agar import besar tidak timeout diam-diam | User mendapat feedback progres/error |
| I5.7 | P0 | High | Verifikasi import dengan file contoh | Import menghasilkan soal dan opsi benar |

Catatan:

- Prioritaskan DOCX dan CSV.
- PDF boleh tetap ada, tapi jangan dijual sebagai akurasi sempurna.
- Jangan masuk AI parser dulu.

## Phase 6 - SEB Readiness

Tujuan: SEB menjadi fitur kuat dan punya SOP, bukan sumber kepanikan.

Skill:

```text
frontend-design
vercel-react-best-practices
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| B6.1 | P0 | High | Audit `/api/seb/generate` | Start URL `/exam`, quit URL `/api/seb/quit-trigger`, domain dinamis benar |
| B6.2 | P1 | Medium | Rapikan halaman kode SEB | Kode aktif/terpakai jelas |
| B6.3 | P1 | Medium | Tambah checklist tes SEB di dashboard | Admin/guru tahu urutan tes |
| B6.4 | P1 | Medium | Tambah warning download dari domain resmi | Risiko mismatch domain berkurang |
| B6.5 | P1 | Medium | Tambah tombol copy start URL | Pengawas mudah menyalin URL awal |
| B6.6 | P1 | Medium | Tambah dokumentasi mini pengawas | SOP keluar SEB dan kode pengawas tersedia |
| B6.7 | P0 | High | Manual QA SEB di Windows | Download config -> login -> submit -> keluar SEB diuji |

Checklist tes SEB:

```text
1. Download config dari domain resmi
2. Buka file .seb
3. Login siswa test
4. Kerjakan dan submit ujian test
5. Klik Tutup SEB Sekarang
6. Masukkan kode keluar SEB
7. Pastikan aplikasi SEB keluar
```

## Phase 6B - Kode Keluar SEB Per Ujian

Tujuan: mengganti model Kode Keluar SEB global sekali pakai menjadi kode yang berlaku untuk satu ujian. Satu kode yang sama boleh dipakai semua peserta pada ujian tersebut, tetapi tidak valid untuk peserta pada ujian lain.

Skill:

```text
supabase-postgres-best-practices
vercel-react-best-practices
frontend-design
```

Prinsip desain:

```text
Kode Keluar SEB = milik exam
Session siswa = bukti peserta berada di exam tersebut
Verifikasi keluar = code + sessionId
```

Flow final yang diharapkan:

```text
Siswa selesai ujian
-> /exam/[sessionId]/exit
-> klik Tutup SEB Sekarang
-> /seb-quit?sessionId=...
-> siswa input Kode Keluar SEB ujian tersebut
-> server ambil session.exam_id
-> server validasi kode aktif untuk exam_id yang sama
-> session berubah menjadi exit_verified
-> redirect ke /api/seb/quit-trigger
```

Model data yang direkomendasikan:

```text
seb_quit_codes
- id
- exam_id
- code
- is_active
- expires_at
- created_by
- created_at
- revoked_at

seb_quit_code_usages
- id
- code_id
- exam_id
- session_id
- used_at
```

Catatan migrasi:

- Kolom `is_used` pada model lama tidak cocok untuk kode per ujian, karena satu kode akan dipakai banyak peserta pada ujian yang sama.
- Status pemakaian per peserta sebaiknya dilacak dari `student_sessions.status = exit_verified` dan tabel audit `seb_quit_code_usages`.
- Kode aktif sebaiknya unik secara global atau punya entropy cukup tinggi agar kode yang sama tidak aktif di dua ujian berbeda.

Index dan constraint penting:

```text
seb_quit_codes.exam_id
seb_quit_codes.code
seb_quit_codes.exam_id, is_active
seb_quit_code_usages.session_id unique
seb_quit_code_usages.exam_id
seb_quit_code_usages.code_id
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| Q6B.1 | P0 | High | Audit model `seb_quit_codes` lama | Field lama yang masih dipakai dan yang perlu dimigrasi terdokumentasi |
| Q6B.2 | P0 | High | Buat migration kode SEB per ujian | `seb_quit_codes` punya relasi `exam_id`, status aktif, dan expiry |
| Q6B.3 | P0 | High | Tambah audit usage per session | Setiap peserta yang berhasil keluar tercatat tanpa menghanguskan kode ujian untuk peserta lain |
| Q6B.4 | P0 | High | Ubah verifikasi `/api/seb/verify-quit` menjadi `{ sessionId, code }` | Kode hanya valid jika `code.exam_id === session.exam_id` |
| Q6B.5 | P0 | High | Blokir peserta yang belum final | Session status selain `submitted` atau `time_expired` tidak bisa keluar SEB |
| Q6B.6 | P1 | Medium | Ubah halaman `/seb-quit` membaca `sessionId` | Tanpa `sessionId`, halaman menampilkan error jelas |
| Q6B.7 | P1 | Medium | Ubah link halaman selesai ke `/seb-quit?sessionId=...` | Siswa otomatis membawa konteks sesi ujian |
| Q6B.8 | P1 | Medium | Ubah UI pengawas menjadi kelola kode per ujian | Pengawas bisa melihat, generate, copy, regenerate, dan revoke kode untuk ujian tertentu |
| Q6B.9 | P1 | Medium | Tampilkan kode per ujian di monitoring/detail ujian | Pengawas tidak perlu membuat kode per peserta |
| Q6B.10 | P0 | High | Verifikasi keamanan lintas ujian | Kode ujian A gagal dipakai session ujian B |
| Q6B.11 | P0 | High | Verifikasi multi peserta satu ujian | Kode ujian A bisa dipakai beberapa peserta ujian A, masing-masing menjadi `exit_verified` |
| Q6B.12 | P0 | High | Build/lint/test dan smoke test SEB quit | Flow selesai -> kode per ujian -> quit trigger berjalan |

Status eksekusi:

- Implementasi aplikasi selesai di `src/app/actions/seb.ts`, `src/app/api/seb/verify-quit/route.ts`, `src/app/seb-quit/page.tsx`, `src/components/admin/SebCodesManager.tsx`, dan `src/components/monitor/MonitorTable.tsx`.
- Migration database disiapkan di `migration_seb_exam_scoped_quit_codes.sql`.
- Smoke test runtime penuh membutuhkan migration tersebut dijalankan di Supabase lebih dulu.

Acceptance criteria utama:

- Satu ujian punya satu atau beberapa kode aktif.
- Satu kode aktif bisa dipakai banyak peserta selama peserta berada pada ujian yang sama.
- Kode tidak valid untuk session dari ujian lain.
- Kode tidak bisa dipakai sebelum siswa selesai atau time expired.
- Pemakaian kode mengubah session siswa menjadi `exit_verified`.
- Pengawas dapat copy kode ujian dari halaman monitoring/detail ujian.
- Kode lama global tidak lagi menjadi flow utama.

## Phase 7 - Database dan Security Hardening

Tujuan: memperkuat keamanan data dan performa sebelum dipakai lebih luas.

Skill:

```text
supabase-postgres-best-practices
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| H7.1 | P0 | High | Audit RLS admin/guru | Admin/guru hanya mengakses data sesuai kewenangan saat ini |
| H7.2 | P0 | High | Pastikan siswa tidak akses Supabase langsung | Flow siswa tetap lewat server action/route handler |
| H7.3 | P0 | High | Audit payload soal siswa | `options.is_correct` tidak terkirim ke client |
| H7.4 | P0 | High | Audit token dan proctor pin | `token` dan `proctor_pin` tidak terkirim ke client siswa |
| H7.5 | P1 | High | Tambah/review index penting | Query exam/session/answer lebih aman performanya |
| H7.6 | P1 | High | Rate limit login token dan verify kode SEB | Brute force lebih sulit |
| H7.7 | P2 | High | Audit log ringan | Generate kode SEB, unlock, submit, dan delete ujian tercatat |
| H7.8 | P0 | High | Build/lint dan smoke test | Tidak ada error production |

Status eksekusi:

- Implementasi aplikasi selesai untuk rate limit login siswa, rate limit verifikasi Kode Keluar SEB, payload login siswa yang lebih minimal, dan audit log ringan.
- Migration hardening disiapkan di `phase7_security_hardening.sql`.
- Catatan eksekusi tersedia di `docs/phase7_security_hardening.md`.
- Rate-limit dan audit log bersifat fail-open jika migration belum dijalankan agar deployment kode tidak memutus flow ujian.
- RLS baseline disiapkan di SQL, tetapi tetap perlu dijalankan dan diverifikasi langsung di Supabase production.

Index penting:

```text
exams.token
student_sessions.exam_id
student_sessions.exam_id, nama, kelas
student_answers.session_id
student_answers.session_id, question_id
questions.exam_id
options.question_id
seb_quit_codes.code
```

## Phase 8 - Verifikasi Akhir CBT

Tujuan: memastikan semua improvement tidak merusak flow utama.

Skill:

```text
vercel-react-best-practices
supabase-postgres-best-practices
frontend-design
```

Tasks:

| ID | Priority | Reasoning | Task | Acceptance Criteria |
|---|---|---|---|---|
| V8.1 | P0 | Medium | Jalankan `npm run build` | Build lolos |
| V8.2 | P0 | Medium | Jalankan `npm run lint` | Tidak ada lint error |
| V8.3 | P0 | High | Test flow siswa internal | Login -> jawab -> submit -> selesai berhasil |
| V8.4 | P0 | High | Test flow ujian external | Token external membuka flow yang benar |
| V8.5 | P0 | High | Test monitoring | Status/progress siswa muncul benar |
| V8.6 | P0 | High | Test export | CSV/XLSX bisa diunduh dan datanya benar |
| V8.7 | P0 | High | Test SEB manual | Flow keluar SEB tervalidasi di perangkat nyata |
| V8.8 | P1 | Medium | Update README jika ada perubahan flow | Dokumentasi sesuai kondisi aplikasi |

Status eksekusi:

- Verifikasi kode selesai dan dicatat di `docs/phase8_final_verification.md`.
- `npm run lint`, `npx vitest run`, dan `npm run build` pass.
- README diperbarui untuk flow auto-submit Phase 2B dan migration `phase7_security_hardening.sql`.
- Browser/live flow penuh tetap membutuhkan token ujian aktif, session admin/guru, dan tes SEB di perangkat Windows.

## Backlog Prioritas Ringkas

### P0 - Wajib Dulu

- Cleanup `exit_code` lama.
- Audit data sensitif siswa.
- Verifikasi login, autosave, submit, dan selesai ujian.
- Audit route SEB.
- Build dan lint tanpa error.

### P1 - Improvement Utama

- Loading state dashboard.
- Autosave indicator siswa.
- Dashboard home admin/guru lebih jelas.
- Monitoring filter dan highlight.
- Preview import soal.
- SOP SEB di dashboard.
- Index/query audit.

### P2 - Nice to Have

- Indikator koneksi siswa.
- Audit log ringan.
- Filter daftar ujian lebih lengkap.
- Label PDF eksperimental.
- Dokumentasi pengawas yang lebih lengkap.

## Definition of Done

Satu task dianggap selesai jika:

1. Scope sesuai task, tidak melebar ke SaaS.
2. Tidak ada secret/hardcoded sensitive data baru.
3. Tidak membocorkan data sensitif ke siswa.
4. Build/lint/test relevan sudah dijalankan.
5. Manual QA dilakukan jika menyentuh flow siswa atau SEB.
6. README/dokumentasi diperbarui jika flow berubah.

## Catatan Penting

- Jangan mengubah arsitektur ke multi-tenant pada fase ini.
- Jangan menambah payment gateway pada fase ini.
- Jangan menambah login siswa permanen.
- Jangan klaim SEB "pasti 100%" tanpa tes perangkat nyata.
- Semua perubahan SEB harus diuji dengan file `.seb` baru dari domain resmi.

## Teacher Registration - Roadmap Non-SaaS

Tujuan: menambahkan registrasi guru tanpa membuka akses liar ke dashboard guru dan tanpa masuk ke model SaaS/membership.

Skill:

```text
supabase-postgres-best-practices
vercel-react-best-practices
frontend-design
```

Keputusan inti:

```text
Guru boleh daftar sendiri, tetapi default status pending.
Admin harus approve sebelum guru bisa akses /teacher.
Tidak ada jalur public untuk membuat admin.
```

### Teacher Registration Phase 0 - Planning dan Audit

Status eksekusi:

- Dokumentasi Phase 0 dibuat di `docs/teacher_registration_phase0.md`.
- Kondisi login admin/guru, tabel `profiles`, middleware, dan RLS Phase 7 sudah diaudit.
- Model final dipilih: public teacher registration dengan admin approval.
- Tidak ada perubahan runtime aplikasi pada Phase 0.

Acceptance:

- Role public registration selalu `teacher`.
- Guru baru selalu `pending`.
- Admin approval menjadi syarat akses dashboard guru.

### Teacher Registration Phase 1 - Database dan RLS

Status eksekusi:

- Migration disiapkan di `migration_teacher_registration.sql`.
- Dokumentasi eksekusi dibuat di `docs/teacher_registration_phase1.md`.
- TypeScript `Profile` diperbarui dengan `status` dan metadata guru.
- Runtime gate pending/approval belum diaktifkan pada Phase 1; itu masuk Phase 4 setelah UI/register action tersedia.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR1.1 | P0 | Tambah migration `profiles.status` dan metadata guru | User lama tetap active, user baru bisa pending |
| TR1.2 | P0 | Tambah constraint status | Status hanya `pending`, `active`, `rejected`, `suspended` |
| TR1.3 | P0 | Update helper RLS agar role harus active | Teacher pending tidak bisa akses data operasional |
| TR1.4 | P1 | Tambah index `profiles(role,status,created_at)` | Query approval admin efisien |
| TR1.5 | P1 | Audit log event registrasi/approval | Event penting tercatat |

### Teacher Registration Phase 2 - Register UI

Status eksekusi:

- Halaman `/register` dibuat di `src/app/(auth)/register/page.tsx`.
- Komponen form dibuat di `src/app/(auth)/register/register-form.tsx`.
- Link `Daftar sebagai guru` ditambahkan dari halaman `/login`.
- Dokumentasi Phase 2 dibuat di `docs/teacher_registration_phase2.md`.
- Submit masih bersifat UI-only; server action registrasi masuk Phase 3.
- Verifikasi pass: lint, typecheck, test, dan build production.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR2.1 | P0 | Buat halaman `/register` | Guru bisa mengisi form registrasi |
| TR2.2 | P0 | Desain form dengan `frontend-design` | UI rapi, jelas, dan konsisten portal |
| TR2.3 | P0 | Tambah link dari `/login` | Calon guru bisa menemukan halaman daftar |
| TR2.4 | P1 | Tambah success state menunggu approval | User paham akun belum aktif |

### Teacher Registration Phase 3 - Register Server Action

Status eksekusi:

- Schema validasi `teacherRegistrationSchema` ditambahkan di `src/schemas/index.ts`.
- Server action `registerTeacherAction` ditambahkan di `src/app/(auth)/actions.ts`.
- Form `/register` sekarang memakai server action dan menampilkan error/success state dari server.
- Server memaksa `role = teacher` dan `status = pending`; client tidak bisa mengirim role/status.
- Rate limit registrasi ditambahkan by IP dan email memakai helper Phase 7.
- Audit event registrasi ditambahkan memakai helper Phase 7.
- Guard minimal ditambahkan: profile non-active tidak bisa login/akses `/admin` atau `/teacher`.
- Dokumentasi Phase 3 dibuat di `docs/teacher_registration_phase3.md`.
- Verifikasi pass: lint, typecheck, test, dan build production.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR3.1 | P0 | Tambah schema validasi registrasi guru | Input aman dan error jelas |
| TR3.2 | P0 | Implement `registerTeacherAction` | Auth user + profile pending tercipta |
| TR3.3 | P0 | Paksa role `teacher` di server | Tidak ada role dari client |
| TR3.4 | P1 | Rate limit register by IP/email | Spam signup lebih sulit |
| TR3.5 | P1 | Audit log `teacher_registration_submitted` | Event tercatat |

### Teacher Registration Phase 4 - Pending Approval Gate

Status eksekusi:

- Login sekarang memakai `getPostLoginPath(profile)`: profile `active` masuk dashboard, profile non-active masuk `/pending-approval`.
- Auth helper ditambah `isProfileActive`, `getPostLoginPath`, dan `getProfileStatusDisplay`.
- Middleware memblokir profile non-active dari `/admin` dan `/teacher`, lalu mengarahkannya ke `/pending-approval`.
- Halaman `/pending-approval` dibuat untuk menampilkan status, identitas pengajuan, dan tombol logout.
- Dashboard utama admin/guru menambah guard server-side untuk profile non-active.
- Dokumentasi Phase 4 dibuat di `docs/teacher_registration_phase4.md`.
- Verifikasi pass: lint, typecheck, test, dan build production.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR4.1 | P0 | Update login redirect berdasarkan `profile.status` | Pending diarahkan ke pending page |
| TR4.2 | P0 | Update auth helper dan middleware | Teacher non-active tidak bisa akses `/teacher` |
| TR4.3 | P0 | Buat `/pending-approval` | Guru pending mendapat status jelas dan bisa logout |

### Teacher Registration Phase 5 - Admin Approval UI

Status eksekusi:

- Halaman `/admin/teachers` dibuat untuk admin active.
- Server action `getTeacherDirectory` dan `updateTeacherStatus` dibuat di `src/app/actions/teachers.ts`.
- UI approval guru dibuat di `src/components/admin/TeacherApprovalTable.tsx`.
- Admin bisa approve, reject, suspend, dan reactivate guru.
- Tabel menampilkan email dari Supabase Auth, plus data profile guru.
- Filter status dan pencarian ringan ditambahkan.
- Menu `Guru` ditambahkan ke sidebar admin.
- Shortcut `Approval Guru` ditambahkan ke dashboard admin.
- Audit event `teacher_status_updated` dicatat memakai helper Phase 7.
- Dokumentasi Phase 5 dibuat di `docs/teacher_registration_phase5.md`.
- Verifikasi pass: lint, typecheck, test, dan build production.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR5.1 | P0 | Buat `/admin/teachers` | Admin melihat daftar guru |
| TR5.2 | P0 | Tambah approve/reject/suspend/reactivate | Status guru bisa dikelola |
| TR5.3 | P0 | Pastikan hanya admin active bisa aksi | Teacher tidak bisa approve dirinya |
| TR5.4 | P1 | Filter/search status guru | Admin mudah memantau |

### Teacher Registration Phase 6 - Verification

Status eksekusi:

- Database smoke test berhasil: user sementara dibuat, profile `teacher pending` dibuat, status diuji `pending -> active -> rejected -> suspended`, lalu user/profile test dibersihkan.
- Flow register pending diverifikasi dari `registerTeacherAction` dan schema validasi.
- Pending gate diverifikasi dari helper auth, middleware, dan halaman `/pending-approval`.
- Admin approval diverifikasi dari `/admin/teachers`, `updateTeacherStatus`, dan tabel approval.
- README diperbarui dengan flow registrasi guru, route, status, migration, dan kolom profile approval.
- Dokumentasi Phase 6 dibuat di `docs/teacher_registration_phase6.md`.

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| TR6.1 | P0 | Test register pending | Profile teacher pending tercipta |
| TR6.2 | P0 | Test pending gate | Pending tidak bisa akses dashboard |
| TR6.3 | P0 | Test approval admin | Active teacher bisa login |
| TR6.4 | P0 | Test rejected/suspended | Tidak bisa akses teacher dashboard |
| TR6.5 | P0 | Run lint/test/build | Semua pass |
| TR6.6 | P1 | Update README | Flow registrasi terdokumentasi |

## Exam Authoring UI Improvement - Fit To Screen

Tujuan: memperbaiki pengalaman guru/admin saat membuat ujian, mengelola soal, dan membuat soal agar terasa seperti workspace operasional CBT yang padat, jelas, dan nyaman dipakai pada layar laptop/sekolah.

Scope halaman:

```text
/teacher/exams/create
/admin/exams/create
/teacher/exams/[id]/questions
/admin/exams/[id]/questions
/teacher/exams/[id]/questions/create
/admin/exams/[id]/questions/create
/teacher/exams/[id]/questions/[qId]/edit
/admin/exams/[id]/questions/[qId]/edit
```

Komponen utama:

```text
src/components/exam/ExamForm.tsx
src/components/question/QuestionList.tsx
src/components/question/QuestionForm.tsx
src/components/exam/ExamNav.tsx
src/app/teacher/exams/create/page.tsx
src/app/admin/exams/create/page.tsx
src/app/teacher/exams/[id]/questions/page.tsx
src/app/admin/exams/[id]/questions/page.tsx
src/app/teacher/exams/[id]/questions/create/page.tsx
src/app/admin/exams/[id]/questions/create/page.tsx
```

Skill:

```text
frontend-design
vercel-react-best-practices
```

### Masalah UI Saat Ini

- Halaman create exam memakai wrapper sendiri dan belum konsisten memakai `DashboardLayout`.
- `ExamForm` terkunci `max-w-3xl`, sehingga layar lebar tidak dimanfaatkan dan form menjadi terlalu panjang.
- Tombol submit berada di bawah, membuat user harus scroll panjang.
- Section penting seperti token, kode pengawas, waktu, pengacakan, dan ekstensi bercampur dalam satu alur vertikal.
- Blok ekstensi terlalu panjang dan mendominasi halaman.
- Halaman kelola soal masih berupa daftar card panjang, kurang cepat untuk scanning soal banyak.
- Ringkasan jumlah soal, total bobot, dan status skor 100 belum cukup tegas sebagai control panel.
- Halaman buat/edit soal sudah punya sidebar panduan, tetapi form masih terasa panjang, opsi jawaban memakan ruang, dan action submit tidak selalu terlihat.
- Beberapa halaman teacher/admin create/question belum konsisten dengan layout dashboard dan guard visual yang sama.

### Prinsip Desain

1. Fit-to-screen pada desktop/laptop: field prioritas harus terlihat tanpa scroll panjang.
2. Dense but calm: UI operasional, bukan landing page.
3. Semua action penting selalu mudah dijangkau.
4. Gunakan layout 2 kolom desktop dan 1 kolom mobile.
5. Gunakan sticky summary/action panel untuk form panjang.
6. Hindari kartu di dalam kartu; section besar harus berupa panel jelas, bukan tumpukan dekoratif.
7. Pakai disclosure/collapse untuk bagian yang panjang seperti ekstensi dan opsi advanced.
8. Pertahankan behavior existing; phase ini fokus UX/layout, bukan mengubah aturan ujian.

### Phase A - Exam Setup Workspace

Status eksekusi:

- `ExamForm` diubah menjadi workspace 2 kolom desktop dengan sticky setup summary/action panel.
- Halaman `/teacher/exams/create` dan `/admin/exams/create` sekarang memakai `DashboardLayout` dan auth guard server-side.
- Halaman edit ujian teacher/admin ikut dirapikan ke `DashboardLayout` full-width agar form shared tidak terjepit wrapper lama.
- Tipe ujian diubah menjadi segmented control internal/external tanpa mengubah payload server action.
- Preset durasi cepat ditambahkan: 60, 90, 120, 180 menit.
- Pengaturan `Acak Soal` dan `Acak Opsi` dibuat sebagai toggle compact.
- Ekstensi ujian dibuat collapsible dan tetap aman disubmit lewat hidden input dari state.
- Visual smoke test desktop 1366x768 dan mobile 390x844 pass tanpa horizontal overflow.
- Dokumentasi dibuat di `docs/exam_authoring_ui_phase_a.md`.

Target halaman:

```text
/teacher/exams/create
/admin/exams/create
```

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| UIA.1 | P0 | Bungkus create exam teacher/admin dengan `DashboardLayout` | Halaman create konsisten dengan dashboard, sidebar/topbar tetap ada |
| UIA.2 | P0 | Ubah `ExamForm` menjadi layout 2 kolom desktop | Desktop memakai ruang penuh, bukan `max-w-3xl` sempit |
| UIA.3 | P0 | Buat sticky setup summary/action panel | Token, kode pengawas, jadwal, durasi, mode, ekstensi aktif, submit, dan batal selalu mudah dilihat |
| UIA.4 | P0 | Prioritaskan field utama di viewport pertama | Mapel, tipe ujian, token, kode pengawas, waktu mulai, durasi terlihat cepat |
| UIA.5 | P1 | Ganti tipe ujian menjadi segmented control internal/external | Pilihan mode lebih cepat dipahami daripada select panjang |
| UIA.6 | P1 | Tambah preset durasi cepat | 60, 90, 120, 180 menit bisa dipilih cepat |
| UIA.7 | P1 | Ringkas pengacakan menjadi toggle compact | `Acak Soal` dan `Acak Opsi` tidak lagi memakai blok besar |
| UIA.8 | P1 | Jadikan ekstensi collapsible/accordion | Form tidak jatuh terlalu panjang ketika ekstensi banyak |
| UIA.9 | P2 | Tambah warning ringkas jika token/kode/waktu belum lengkap | User tahu kekurangan sebelum submit |

Layout target desktop:

```text
Header compact
Grid:
  Left  68% -> basic settings, schedule, security, extensions
  Right 32% -> sticky summary + submit
```

Acceptance visual:

- Pada viewport 1366x768, header + field utama + panel submit terlihat tanpa scroll besar.
- Pada viewport 390x844, form tetap 1 kolom dan tombol submit mudah dijangkau.
- Tidak ada teks tombol/label yang overflow.

### Phase B - Question Management Workspace

Status eksekusi:

- Halaman `/teacher/exams/[id]/questions` dan `/admin/exams/[id]/questions` sekarang memakai `DashboardLayout` dan auth guard server-side.
- `QuestionList` diubah menjadi workspace kelola soal dengan stats strip, toolbar compact, search, filter jenis soal, dan row-card compact.
- Stats utama ditambahkan: total soal, total bobot, kunci siap, dan perlu manual.
- Total bobot diberi highlight warna: 100 hijau, kurang 100 amber, lebih 100 merah.
- Opsi jawaban default tertutup dan bisa dibuka per soal agar daftar lebih padat.
- Empty state dan no-result state dibuat lebih operasional.
- Visual smoke test desktop 1366x768 dan mobile 390x844 pass tanpa horizontal overflow.
- Dokumentasi dibuat di `docs/exam_authoring_ui_phase_b.md`.

Target halaman:

```text
/teacher/exams/[id]/questions
/admin/exams/[id]/questions
```

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| UIB.1 | P0 | Bungkus halaman kelola soal dengan `DashboardLayout` jika belum konsisten | Sidebar/topbar tetap ada di teacher/admin |
| UIB.2 | P0 | Buat header ujian compact dengan status ringkas | Mapel, tipe, total soal, total bobot, status bobot 100 terlihat di atas |
| UIB.3 | P0 | Buat toolbar sticky/compact | `Buat Soal`, `Import Soal`, `Set Total 100`, dan kembali ke ujian mudah dijangkau |
| UIB.4 | P1 | Tambah filter/search client-side ringan | Guru bisa cari teks soal dan filter jenis soal |
| UIB.5 | P1 | Ubah daftar soal menjadi compact question rows/cards | Soal banyak lebih mudah discan, tidak terlalu boros tinggi |
| UIB.6 | P1 | Tambah badge jenis soal, bobot, jumlah opsi, dan status kunci | Guru cepat melihat soal bermasalah |
| UIB.7 | P1 | Tambah highlight bobot total | Total 100 hijau, kurang/lebih 100 amber/merah |
| UIB.8 | P2 | Tambah toggle preview opsi | Default ringkas, opsi jawaban bisa dibuka jika perlu |
| UIB.9 | P2 | Tambah empty state yang lebih operasional | Jika belum ada soal, CTA `Buat Soal` dan `Import Soal` jelas |

Layout target:

```text
Header exam summary
Toolbar actions
Stats strip: total soal, total bobot, PG, essay/manual review
Question list compact
```

Acceptance visual:

- Pada 1366x768, minimal 4-6 soal ringkas dapat terlihat tanpa scroll ekstrem.
- Action edit/hapus selalu mudah ditemukan tetapi tidak mendominasi kartu.
- Total bobot 100 menjadi sinyal pertama yang terbaca.

### Phase C - Question Builder Workspace

Target halaman:

```text
/teacher/exams/[id]/questions/create
/admin/exams/[id]/questions/create
/teacher/exams/[id]/questions/[qId]/edit
/admin/exams/[id]/questions/[qId]/edit
```

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| UIC.1 | P0 | Bungkus create/edit question dengan `DashboardLayout` jika belum konsisten | Halaman form soal konsisten dengan dashboard |
| UIC.2 | P0 | Ubah `QuestionForm` menjadi 2 kolom desktop | Form utama + sticky guide/summary, bukan alur panjang penuh |
| UIC.3 | P0 | Buat sticky action panel | Simpan soal, batal, jenis soal, bobot, jumlah opsi, dan validasi ringkas selalu terlihat |
| UIC.4 | P0 | Jadikan jenis soal sebagai segmented/grid picker | Guru lebih cepat memilih jenis soal daripada select panjang |
| UIC.5 | P1 | Ringkas editor pertanyaan dan upload gambar | Preview gambar tidak membuat form terlalu tinggi |
| UIC.6 | P1 | Buat opsi jawaban lebih dense | Opsi PG/ganda kompleks/isian/menjodohkan mudah discan dan edit |
| UIC.7 | P1 | Tambah validation hints per jenis soal | Contoh: PG harus satu benar, ganda kompleks minimal satu benar, isian minimal satu alternatif |
| UIC.8 | P1 | Buat pengaturan rangkaian soal menjadi toggle compact | Hilangkan blok amber besar yang memakan ruang |
| UIC.9 | P1 | Buat pengaturan ekstensi per soal collapsible | Advanced settings tidak mengganggu field utama |
| UIC.10 | P2 | Tambah live preview ringkas soal | Guru bisa melihat bentuk soal siswa tanpa pindah halaman |

Layout target desktop:

```text
Left  70% -> jenis soal, pertanyaan, media, opsi jawaban
Right 30% -> sticky validation + guide + submit
Advanced collapsible -> rangkaian soal, ekstensi per soal
```

Acceptance visual:

- Pada 1366x768, jenis soal, bobot, pertanyaan, dan beberapa opsi awal terlihat cepat.
- Submit/batal tidak hilang di bawah halaman.
- Sidebar panduan tetap membantu, tetapi tidak membuat form utama sempit berlebihan.

Status eksekusi:

- Selesai pada 02 Jun 2026.
- `QuestionForm` diubah menjadi workspace 2 kolom: form utama di kiri dan panel ringkasan sticky di kanan.
- Halaman create/edit soal admin dan teacher sudah memakai `DashboardLayout`, auth guard, dan `ExamNav`.
- Jenis soal sudah berbentuk grid picker, opsi jawaban lebih ringkas, upload gambar dibuat compact, dan action simpan/batal selalu mudah dijangkau.
- Pengaturan rangkaian soal serta ekstensi per soal dipindah ke advanced collapsible.
- Preview cepat, ringkasan tipe/bobot/opsi/ekstensi, dan validation hints per tipe soal sudah tersedia.
- Detail eksekusi dicatat di `docs/exam_authoring_ui_phase_c.md`.

### Phase D - Shared Refactor dan Konsistensi

Tasks:

| ID | Priority | Task | Acceptance Criteria |
|---|---|---|---|
| UID.1 | P1 | Pecah `ExamForm` menjadi subkomponen internal | Kode lebih mudah dirawat tanpa mengubah action server |
| UID.2 | P1 | Pecah `QuestionForm` menjadi subkomponen internal | Bagian jenis soal, opsi, advanced, dan guide lebih terstruktur |
| UID.3 | P1 | Gunakan komponen UI existing (`Button`, `Card`, `Badge`, `Table`) bila cocok | Visual konsisten dengan dashboard |
| UID.4 | P1 | Samakan teacher/admin route create/edit | Tidak ada perbedaan layout yang tidak disengaja |
| UID.5 | P2 | Rapikan copywriting label/help text | Ringkas, operasional, tidak menjelaskan berlebihan |

Status eksekusi:

- Selesai pada 02 Jun 2026.
- `ExamForm` dipecah menjadi subkomponen internal: hidden fields, main column, identity, schedule, security, extensions, dan summary panel.
- `QuestionForm` dipecah menjadi subkomponen internal: main column, format, content/media, answer options, advanced settings, side panel, validation hints, dan guide.
- Behavior action, payload, dan field name dipertahankan agar create/edit admin serta teacher tetap kompatibel.
- Copywriting kecil diringkas di bagian essay dan rangkaian soal.
- Detail eksekusi dicatat di `docs/exam_authoring_ui_phase_d.md`.

### QA dan Verifikasi

Perintah wajib:

```text
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

Manual QA:

| ID | Viewport | Flow | Acceptance |
|---|---|---|---|
| QA.1 | 1366x768 | Buat ujian internal | Field utama dan submit terlihat nyaman |
| QA.2 | 390x844 | Buat ujian internal | Tidak ada overflow, sticky/bottom action aman |
| QA.3 | 1366x768 | Kelola soal banyak | Daftar soal mudah discan, action jelas |
| QA.4 | 390x844 | Kelola soal | Toolbar dan kartu soal tidak pecah |
| QA.5 | 1366x768 | Buat soal PG | Pertanyaan, opsi, guide, submit ergonomis |
| QA.6 | 1366x768 | Buat soal essay/isian/menjodohkan | Field berubah sesuai jenis dan validasi tetap benar |
| QA.7 | Desktop | Submit create exam/question | Redirect dan data tersimpan seperti behavior lama |

Risiko:

- Refactor `QuestionForm` rawan menyentuh banyak state; lakukan bertahap dan jaga payload tetap sama.
- Komponen dipakai admin dan teacher; setiap perubahan harus dicek di kedua basePath.
- Jangan mengubah scoring atau schema pada phase UI ini kecuali bug nyata ditemukan.
