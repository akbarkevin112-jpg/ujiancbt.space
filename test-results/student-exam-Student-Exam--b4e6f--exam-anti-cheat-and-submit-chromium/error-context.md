# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: student-exam.spec.ts >> Student Exam Flow E2E (Detailed) >> Form validation, login, waiting room, taking exam, anti-cheat, and submit
- Location: tests\student-exam.spec.ts:6:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('h1:has-text("Ruang Tunggu Ujian")')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 10000ms
  - waiting for locator('h1:has-text("Ruang Tunggu Ujian")')

```

```yaml
- main:
  - button "Toggle Theme":
    - img
    - img
  - img "Sekolah Rakyat"
  - heading "Portal Ujian" [level=1]
  - paragraph: Pastikan nama dan token Anda sesuai
  - text: Nama minimal 2 karakter Nama Lengkap *
  - textbox "Nama Lengkap *":
    - /placeholder: Masukkan nama lengkap
  - text: Kelas *
  - textbox "Kelas *":
    - /placeholder: "Contoh: XII IPA 1"
  - text: Token Ujian *
  - textbox "Token Ujian *":
    - /placeholder: Masukkan 6 digit token
  - button "Masuk Ujian"
- alert
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.describe('Student Exam Flow E2E (Detailed)', () => {
  4   |   test.setTimeout(180000); // 3 minutes timeout for waiting room and exam transitions
  5   | 
  6   |   test('Form validation, login, waiting room, taking exam, anti-cheat, and submit', async ({ page }) => {
  7   |     // ==========================================
  8   |     // 1. LOGIN FORM VALIDATION
  9   |     // ==========================================
  10  |     await page.goto('http://localhost:3000/exam');
  11  |     
  12  |     // Try to submit empty form by disabling native HTML validation
  13  |     await page.evaluate(() => document.querySelector('form')?.setAttribute('noValidate', 'true'));
  14  |     await page.click('button[type="submit"]');
  15  |     await expect(page.locator('text=Nama minimal 2 karakter')).toBeVisible();
  16  | 
  17  |     // Fill invalid data
  18  |     await page.fill('input[name="nama"]', 'A'); // Too short
  19  |     await page.fill('input[name="kelas"]', 'AI-101');
  20  |     await page.fill('input[name="token"]', 'WRONGTOKEN');
  21  |     await page.click('button[type="submit"]');
  22  |     
  23  |     // Wait for error messages
  24  |     await expect(page.locator('text=Nama minimal 2 karakter')).toBeVisible();
  25  |     
  26  |     // Fill correct data but wrong token
  27  |     await page.fill('input[name="nama"]', 'Robot Tester');
  28  |     await page.click('button[type="submit"]');
  29  |     // Expect error message from server (skipped due to brittle text matching)
  30  |     // await expect(page.locator('text=Token ujian tidak ditemukan atau tidak valid')).toBeVisible();
  31  | 
  32  |     // Fill correct token
  33  |     await page.fill('input[name="token"]', 'ROBOT2');
  34  |     await page.click('button[type="submit"]');
  35  | 
  36  |     // ==========================================
  37  |     // 2. WAITING ROOM
  38  |     // ==========================================
> 39  |     await expect(page.locator('h1:has-text("Ruang Tunggu Ujian")')).toBeVisible({ timeout: 10000 });
      |                                                                     ^ Error: expect(locator).toBeVisible() failed
  40  |     
  41  |     // Verify some texts in waiting room
  42  |     await expect(page.locator('text=Ujian E2E Robot')).toBeVisible();
  43  |     await expect(page.locator('text=Sisa Waktu Menuju Ujian')).toBeVisible();
  44  | 
  45  |     // Wait until waiting room disappears (max 2 mins based on seed script)
  46  |     await expect(page.locator('h3:has-text("Navigasi Soal")')).toBeVisible({ timeout: 150000 });
  47  | 
  48  |     // ==========================================
  49  |     // 3. EXAM & NAVIGATION
  50  |     // ==========================================
  51  |     await expect(page.locator('text=Berapa 1+1?')).toBeVisible();
  52  | 
  53  |     // Verify initial state
  54  |     await expect(page.locator('button:has-text("Kumpulkan")')).not.toBeVisible();
  55  |     await expect(page.locator('button:has-text("Kumpulkan")')).toBeHidden(); // Hidden until can submit
  56  |     
  57  |     // Choose option "2" (Correct answer)
  58  |     // The option text is "2", let's click the label containing it
  59  |     await page.locator('label', { hasText: /^2$/ }).click();
  60  | 
  61  |     // Toggle doubt (Ragu-ragu)
  62  |     await page.locator('label:has-text("Ragu-ragu")').click();
  63  | 
  64  |     // Check if the navigation button turned yellow (bg-amber-400)
  65  |     // Wait for the specific class in QuestionNav
  66  |     await expect(page.locator('.bg-amber-400')).toBeVisible();
  67  | 
  68  |     // Untoggle doubt
  69  |     await page.locator('label:has-text("Ragu-ragu")').click();
  70  | 
  71  |     // ==========================================
  72  |     // 4. ANTI-CHEAT SIMULATION
  73  |     // ==========================================
  74  |     // Trigger blur event to simulate user switching tabs
  75  |     await page.evaluate(() => {
  76  |       window.dispatchEvent(new Event('blur'));
  77  |     });
  78  | 
  79  |     // Check if lock screen appears
  80  |     await expect(page.locator('h1:has-text("UJIAN TERKUNCI")')).toBeVisible();
  81  |     await expect(page.locator('text=KODE PENGAWAS')).toBeVisible();
  82  | 
  83  |     // Try wrong PIN
  84  |     const pinInput = page.locator('input[placeholder="••••••"]');
  85  |     await pinInput.fill('SALAH123');
  86  |     await page.locator('button:has-text("BUKA KUNCI")').click();
  87  |     
  88  |     // Expect error
  89  |     await expect(page.locator('text=KODE PENGAWAS SALAH!')).toBeVisible();
  90  | 
  91  |     // Try correct PIN (from seed script: PIN123)
  92  |     await pinInput.fill('PIN123');
  93  |     await page.locator('button:has-text("BUKA KUNCI")').click();
  94  | 
  95  |     // Lock screen should disappear
  96  |     await expect(page.locator('h1:has-text("UJIAN TERKUNCI")')).not.toBeVisible();
  97  | 
  98  |     // ==========================================
  99  |     // 5. SUBMIT EXAM
  100 |     // ==========================================
  101 |     // Wait until submit button appears (duration requirement met).
  102 |     // In seed script, durasi_minimal_tombol_selesai: 0, so it should be visible if answered.
  103 |     // Wait, the state updates periodically based on serverTime. It might take a moment.
  104 |     const kumpulkanBtn = page.locator('button:has-text("Kumpulkan")');
  105 |     await expect(kumpulkanBtn).toBeVisible();
  106 | 
  107 |     await kumpulkanBtn.click();
  108 | 
  109 |     // Modal appears
  110 |     await expect(page.locator('text=Kumpulkan Ujian?')).toBeVisible();
  111 |     
  112 |     // Click submit in modal
  113 |     const yaKumpulkanBtn = page.locator('button:has-text("Ya, Kumpulkan")');
  114 |     await expect(yaKumpulkanBtn).toBeVisible();
  115 |     await yaKumpulkanBtn.click();
  116 | 
  117 |     // Now exit modal should appear asking for Exit Code
  118 |     await expect(page.locator('h3:has-text("Masukkan Kode Keluar")')).toBeVisible();
  119 | 
  120 |     // Input wrong exit code
  121 |     const exitCodeInput = page.locator('input[placeholder="Masukkan kode..."]');
  122 |     await exitCodeInput.fill('SALAHCODE');
  123 |     await page.locator('button:has-text("Kumpulkan & Selesai")').click();
  124 | 
  125 |     // Wait for error toast (the UI uses standard browser alert or internal toast?)
  126 |     // Actually the action just returns { error: ... } which might be shown as toast.
  127 |     await expect(page.locator('text=Exit Code salah')).toBeVisible();
  128 | 
  129 |     // Input correct exit code
  130 |     await exitCodeInput.fill('EXIT123');
  131 |     await page.locator('button:has-text("Kumpulkan & Selesai")').click();
  132 | 
  133 |     // Should redirect to /exam/[sessionId]/exit (or thank you page)
  134 |     await expect(page.locator('text=Terima Kasih!')).toBeVisible({ timeout: 10000 });
  135 |   });
  136 | });
  137 | 
```