# 🎓 Portal Ujian CBT (Computer Based Test)

Sebuah platform sistem ujian berbasis web (CBT) yang dirancang secara modern, cepat, dan aman. Aplikasi ini dibangun dengan framework **Next.js 16 (App Router)**, styling modern menggunakan **Tailwind CSS v4**, dan manajemen database real-time tangguh dari **Supabase**.

Aplikasi ini didesain secara khusus untuk memenuhi berbagai kebutuhan evaluasi di institusi pendidikan dengan 3 aktor utama: **Admin**, **Guru**, dan **Siswa**.

---

## ✨ Fitur Unggulan

### 🛡️ Sistem Keamanan Lapis Ganda (Anti-Cheat & SEB)
- **Safe Exam Browser (SEB) Terintegrasi**: Konfigurasi ketat otomatis (*block task manager, right-click, dev tools, dll*) khusus untuk portal ini. Ujian hanya bisa ditutup menggunakan **Kode Keluar Sekali Pakai (One-Time Quit Code)** yang dikelola oleh Pengawas/Admin.
- **Kunci Layar Penuh (Fullscreen Lock)** (Akses Web Reguler): Jika tidak menggunakan SEB, ujian tetap mewajibkan mode layar penuh. Keluar dari layar penuh, menekan `Alt+Tab`, atau berpindah aplikasi akan membuat ujian otomatis terkunci.
- **Blokir Jalan Pintas (Shortcut Blocking)**: Fitur pelarangan untuk penggunaan tombol `Klik Kanan (Context Menu)`, `Copy-Paste`, `Print Screen`, `F12`, dan `Ctrl+Shift+I`.
- **PIN Pengawas**: Jika ujian terkunci karena indikasi kecurangan, hanya pengawas yang dapat membukanya kembali menggunakan Kode Pengawas (PIN).

### 🏦 Manajemen Bank Soal Terpusat
- **Bank Soal Universal**: Admin dapat mengunggah dan mengelola bank soal secara terpusat.
- **Kloning Cepat 1-Klik**: Guru tidak perlu mengetik soal dari awal. Cukup masuk ke menu Bank Soal, cari soal yang sesuai dengan mata pelajarannya, lalu klik "Gunakan Bank Ini" untuk langsung mengkloning soal tersebut ke kelasnya secara instan.

### 🤖 Generator & Import Soal Otomatis (AI-Ready)
Sistem mendukung unggahan soal massal dari berbagai macam format dokumen, di antaranya:
- **Dokumen Word (`.docx`)**
- **PDF**
- **Spreadsheet (`.csv`, `.xlsx`)**
Sistem *parser* akan otomatis membedah dokumen Anda dan mengekstrak pertanyaan serta opsi jawabannya langsung ke dalam basis data.

### 📝 Dukungan Berbagai Tipe Soal
Mendukung lebih dari sekadar Pilihan Ganda biasa:
1. **Pilihan Ganda Biasa** (Satu jawaban mutlak).
2. **Ganda Kompleks** (Lebih dari satu jawaban benar dengan sistem penilaian parsial/proporsional).
3. **Benar / Salah** (Menentukan validitas suatu pernyataan).
4. **Menjodohkan** (Mencocokkan pasangan blok kiri dan kanan).
5. **Isian Singkat** (Jawaban teks otomatis dengan koreksi *case-insensitive*).
6. **Essay / Uraian** (Pertanyaan terbuka dengan sistem koreksi manual oleh Guru).

### 🧰 Alat Bantu Ekstensi Soal (Smart Tools)
Fitur kalkulator dan Tabel Periodik mini (serta berbagai alat bantu lainnya) yang bisa ditampilkan pada lembar ujian siswa. Pengaturannya sangat canggih:
- Bisa diaktifkan untuk satu **sesi ujian penuh**.
- Bisa diaktifkan **hanya pada butir soal tertentu saja** (misal: kalkulator hanya muncul di soal Fisika nomor 10).

### 🌗 Desain Dinamis & Responsif
- **Dark Mode & Light Mode**: Tema visual yang akan menyesuaikan preferensi mata pengguna agar tidak cepat lelah (didukung oleh sistem variabel CSS pintar).
- **Responsive Layout**: Tampilan UI (antarmuka) dirancang sedemikian rupa agar tetap fungsional di berbagai ukuran layar monitor (hingga monitor lebar).

