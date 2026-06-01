# Phase 0 - Perencanaan Registrasi Guru

Tanggal: 2026-06-01

## Tujuan

Menentukan rancangan awal sistem registrasi guru sebelum menyentuh schema, auth flow, UI, dan RLS. Fokus Phase 0 adalah mengunci keputusan produk dan keamanan supaya implementasi Phase 1 tidak membuka jalur pembuatan akun guru yang liar.

## Skill Yang Dipakai

- `supabase-postgres-best-practices`: untuk schema `profiles`, RLS, status approval, index, dan audit keamanan.
- `vercel-react-best-practices`: untuk server action, redirect auth, middleware, dan pemisahan server/client.
- `frontend-design`: akan dipakai mulai Phase 2 saat membangun halaman register, pending approval, dan admin approval UI.

## Kondisi Saat Ini

### Auth

- Admin/guru login melalui Supabase Auth di `/login`.
- Server action login ada di `src/app/(auth)/actions.ts`.
- Login memakai `supabase.auth.signInWithPassword`.
- Setelah login, sistem mengambil `profiles.role` untuk redirect:
  - `admin` -> `/admin`
  - `teacher` -> `/teacher`
  - selain itu -> `/unauthorized`

### Profile

Tipe `Profile` saat ini:

```text
id
role
full_name
created_at
updated_at
```

Belum ada:

- `status`
- `phone`
- `institution`
- `subject`
- `approved_by`
- `approved_at`
- `rejected_at`
- `suspended_at`

### Guard

- Middleware melindungi `/admin` dan `/teacher` berdasarkan session auth.
- Page admin/teacher tetap mengecek `session.profile.role`.
- Belum ada pengecekan `profile.status` karena status belum ada.

### RLS

Phase 7 sudah menyiapkan baseline:

- Admin dapat akses semua data operasional.
- Teacher hanya dapat akses exam miliknya.
- Helper RLS saat ini memakai `public.current_user_role()` dan `public.is_admin()`.

Catatan: jika teacher registration ditambahkan, helper RLS perlu diperketat agar teacher pending/rejected/suspended tidak dianggap teacher aktif.

## Keputusan Phase 0

### 1. Model Registrasi

Registrasi guru boleh dibuka secara publik, tetapi akun tidak langsung aktif.

Flow:

```text
Guru daftar -> profil dibuat pending -> admin review -> admin approve -> guru bisa akses dashboard
```

### 2. Role Saat Register

Form register tidak boleh menerima input role.

Server selalu membuat:

```text
role = teacher
status = pending
```

Tidak ada jalur public untuk membuat admin.

### 3. Status Akun

Status final yang dipakai:

```text
pending
active
rejected
suspended
```

Makna:

- `pending`: baru daftar, belum boleh akses `/teacher`.
- `active`: boleh akses dashboard guru.
- `rejected`: pendaftaran ditolak, tidak boleh akses dashboard.
- `suspended`: pernah aktif tetapi ditangguhkan admin.

### 4. Gate Akses

Rule akses:

```text
admin + active -> boleh /admin
teacher + active -> boleh /teacher
teacher + pending -> /pending-approval
teacher + rejected/suspended -> /unauthorized
profile missing -> /unauthorized
```

### 5. Admin Approval

Admin perlu halaman:

```text
/admin/teachers
```

Fungsi:

- lihat daftar guru pending,
- lihat guru active/suspended/rejected,
- approve,
- reject,
- suspend,
- reactivate.

### 6. Security Default

Default keamanan:

- Rate limit register by IP dan email.
- Audit log event registrasi dan approval.
- Server action memakai service role hanya di server jika perlu membuat/menulis profile.
- RLS harus menolak akses operasional bagi teacher non-active.

### 7. UX Default

Halaman yang dibutuhkan:

```text
/register
/pending-approval
/admin/teachers
```

Link dari `/login`:

```text
Belum punya akun guru? Daftar sebagai guru
```

## Rancangan Schema

Migration Phase 1 direkomendasikan menambah:

