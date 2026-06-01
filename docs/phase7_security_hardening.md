# Phase 7 - Database dan Security Hardening

Tanggal eksekusi: 2026-06-01

## Ringkasan

Phase 7 memperkuat keamanan dan performa Portal Ujian CBT tanpa mengubah arah ke SaaS. Fokus implementasi:

1. Mengurangi payload sensitif pada login siswa.
2. Menambah throttle server-side untuk login token dan verifikasi Kode Keluar SEB.
3. Menyiapkan migration index dan RLS baseline admin/guru.
4. Menambah audit log ringan untuk event sensitif.
5. Memastikan flow siswa tetap melalui server action/route handler, bukan direct Supabase client.

## File Yang Ditambahkan

- `phase7_security_hardening.sql`
- `src/lib/security/rate-limit.ts`
- `src/lib/security/audit-log.ts`

## File Yang Diubah

- `src/app/(student)/actions.ts`
- `src/app/(student)/exam/[sessionId]/actions.ts`
- `src/app/api/seb/verify-quit/route.ts`
- `src/app/actions/seb.ts`
- `src/app/actions/exam.ts`

## Detail Implementasi

### Login Siswa

- Query exam login tidak lagi memakai `.select("*")`.
- Field dibatasi menjadi `id`, `waktu_mulai`, dan `waktu_selesai`.
- Login token diberi rate limit berbasis IP:
  - 80 percobaan per 5 menit.
  - Block 10 menit jika melebihi limit.

### SEB Quit Verification

- `/api/seb/verify-quit` diberi rate limit berbasis kombinasi `sessionId + IP`.
- Limit:
  - 8 percobaan per 5 menit.
  - Block 15 menit jika melebihi limit.
- Kode tetap divalidasi terhadap `session.exam_id`, sehingga kode ujian A tidak valid untuk sesi ujian B.

### Rate Limit Table

Migration menambahkan tabel:

```sql
public.security_rate_limits
```

Tabel ini menyimpan hash identifier, bukan raw token/kode.

Jika migration belum dijalankan, helper rate-limit bersifat fail-open agar aplikasi tidak down saat deploy kode lebih dulu.

### Audit Log Ringan

Migration menambahkan tabel:

```sql
public.security_audit_events
```

Event yang dicatat:

- `exam_submit`
- `proctor_unlock_success`
- `proctor_unlock_failed`
- `seb_quit_rate_limited`
- `seb_quit_code_failed`
- `seb_quit_code_expired`
- `seb_quit_verified`
- `seb_quit_code_generated`
- `seb_quit_code_revoked`
- `exam_deleted`

Jika migration belum dijalankan, audit log bersifat fail-open.

### Index Penting

Migration menambahkan/review index untuk:

- `exams.token`
- `exams.created_by`
- `exams.waktu_mulai, waktu_selesai`
- `questions.exam_id, order_num`
- `options.question_id`
- `student_sessions.exam_id`
- `student_sessions.exam_id, nama, kelas`
- `student_sessions.exam_id, status`
- `student_answers.session_id`
- `student_answers.session_id, question_id`
- `student_answers.question_id`
- `seb_quit_codes.code`
- `seb_quit_codes.exam_id, is_active`
- `seb_quit_code_usages`
- tabel security baru

### RLS Baseline

Migration menyiapkan policy baseline:

- Admin dapat mengakses semua data operasional.
- Teacher hanya dapat mengakses data exam miliknya (`exams.created_by = auth.uid()`).
- Siswa tidak diberi akses direct Supabase ke tabel CBT.
- Flow siswa tetap memakai service role dari server action/route handler.

## Catatan Penting

`phase7_security_hardening.sql` perlu dijalankan di Supabase SQL Editor. Jalankan setelah `migration_seb_exam_scoped_quit_codes.sql` bila Phase 6B belum diterapkan di database production.

## Verifikasi

Command yang dijalankan:

```bash
npm run lint
npx tsc --noEmit
npx vitest run
npm run build
```

Status saat dokumen dibuat:

- Lint: pass
- Type-check: pass
- Test: pass, 23 tests
- Build: pass