### 🔄 Sistem Autograde & Ujian Eksternal
- Nilai otomatis terekap ke dalam _Dashboard_ Guru segera setelah siswa menekan tombol "Kumpulkan".
- Dukungan untuk "Ujian Eksternal" (Membungkus link Google Forms, Microsoft Forms, atau Quizizz ke dalam *iframe* sembari tetap mempertahankan mode keamanan *Anti-Cheat Guard* Portal CBT).

---

## 🛠️ Stack Teknologi (Tech Stack)

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router + Turbopack)
- **Bahasa**: TypeScript
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Database & Auth**: [Supabase](https://supabase.com/) (PostgreSQL)
- **Parser Dokumen**: `mammoth` (.docx), `pdf-parse` (.pdf), `papaparse` (.csv), `xlsx` (.xlsx)
- **Validasi Data**: `zod`

---

## 🚀 Panduan Instalasi & Menjalankan Aplikasi

Ikuti langkah-langkah berikut untuk menjalankan aplikasi ini di komputer/server lokal Anda:

### 1. Kloning & Instalasi Repositori
Pastikan Anda sudah menginstal **Node.js** (Versi 20+).
```bash
# Clone atau masuk ke direktori proyek
cd portal-ujian

# Install seluruh modul/dependency
npm install
```

### 2. Konfigurasi Environment Variables
Sistem ini sangat bergantung pada **Supabase** untuk fungsi *Backend* (Database & Autentikasi). 
Buat *file* bernama `.env.local` di *root* direktori proyek, lalu masukkan kunci Supabase Anda:

```env
NEXT_PUBLIC_BASE_URL=https://ujiancbt.space
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT_ID].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=ey...
SUPABASE_SERVICE_ROLE_KEY=ey...
```
> Kunci-kunci di atas bisa Anda dapatkan di halaman `Project Settings -> API` pada dashboard Supabase Anda.

### 3. Migrasi Database Supabase (SQL)
Pastikan Anda mengeksekusi kerangka dasar *database* ini melalui **SQL Editor** yang ada di dashboard Supabase Anda:
- Eksekusi *script* relasi tabel (`users`, `exams`, `questions`, `options`, `exam_sessions`, dll).
- Eksekusi tipe ENUM khusus PostgreSQL seperti `exam_type` ('internal', 'external', 'bank').

### 4. Menjalankan Server (Development)
Setelah `.env.local` dan Database siap, jalankan aplikasi di mode *development*:
```bash
npm run dev
```
Buka browser Anda dan akses `http://localhost:3000`. 
Untuk melihat dashboard admin, Anda dapat *login* dengan akun Supabase yang telah di-*set* *role*-nya sebagai admin/guru.

---

## 🏗️ Struktur Direktori Utama

```text
src/
├── app/                  # App Router Next.js (Halaman-halaman web)
│   ├── (auth)/           # Halaman Login
│   ├── (student)/        # Halaman Ujian Siswa (Exam Shell)
│   ├── admin/            # Dashboard Super Admin
│   ├── teacher/          # Dashboard Guru (Manajemen Ujian Kelas)
│   └── actions/          # Kumpulan Server Actions (Penghubung ke Supabase Backend)
├── components/           # Komponen UI Reusable (React Components)
│   ├── exam/             # Komponen tabel dan form ujian
│   ├── layout/           # Wrapper tata letak (Sidebar, Header)
│   ├── question/         # Komponen Parser Import & Form Buat Soal
│   ├── student/          # Lembar kerja siswa & AntiCheat Guard
│   └── ui/               # Tombol, Alert, Badge, dll.
├── lib/                  # Fungsi utilitas pembantu (Supabase client, ekstensi)
└── types/                # Definisi Tipe TypeScript (Interfaces database)
```

---

## 🛡️ Catatan Keamanan Pengawas
Jika sewaktu-waktu siswa melanggar regulasi anti-curang dan layar terkunci, Anda dapat membukanya kembali menggunakan kode PIN pengawas bawaan aplikasi (Dapat disesuaikan oleh *Developer*):
- PIN Default 1: `123456`
- PIN Default 2: `admin123`

---

*Dibangun dengan sepenuh hati untuk memajukan integritas evaluasi pendidikan. 🚀*