```sql
alter table public.profiles
  add column if not exists status text not null default 'active',
  add column if not exists phone text,
  add column if not exists institution text,
  add column if not exists subject text,
  add column if not exists approved_by uuid references auth.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists rejected_at timestamptz,
  add column if not exists suspended_at timestamptz;
```

Catatan penting:

- Default `active` dipakai agar akun admin/guru lama tidak terkunci setelah migration.
- Registrasi guru baru tetap dibuat `pending` dari server action.

Constraint yang direkomendasikan:

```sql
alter table public.profiles
  add constraint profiles_status_check
  check (status in ('pending', 'active', 'rejected', 'suspended'));
```

Index:

```sql
create index if not exists profiles_role_status_idx
  on public.profiles (role, status, created_at desc);
```

## Update RLS Yang Diperlukan

Helper baru:

```text
current_user_status()
is_active_admin()
is_active_teacher()
can_access_exam()
```

`is_admin()` lama sebaiknya berubah makna menjadi admin aktif, bukan sekadar role admin.

Rule:

```text
is_admin = role admin dan status active
can_access_exam = admin active atau teacher active pemilik exam
```

## Rencana Fase Berikutnya

### Phase 1 - Database dan RLS

- Buat `migration_teacher_registration.sql`.
- Tambah kolom `profiles.status` dan metadata guru.
- Update helper RLS agar status `active` wajib.
- Tambah index.
- Tambah audit event type.

Acceptance:

- User lama tetap bisa login setelah migration.
- Teacher pending tidak bisa baca/tulis data operasional.

### Phase 2 - Register Guru UI

Menggunakan `frontend-design`.

- Buat `/register`.
- Form nama, email, password, konfirmasi password, instansi, mapel, kontak.
- Success state “menunggu approval”.
- Link dari `/login`.

Acceptance:

- Form rapi, jelas, dan cocok dengan desain portal.
- Tidak ada pilihan role di UI.

### Phase 3 - Register Server Action

- Tambah `teacherRegisterSchema`.
- Tambah `registerTeacherAction`.
- Rate limit by IP/email.
- Supabase Auth signup.
- Insert/update `profiles` sebagai `teacher + pending`.
- Audit log `teacher_registration_submitted`.

Acceptance:

- Tidak ada jalur public membuat admin.
- Error email/password aman.

### Phase 4 - Pending Approval Gate

- Update `getActiveUser`, login action, dan middleware redirect.
- Tambah `/pending-approval`.
- Tambah logout button.

Acceptance:

- Teacher pending tidak bisa masuk `/teacher`.
- Admin active tetap masuk `/admin`.

### Phase 5 - Admin Approval UI

Menggunakan `frontend-design`.

- Tambah `/admin/teachers`.
- Tambah `TeacherApprovalManager`.
- Server actions approve/reject/suspend/reactivate.
- Audit log setiap aksi.

Acceptance:

- Hanya admin active yang bisa approve.
- Setelah approve, guru bisa login dan masuk dashboard.

### Phase 6 - Test dan Dokumentasi

- Test register pending.
- Test pending gate.
- Test approve.
- Test rejected/suspended.
- Lint, Vitest, build.
- README update.

## Risiko dan Mitigasi

| Risiko | Mitigasi |
|---|---|
| Public signup disalahgunakan | Default pending + rate limit + admin approval |
| User lama terkunci setelah migration | Default `status = active` |
| Guru pending lolos RLS | Update helper RLS wajib status active |
| Client memalsukan role | Server action mengabaikan role dari client |
| Admin palsu dibuat via register | Tidak ada path public untuk role admin |
| Email spam | Rate limit IP/email; optional invite code di backlog |

## Backlog Opsional

- Invite code pendaftaran guru.
- Domain email allowlist.
- Email notification ke admin saat ada guru pending.
- Email notification ke guru saat approved/rejected.
- Halaman audit log admin.

## Definition of Done Phase 0

- Kondisi auth sekarang terdokumentasi.
- Keputusan model registrasi terkunci.
- Schema target terdokumentasi.
- Fase implementasi berikutnya jelas.
- Tidak ada perubahan runtime aplikasi pada Phase 0.
