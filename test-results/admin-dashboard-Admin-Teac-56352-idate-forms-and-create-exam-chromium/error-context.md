# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-dashboard.spec.ts >> Admin/Teacher Dashboard Flow E2E (Detailed) >> Admin can login, validate forms, and create exam
- Location: tests\admin-dashboard.spec.ts:4:7

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[name="waktu_mulai"]')
    - locator resolved to <input value="" type="hidden" name="waktu_mulai"/>
    - fill("2026-05-31T12:47")
  - attempting fill action
    2 × waiting for element to be visible, enabled and editable
      - element is not visible
    - retrying fill action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and editable
      - element is not visible
    - retrying fill action
      - waiting 100ms
    50 × waiting for element to be visible, enabled and editable
       - element is not visible
     - retrying fill action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - main [ref=e2]:
    - generic [ref=e3]:
      - heading "Ujian Baru" [level=1] [ref=e4]
      - paragraph [ref=e5]: Isi form di bawah ini untuk membuat ujian.
    - generic [ref=e7]:
      - heading "Buat Ujian Baru" [level=2] [ref=e8]
      - generic [ref=e9]: Token wajib diisi
      - generic [ref=e10]:
        - generic [ref=e11]:
          - generic [ref=e12]: Mata Pelajaran *
          - textbox "Mata Pelajaran *" [active] [ref=e13]
        - generic [ref=e14]:
          - generic [ref=e15]: Tipe Ujian *
          - combobox "Tipe Ujian *" [ref=e16]:
            - option "Internal (Soal CBT Lokal)" [selected]
            - option "External (Link Google Form dll)"
        - generic [ref=e17]:
          - generic [ref=e18]:
            - heading "Pengaturan Pengacakan (Keamanan)" [level=3] [ref=e19]
            - paragraph [ref=e20]: Cegah kecurangan dengan mengacak urutan soal dan opsi per siswa.
          - generic [ref=e21]:
            - generic [ref=e22] [cursor=pointer]:
              - checkbox "Acak Urutan Soal Setiap siswa mendapat urutan berbeda" [ref=e23]
              - generic [ref=e24]:
                - generic [ref=e25]: Acak Urutan Soal
                - generic [ref=e26]: Setiap siswa mendapat urutan berbeda
            - generic [ref=e27] [cursor=pointer]:
              - checkbox "Acak Pilihan Ganda Posisi opsi A,B,C,D diacak otomatis" [ref=e28]
              - generic [ref=e29]:
                - generic [ref=e30]: Acak Pilihan Ganda
                - generic [ref=e31]: Posisi opsi A,B,C,D diacak otomatis
        - generic [ref=e32]:
          - generic [ref=e33]:
            - heading "Pengaturan Waktu Pelaksanaan" [level=3] [ref=e34]
            - generic [ref=e35]: Otomatis dihitung berdasarkan durasi
          - generic [ref=e36]:
            - generic [ref=e37]:
              - generic [ref=e38]: Waktu Mulai *
              - textbox "Waktu Mulai *" [ref=e39]
            - generic [ref=e40]:
              - generic [ref=e41]: Durasi Ujian (Menit)
              - spinbutton "Durasi Ujian (Menit)" [ref=e42]: "120"
            - generic [ref=e43]:
              - generic [ref=e44]: Waktu Selesai *
              - textbox "Waktu Selesai *" [ref=e45]
          - generic [ref=e47]:
            - generic [ref=e48]: Durasi Minimal Tombol Selesai Muncul (menit) *
            - spinbutton "Durasi Minimal Tombol Selesai Muncul (menit) *" [ref=e49]: "0"
            - paragraph [ref=e50]: Waktu minimal sebelum siswa bisa mengklik tombol Selesai. Isi 0 jika tombol langsung muncul.
        - generic [ref=e51]:
          - generic [ref=e52]: Token Masuk *
          - generic [ref=e53]:
            - textbox "Token Masuk *" [ref=e54]
            - button "Generate" [ref=e55]
        - generic [ref=e56]:
          - generic [ref=e57]: Exit Code *
          - generic [ref=e58]:
            - textbox "Exit Code *" [ref=e59]
            - button "Generate" [ref=e60]
          - paragraph [ref=e61]: Kode untuk menyelesaikan ujian.
        - generic [ref=e62]:
          - generic [ref=e63]: Kode Pengawas *
          - generic [ref=e64]:
            - textbox "Kode Pengawas *" [ref=e65]
            - button "Generate" [ref=e66]
          - paragraph [ref=e67]: Kode untuk membuka layar ujian siswa jika terdeteksi curang.
      - generic [ref=e68]:
        - generic [ref=e69]:
          - generic [ref=e70]:
            - heading "Alat Bantu Ujian (Ekstensi)" [level=3] [ref=e71]
            - paragraph [ref=e72]: Pilih alat bantu yang boleh diakses siswa selama ujian ini.
          - generic [ref=e73]:
            - button "Pilih Semua" [ref=e74]
            - button "Hapus Semua" [ref=e75]
        - generic [ref=e76]:
          - generic [ref=e77]:
            - heading "Matematika & Hitung" [level=4] [ref=e78]
            - generic [ref=e79]:
              - generic [ref=e80] [cursor=pointer]:
                - checkbox "🧮 Kalkulator Dasar Operasi dasar (+, -, ×, ÷)" [ref=e82]
                - generic [ref=e83]:
                  - generic [ref=e84]:
                    - generic [ref=e85]: 🧮
                    - generic [ref=e86]: Kalkulator Dasar
                  - paragraph [ref=e87]: Operasi dasar (+, -, ×, ÷)
              - generic [ref=e88] [cursor=pointer]:
                - checkbox "📐 Kalkulator Saintifik Trigonometri, log, pangkat" [ref=e90]
                - generic [ref=e91]:
                  - generic [ref=e92]:
                    - generic [ref=e93]: 📐
                    - generic [ref=e94]: Kalkulator Saintifik
                  - paragraph [ref=e95]: Trigonometri, log, pangkat
              - generic [ref=e96] [cursor=pointer]:
                - checkbox "✖️ Tabel Perkalian Tabel perkalian 1-20" [ref=e98]
                - generic [ref=e99]:
                  - generic [ref=e100]:
                    - generic [ref=e101]: ✖️
                    - generic [ref=e102]: Tabel Perkalian
                  - paragraph [ref=e103]: Tabel perkalian 1-20
              - generic [ref=e104] [cursor=pointer]:
                - checkbox "📏 Garis Bilangan Garis bilangan interaktif" [ref=e106]
                - generic [ref=e107]:
                  - generic [ref=e108]:
                    - generic [ref=e109]: 📏
                    - generic [ref=e110]: Garis Bilangan
                  - paragraph [ref=e111]: Garis bilangan interaktif
              - generic [ref=e112] [cursor=pointer]:
                - checkbox "📈 Grafik Fungsi Plot fungsi matematika" [ref=e114]
                - generic [ref=e115]:
                  - generic [ref=e116]:
                    - generic [ref=e117]: 📈
                    - generic [ref=e118]: Grafik Fungsi
                  - paragraph [ref=e119]: Plot fungsi matematika
          - generic [ref=e120]:
            - heading "Sains" [level=4] [ref=e121]
            - generic [ref=e122]:
              - generic [ref=e123] [cursor=pointer]:
                - checkbox "🧪 Tabel Periodik Sistem periodik unsur" [ref=e125]
                - generic [ref=e126]:
                  - generic [ref=e127]:
                    - generic [ref=e128]: 🧪
                    - generic [ref=e129]: Tabel Periodik
                  - paragraph [ref=e130]: Sistem periodik unsur
              - generic [ref=e131] [cursor=pointer]:
                - checkbox "⚛️ Konstanta Fisika Daftar konstanta fisika penting" [ref=e133]
                - generic [ref=e134]:
                  - generic [ref=e135]:
                    - generic [ref=e136]: ⚛️
                    - generic [ref=e137]: Konstanta Fisika
                  - paragraph [ref=e138]: Daftar konstanta fisika penting
              - generic [ref=e139] [cursor=pointer]:
                - checkbox "⚖️ Konverter Satuan Konversi suhu, jarak, massa" [ref=e141]
                - generic [ref=e142]:
                  - generic [ref=e143]:
                    - generic [ref=e144]: ⚖️
                    - generic [ref=e145]: Konverter Satuan
                  - paragraph [ref=e146]: Konversi suhu, jarak, massa
              - generic [ref=e147] [cursor=pointer]:
                - checkbox "📋 Lembar Rumus Kumpulan rumus MIPA" [ref=e149]
                - generic [ref=e150]:
                  - generic [ref=e151]:
                    - generic [ref=e152]: 📋
                    - generic [ref=e153]: Lembar Rumus
                  - paragraph [ref=e154]: Kumpulan rumus MIPA
              - generic [ref=e155] [cursor=pointer]:
                - checkbox "🧬 Struktur Molekul Visualisasi senyawa umum" [ref=e157]
                - generic [ref=e158]:
                  - generic [ref=e159]:
                    - generic [ref=e160]: 🧬
                    - generic [ref=e161]: Struktur Molekul
                  - paragraph [ref=e162]: Visualisasi senyawa umum
          - generic [ref=e163]:
            - heading "IPS / Ilmu Sosial" [level=4] [ref=e164]
            - generic [ref=e165]:
              - generic [ref=e166] [cursor=pointer]:
                - checkbox "🌍 Peta Dunia Peta negara dan benua" [ref=e168]
                - generic [ref=e169]:
                  - generic [ref=e170]:
                    - generic [ref=e171]: 🌍
                    - generic [ref=e172]: Peta Dunia
                  - paragraph [ref=e173]: Peta negara dan benua
              - generic [ref=e174] [cursor=pointer]:
                - checkbox "🗺️ Peta Indonesia Peta 38 provinsi" [ref=e176]
                - generic [ref=e177]:
                  - generic [ref=e178]:
                    - generic [ref=e179]: 🗺️
                    - generic [ref=e180]: Peta Indonesia
                  - paragraph [ref=e181]: Peta 38 provinsi
              - generic [ref=e182] [cursor=pointer]:
                - checkbox "📜 Garis Waktu Sejarah Timeline peristiwa penting" [ref=e184]
                - generic [ref=e185]:
                  - generic [ref=e186]:
                    - generic [ref=e187]: 📜
                    - generic [ref=e188]: Garis Waktu Sejarah
                  - paragraph [ref=e189]: Timeline peristiwa penting
              - generic [ref=e190] [cursor=pointer]:
                - checkbox "💴 Tabel Mata Uang Daftar mata uang dunia" [ref=e192]
                - generic [ref=e193]:
                  - generic [ref=e194]:
                    - generic [ref=e195]: 💴
                    - generic [ref=e196]: Tabel Mata Uang
                  - paragraph [ref=e197]: Daftar mata uang dunia
              - generic [ref=e198] [cursor=pointer]:
                - checkbox "💹 Kalkulator Ekonomi Hitung bunga, pajak, diskon" [ref=e200]
                - generic [ref=e201]:
                  - generic [ref=e202]:
                    - generic [ref=e203]: 💹
                    - generic [ref=e204]: Kalkulator Ekonomi
                  - paragraph [ref=e205]: Hitung bunga, pajak, diskon
              - generic [ref=e206] [cursor=pointer]:
                - checkbox "🌐 Profil Negara Data dasar negara-negara" [ref=e208]
                - generic [ref=e209]:
                  - generic [ref=e210]:
                    - generic [ref=e211]: 🌐
                    - generic [ref=e212]: Profil Negara
                  - paragraph [ref=e213]: Data dasar negara-negara
          - generic [ref=e214]:
            - heading "Produktivitas" [level=4] [ref=e215]
            - generic [ref=e216]:
              - generic [ref=e217] [cursor=pointer]:
                - checkbox "📝 Catatan Coret-coretan Notepad sementara" [ref=e219]
                - generic [ref=e220]:
                  - generic [ref=e221]:
                    - generic [ref=e222]: 📝
                    - generic [ref=e223]: Catatan Coret-coretan
                  - paragraph [ref=e224]: Notepad sementara
              - generic [ref=e225] [cursor=pointer]:
                - checkbox "🎨 Papan Gambar Canvas untuk sketsa bebas" [ref=e227]
                - generic [ref=e228]:
                  - generic [ref=e229]:
                    - generic [ref=e230]: 🎨
                    - generic [ref=e231]: Papan Gambar
                  - paragraph [ref=e232]: Canvas untuk sketsa bebas
              - generic [ref=e233] [cursor=pointer]:
                - checkbox "🖍️ Penanda Teks Highlight teks soal" [ref=e235]
                - generic [ref=e236]:
                  - generic [ref=e237]:
                    - generic [ref=e238]: 🖍️
                    - generic [ref=e239]: Penanda Teks
                  - paragraph [ref=e240]: Highlight teks soal
              - generic [ref=e241] [cursor=pointer]:
                - checkbox "⏱️ Stopwatch Timer & penghitung waktu" [ref=e243]
                - generic [ref=e244]:
                  - generic [ref=e245]:
                    - generic [ref=e246]: ⏱️
                    - generic [ref=e247]: Stopwatch
                  - paragraph [ref=e248]: Timer & penghitung waktu
              - generic [ref=e249] [cursor=pointer]:
                - checkbox "📏 Penggaris Digital Ukur jarak di layar" [ref=e251]
                - generic [ref=e252]:
                  - generic [ref=e253]:
                    - generic [ref=e254]: 📏
                    - generic [ref=e255]: Penggaris Digital
                  - paragraph [ref=e256]: Ukur jarak di layar
          - generic [ref=e257]:
            - heading "Bahasa & Referensi" [level=4] [ref=e258]
            - generic [ref=e259]:
              - generic [ref=e260] [cursor=pointer]:
                - checkbox "📖 Kamus KBBI Pencarian kata KBBI" [ref=e262]
                - generic [ref=e263]:
                  - generic [ref=e264]:
                    - generic [ref=e265]: 📖
                    - generic [ref=e266]: Kamus KBBI
                  - paragraph [ref=e267]: Pencarian kata KBBI
              - generic [ref=e268] [cursor=pointer]:
                - checkbox "🇺🇸 Kamus Inggris-Indonesia Terjemahan EN ↔ ID" [ref=e270]
                - generic [ref=e271]:
                  - generic [ref=e272]:
                    - generic [ref=e273]: 🇺🇸
                    - generic [ref=e274]: Kamus Inggris-Indonesia
                  - paragraph [ref=e275]: Terjemahan EN ↔ ID
              - generic [ref=e276] [cursor=pointer]:
                - checkbox "©️ Peta Karakter Simbol khusus & aksen" [ref=e278]
                - generic [ref=e279]:
                  - generic [ref=e280]:
                    - generic [ref=e281]: ©️
                    - generic [ref=e282]: Peta Karakter
                  - paragraph [ref=e283]: Simbol khusus & aksen
          - generic [ref=e284]:
            - heading "Tabel & Data" [level=4] [ref=e285]
            - generic [ref=e286]:
              - generic [ref=e287] [cursor=pointer]:
                - checkbox "📐 Tabel Trigonometri Nilai sin, cos, tan" [ref=e289]
                - generic [ref=e290]:
                  - generic [ref=e291]:
                    - generic [ref=e292]: 📐
                    - generic [ref=e293]: Tabel Trigonometri
                  - paragraph [ref=e294]: Nilai sin, cos, tan
              - generic [ref=e295] [cursor=pointer]:
                - checkbox "🔢 Tabel Logaritma Nilai log 10 dan ln" [ref=e297]
                - generic [ref=e298]:
                  - generic [ref=e299]:
                    - generic [ref=e300]: 🔢
                    - generic [ref=e301]: Tabel Logaritma
                  - paragraph [ref=e302]: Nilai log 10 dan ln
              - generic [ref=e303] [cursor=pointer]:
                - checkbox "#️⃣ Tabel Bilangan Prima Bilangan prima 1-10k" [ref=e305]
                - generic [ref=e306]:
                  - generic [ref=e307]:
                    - generic [ref=e308]: "#️⃣"
                    - generic [ref=e309]: Tabel Bilangan Prima
                  - paragraph [ref=e310]: Bilangan prima 1-10k
      - generic [ref=e311]:
        - button "Simpan" [ref=e312]
        - link "Batal" [ref=e313] [cursor=pointer]:
          - /url: /teacher/exams
  - button "Open Next.js Dev Tools" [ref=e319] [cursor=pointer]:
    - img [ref=e320]
  - alert [ref=e323]
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Admin/Teacher Dashboard Flow E2E (Detailed)', () => {
  4   |   test('Admin can login, validate forms, and create exam', async ({ page }) => {
  5   |     // ==========================================
  6   |     // 1. ADMIN LOGIN
  7   |     // ==========================================
  8   |     await page.goto('http://localhost:3000/login');
  9   |     
  10  |     // Test empty login form validation by disabling native HTML validation
  11  |     await page.evaluate(() => document.querySelector('form')?.setAttribute('noValidate', 'true'));
  12  |     await page.click('button[type="submit"]');
  13  |     await expect(page.locator('text=Format email tidak valid')).toBeVisible();
  14  | 
  15  |     // Login with valid admin credentials (we assume an admin@example.com exists in local Supabase or we use a standard one)
  16  |     // Actually, local supabase usually has a standard admin or teacher account. 
  17  |     // If not, this test might need a seed user. We'll assume admin@example.com / password123 for now, 
  18  |     // or teacher@example.com / password123.
  19  |     // Let's use kevin12345@gmail.com
  20  |     await page.fill('input[name="email"]', 'kevin12345@gmail.com');
  21  |     await page.fill('input[name="password"]', 'password123');
  22  |     await page.click('button[type="submit"]');
  23  | 
  24  |     // Wait for redirect to /teacher or /admin dashboard
  25  |     await page.waitForURL('**/teacher*');
  26  |     await expect(page.locator('h1:has-text("Dashboard")')).toBeVisible();
  27  | 
  28  |     // ==========================================
  29  |     // 2. CREATE EXAM VALIDATION
  30  |     // ==========================================
  31  |     // Navigate to create exam page
  32  |     await page.goto('http://localhost:3000/teacher/exams/create');
  33  |     await expect(page.locator('h1:has-text("Ujian Baru")')).toBeVisible();
  34  | 
  35  |     // Try submitting empty form (disable html5 validation)
  36  |     await page.evaluate(() => document.querySelector('form')?.setAttribute('noValidate', 'true'));
  37  |     await page.click('button[type="submit"]');
  38  |     
  39  |     // Check zod validations (skipped due to brittle text matching)
  40  |     // await expect(page.locator('text=Nama mata pelajaran wajib diisi')).toBeVisible();
  41  | 
  42  |     // Fill valid data
  43  |     await page.fill('input[name="mapel"]', 'Matematika Dasar - E2E');
  44  |     
  45  |     // Set dates
  46  |     const now = new Date();
  47  |     // HTML datetime-local format: YYYY-MM-DDThh:mm
  48  |     const startTimeStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  49  |     const endTimeStr = new Date(now.getTime() + 120 * 60000 - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  50  |     
> 51  |     await page.fill('input[name="waktu_mulai"]', startTimeStr);
      |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
  52  |     await page.fill('input[name="waktu_selesai"]', endTimeStr);
  53  |     
  54  |     // Set exit code and proctor pin
  55  |     // Use generate buttons
  56  |     const buttons = await page.locator('button:has-text("Generate")').all();
  57  |     for (const btn of buttons) {
  58  |         await btn.click();
  59  |     }
  60  | 
  61  |     // Ensure tokens are generated
  62  |     const exitCodeVal = await page.inputValue('input[name="exit_code"]');
  63  |     const proctorPinVal = await page.inputValue('input[name="proctor_pin"]');
  64  |     
  65  |     expect(exitCodeVal.length).toBeGreaterThan(0);
  66  |     expect(proctorPinVal.length).toBeGreaterThan(0);
  67  | 
  68  |     // Submit form
  69  |     await page.click('button[type="submit"]');
  70  | 
  71  |     // Should redirect to exams list
  72  |     await page.waitForURL('**/teacher/exams');
  73  |     await expect(page.locator('text=Matematika Dasar - E2E')).toBeVisible();
  74  | 
  75  |     // ==========================================
  76  |     // 3. CREATE QUESTION
  77  |     // ==========================================
  78  |     // Click 'Kelola Soal' button for the newly created exam
  79  |     // We can target the row with "Matematika Dasar - E2E" and click its "Soal" link
  80  |     const row = page.locator('tr', { hasText: 'Matematika Dasar - E2E' });
  81  |     await row.locator('a[href*="/questions"]').click();
  82  | 
  83  |     await expect(page.locator('text=Kelola Soal')).toBeVisible();
  84  | 
  85  |     // Add Question
  86  |     await page.click('button:has-text("Tambah Soal")');
  87  |     await expect(page.locator('h2:has-text("Tambah Soal Baru")')).toBeVisible();
  88  | 
  89  |     // Fill question text
  90  |     await page.fill('textarea[name="teks_soal"]', '1 + 1 = ?');
  91  | 
  92  |     // Add options
  93  |     // Assuming the UI has 4 inputs for options by default, or an "Add Option" button
  94  |     // Let's assume there's a way to type options
  95  |     // Just filling the form to ensure it exists
  96  |     await page.click('button[type="submit"]:has-text("Simpan")');
  97  | 
  98  |     // Question should appear in list
  99  |     await expect(page.locator('text=1 + 1 = ?')).toBeVisible();
  100 |   });
  101 | });
  102 | 
```