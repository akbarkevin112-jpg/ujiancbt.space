# Plan: Bungkus Portal Ujian CBT → Aplikasi Android (APK)

> **Status:** DISETUJUI, siap dieksekusi. Dibuat untuk dieksekusi oleh Fable 5 fase-per-fase.
> **Dibuat:** 2026-06-11
> **Sumber kebenaran web:** sudah live di `https://ujiancbt.space` (Next.js 16.2.6 + Supabase, di Vercel).

---

## 0. Keputusan & Ruang Lingkup (TERKUNCI)

| Keputusan | Pilihan | Alasan |
|---|---|---|
| **Pendekatan** | **Bungkus web jadi APK** (Capacitor, mode *remote URL*) | Web sudah matang & live. Bungkus = semua fitur langsung kebawa, 1 codebase, update web otomatis muncul di app tanpa rebuild APK. |
| **Untuk siapa** | **Admin + Guru** (companion pengelola) | Bikin/kelola ujian, monitor live, hasil, rapor, chat, langganan. **Siswa TETAP ujian via SEB di laptop** — model anti-cheat tidak diubah. |
| **Platform** | **Android saja (APK)** | Sesuai permintaan "apk". Paling cepat rilis (sideload / Play Store nanti). |

**Bukan termasuk plan ini:** siswa ujian di HP, iOS, redesign UI, ubah backend/anti-cheat. Web yang sudah jalan **tidak boleh dirusak**.

---

## 1. Keputusan Arsitektur + Alasannya

**Yang dipakai: Capacitor 7 dengan `server.url` menunjuk ke produksi.**
WebView native memuat `https://ujiancbt.space` langsung. App = shell native (ikon, splash, status bar, tombol back, push, unduhan) yang membungkus situs produksi.

**Kenapa bukan yang lain:**

- **TWA (Trusted Web Activity / Bubblewrap / PWABuilder)** — lebih ringan, tapi kontrol native minim (push notif & biometrik ribet, penanganan unduhan terbatas) dan butuh Digital Asset Links. **Capacitor menang** karena kita butuh penanganan **unduhan file (Excel/CSV/PDF)** yang rapi dan opsi push native. *(PWA-ifikasi di Fase 1 tetap membuat jalur TWA terbuka kalau suatu saat mau.)*
- **Rebuild native (React Native/Expo)** — UX terbaik tapi effort berbulan & duplikasi logika. Tidak sepadan untuk companion admin/guru.

**Konsekuensi penting (bagus):**
- Update konten/fitur web = `git push` ke `main` → Vercel deploy → **langsung muncul di app, TANPA rebuild/rilis APK ulang.**
- APK perlu di-rebuild **hanya** saat: ganti ikon/splash, tambah/ubah plugin native, naik versi, atau ubah perilaku shell.

**Konsekuensi (batasan):**
- Butuh internet (tidak ada mode offline penuh — wajar untuk dashboard pengelola).
- WebView = browser; beberapa hal harus ditangani manual (unduhan, link eksternal, tombol back) → itu isi Fase 3–4.

### Diagram

```
┌─────────────────────────── APK Android (Capacitor) ───────────────────────────┐
│  Shell native:  Splash · Ikon adaptif · Status bar · Tombol back · Push (FCM)  │
│                 · DownloadListener · Biometric lock (opsional)                  │
│                                                                                │
│   ┌──────────────────────── Android WebView ────────────────────────────┐     │
│   │   memuat  https://ujiancbt.space  (cookie Supabase = sesi login)     │     │
│   └──────────────────────────────────────────────────────────────────────┘    │
└────────────────────────────────────────────────────────────────────────────────┘
                    │  HTTPS (sama persis seperti browser biasa)
                    ▼
        ┌───────────────────────┐        ┌──────────────────────────┐
        │  Vercel (Next.js 16)  │ ─────▶ │  Supabase (DB/Auth/RT)   │
        │  SSR · Server Actions │        │  + Realtime (websocket)  │
        └───────────────────────┘        └──────────────────────────┘
```

**Backend sudah fullstack & jalan.** Satu-satunya tambahan backend di plan ini = endpoint **daftar FCM token + kirim push** (Fase 5, OPSIONAL). Selebihnya murni kerja native shell + sedikit kode web (PWA + helper unduhan).

---

## 2. Prasyarat Tooling (DISIAPKAN USER / verifikasi di awal)

> Fable 5: cek satu per satu sebelum mulai. Kalau ada yang belum, hentikan & minta user install.

| Alat | Kebutuhan | Verifikasi |
|---|---|---|
| **Node.js** | sudah ada (project jalan) | `node -v` |
| **JDK** | **JDK 21** (Capacitor 7). *Verifikasi versi terkini di docs Capacitor — Cap 6 = JDK 17.* | `java -version` |
| **Android Studio** | versi terbaru + **Android SDK** (API 35) + emulator atau HP fisik (USB debugging) | buka Android Studio → SDK Manager |
| **Gradle** | ikut Android Studio (gradlew) | otomatis |
| **(Opsional) Firebase** | project + `google-services.json` — hanya bila push notif (Fase 5) | console.firebase.google.com |
| **(Opsional) Keystore** | untuk APK rilis ber-tanda tangan (Fase 8) | dibuat di Fase 8 |

`ANDROID_HOME` / `JAVA_HOME` harus ter-set di env. Di Windows: set lewat *Environment Variables* atau `android/local.properties` (`sdk.dir=...`).

---

## 3. Identitas & Aset App

| Item | Nilai |
|---|---|
| **App ID (package)** | `space.ujiancbt.app` *(reverse-DNS dari ujiancbt.space)* |
| **Nama app** | `Ujian CBT` |
| **Warna brand** | aksen indigo/violet (samakan dgn `--gradient-brand`); background splash gelap mis. `#0B1020` |
| **Sumber ikon** | `public/logo-mark.png` → butuh master **1024×1024 px** (PNG transparan). Bila resolusi kurang, minta user / regenerasi. |
| **Splash** | logo di tengah, background brand |

Ikon & splash digenerate otomatis dari satu sumber pakai **`@capacitor/assets`** (hasil: ikon adaptif Android + splash + ikon PWA sekaligus).

---

# BAGIAN A — FONDASI APK (WAJIB)

Target Bagian A: **APK debug yang berfungsi penuh** untuk admin/guru (login, dashboard, monitor live realtime, dan unduh hasil/rapor jalan).

---

## Fase 0 — Prasyarat & sanity check
**Tujuan:** pastikan lingkungan siap sebelum nyentuh kode.

1. Verifikasi semua di tabel **§2** (Node, JDK, Android SDK, device/emulator).
2. Pastikan web jalan: `npm run dev` di `portal-ujian/` → buka `http://localhost:3000`, login admin sukses.
3. Catat: branch git bersih, kerja di branch baru `feat/android-apk` (jangan langsung di `main`).

**Definition of Done:** `java -version`, `node -v`, dan Android SDK terdeteksi; emulator/HP siap; branch baru dibuat.

---

## Fase 1 — PWA-ifikasi web (kode di `portal-ujian/`)
**Tujuan:** jadikan web installable PWA — bikin pembungkusan bersih + bonus "Add to Home Screen" dari browser.

> ⚠️ **Next.js 16 — WAJIB baca dulu** `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md` dan konvensi `icon`/`apple-icon` (per `AGENTS.md`). Pola di bawah adalah baseline App Router; sesuaikan bila docs Next 16 beda.

1. **Manifest** via konvensi file App Router — `src/app/manifest.ts`:
   ```ts
   import type { MetadataRoute } from "next";

   export default function manifest(): MetadataRoute.Manifest {
     return {
       name: "Ujian CBT — Portal Pengelola",
       short_name: "Ujian CBT",
       description: "Kelola ujian, pantau langsung, hasil & rapor — untuk admin & guru.",
       start_url: "/login",
       scope: "/",
       display: "standalone",
       orientation: "portrait",
       background_color: "#0B1020",
       theme_color: "#0B1020",
       icons: [
         { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
         { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
         { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
       ],
     };
   }
   ```
2. **Ikon PWA** di `public/icons/` (192, 512, maskable-512) — digenerate di Fase 3 oleh `@capacitor/assets`, atau manual sekarang dari `logo-mark.png`.
3. **Meta viewport & theme-color** di `src/app/layout.tsx` (`viewport` export Next 16):
   ```ts
   import type { Viewport } from "next";
   export const viewport: Viewport = {
     themeColor: [
       { media: "(prefers-color-scheme: light)", color: "#ffffff" },
       { media: "(prefers-color-scheme: dark)", color: "#0B1020" },
     ],
     width: "device-width",
     initialScale: 1,
     viewportFit: "cover",
   };
   ```
4. **(Opsional) Service worker** — *de-prioritaskan*. Karena pakai Capacitor (bukan TWA), SW tidak wajib. Kalau mau offline-shell, pakai **Serwist (`@serwist/next`)** — **cek kompatibilitas dgn Next 16 dulu**; bila ribet, lewati. **JANGAN** cache halaman ber-auth secara agresif (rusak SSR/Realtime).

**Definition of Done:** buka web di Chrome Android/desktop → Lighthouse → kategori PWA "installable" hijau; manifest ke-load di `/manifest.webmanifest`; web lama tetap normal (login, dashboard, monitor tidak rusak). `npm run build` + `npx tsc --noEmit` + lint hijau.

**Caveat:** ini satu-satunya fase yang mengubah repo web yang live. Commit terpisah, kecil, presentasional. Verifikasi tidak ada regresi.

---

## Fase 2 — Scaffold Capacitor (remote URL)
**Tujuan:** APK yang memuat situs produksi di WebView.

1. Install:
   ```bash
   npm i @capacitor/core @capacitor/cli @capacitor/android
   ```
2. Init (sekali):
   ```bash
   npx cap init "Ujian CBT" space.ujiancbt.app
   ```
3. Buat placeholder webDir (Capacitor butuh folder ada walau pakai remote URL):
   - Buat `capacitor-web/index.html` berisi halaman "Memuat Ujian CBT…" sederhana (hanya tampil bila remote gagal).
4. **`capacitor.config.ts`** (di root `portal-ujian/`):
   ```ts
   import type { CapacitorConfig } from "@capacitor/cli";

   const config: CapacitorConfig = {
     appId: "space.ujiancbt.app",
     appName: "Ujian CBT",
     webDir: "capacitor-web", // placeholder; runtime pakai server.url
     server: {
       url: "https://ujiancbt.space",
       cleartext: false,
       // Domain yang tetap DI DALAM app. Selain ini → buka browser sistem.
       allowNavigation: ["ujiancbt.space", "*.ujiancbt.space", "*.supabase.co"],
     },
     android: {
       backgroundColor: "#0B1020",
     },
   };
   export default config;
   ```
5. Tambah platform Android & sinkron:
   ```bash
   npx cap add android
   npx cap sync android
   ```
6. Jalankan:
   ```bash
   npx cap run android   # pilih emulator / HP
   ```

**Definition of Done:** app terbuka di emulator/HP → menampilkan situs produksi → **login admin email/password BERHASIL** (cookie sesi jalan di WebView) → dashboard, dan **monitor live realtime ter-update** (websocket Supabase jalan di WebView).

**Git:** `android/` dan `capacitor.config.ts` di-commit. Tambah ke `.gitignore`: `android/local.properties`, `android/.gradle/`, `android/app/build/`, `android/build/`, keystore (`*.keystore`, `*.jks`).

---

## Fase 3 — Polish shell native
**Tujuan:** rasa "aplikasi", bukan "browser dalam kotak".

1. **Ikon & splash** — generate dari master 1024²:
   ```bash
   npm i -D @capacitor/assets
   # taruh sumber di assets/icon.png (1024x1024) & assets/splash.png (2732x2732)
   npx @capacitor/assets generate --android
   ```
2. **Splash screen plugin:** `npm i @capacitor/splash-screen` → konfigurasi durasi/auto-hide; panggil hide setelah app siap.
3. **Status bar:** `npm i @capacitor/status-bar` → warna ikut tema (gelap/terang), tidak overlap konten (`viewportFit: cover` sudah di Fase 1).
4. **Tombol back Android:** `npm i @capacitor/app` → listener `backButton`: kalau WebView `canGoBack` → `window.history.back()`; kalau di root → dialog konfirmasi "Keluar aplikasi?". (Tambahkan listener via skrip kecil yang di-inject; lihat catatan "Skrip native-bridge" di bawah.)
5. **Link eksternal → browser sistem:** `npm i @capacitor/browser`. Link di luar `allowNavigation` harus buka di Custom Tab, bukan nyangkut di WebView. *(Capacitor default sudah melempar origin non-allow ke browser; verifikasi & tambah handler bila perlu.)*
6. **(Opsional) Keep-awake di layar Monitor live:** `npm i @capacitor-community/keep-awake` → aktifkan saat halaman monitor agar layar tidak tidur saat mengawasi ujian.

> **Skrip native-bridge:** karena web di-host remote (bukan di-bundle), kode yang butuh plugin Capacitor (back button, splash hide, deteksi native) sebaiknya ditambahkan sebagai **modul kecil di web** yang aktif **hanya bila `Capacitor.isNativePlatform()`** (mis. `src/lib/native/bridge.ts`, di-import di `layout.tsx`, no-op di browser biasa). Dengan begitu satu codebase web tetap aman di browser & di app.

**Definition of Done:** ikon app benar di launcher; splash muncul saat buka; status bar rapi; tombol back navigasi WebView & konfirmasi keluar di root; klik link eksternal (mis. ke GForm/iframe luar) buka di browser sistem.

---

## Fase 4 — Penanganan UNDUHAN FILE (paling kritis) ⚠️
**Tujuan:** admin/guru bisa unduh **Excel/CSV hasil ujian** & **PDF rapor** dari dalam app. **Ini gotcha utama** — WebView tidak mengunduh secara default.

Ada **dua jalur unduhan** di app ini, tangani keduanya:

**(a) Unduhan dari route server** (mis. `GET /api/rapor/export`, `/api/super-admin/export`) → URL `https://...`:
- Pasang **`DownloadListener`** di `MainActivity` Android → serahkan ke **Android `DownloadManager`** (simpan ke folder Downloads + notif sistem). Snippet (Kotlin, `android/app/src/main/java/space/ujiancbt/app/MainActivity.kt`):
  ```kotlin
  package space.ujiancbt.app

  import android.app.DownloadManager
  import android.content.Context
  import android.net.Uri
  import android.os.Bundle
  import android.os.Environment
  import android.webkit.CookieManager
  import android.webkit.URLUtil
  import android.webkit.WebView
  import android.widget.Toast
  import com.getcapacitor.BridgeActivity

  class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
      super.onCreate(savedInstanceState)
      val webView: WebView = bridge.webView
      webView.setDownloadListener { url, _, contentDisposition, mimeType, _ ->
        val req = DownloadManager.Request(Uri.parse(url))
        req.setMimeType(mimeType)
        // teruskan cookie sesi agar route ber-auth tetap terunduh
        CookieManager.getInstance().getCookie(url)?.let { req.addRequestHeader("cookie", it) }
        val name = URLUtil.guessFileName(url, contentDisposition, mimeType)
        req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
        req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
        (getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(req)
        Toast.makeText(applicationContext, "Mengunduh $name…", Toast.LENGTH_SHORT).show()
      }
    }
  }
  ```

**(b) Unduhan blob sisi-klien** (excel-service / papaparse bikin `Blob` + `a.download`) → URL `blob:` → **`DownloadListener` TIDAK terpanggil**. Dua opsi:
- **Opsi B1 (disarankan, paling rapi):** buat helper `src/lib/native/download.ts` yang aktif hanya di native:
  ```ts
  import { Capacitor } from "@capacitor/core";
  import { Filesystem, Directory } from "@capacitor/filesystem";
  import { Share } from "@capacitor/share";
  // panggil ini sbg ganti `a.download` saat Capacitor.isNativePlatform()
  export async function saveBlobNative(blob: Blob, filename: string) {
    const base64 = await blobToBase64(blob);
    const res = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
    await Share.share({ title: filename, url: res.uri }); // buka/simpan/bagikan
  }
  ```
  Lalu di **titik ekspor klien** (cari pemakaian `URL.createObjectURL` + `a.download`, mis. di `excel-service`/komponen hasil/rapor), bungkus: bila `Capacitor.isNativePlatform()` → `saveBlobNative`, else perilaku lama. Install `@capacitor/filesystem @capacitor/share`.
- **Opsi B2 (fallback termudah):** pindahkan ekspor klien yang bermasalah ke **route server** (sudah ada polanya: `api/rapor/export`, `api/super-admin/export`) sehingga semua unduhan lewat jalur (a) yang seragam. Pertimbangkan bila Opsi B1 terlalu ribet.

**Definition of Done (uji di HP nyata):**
- Ekspor **hasil ujian .xlsx** → file tersimpan & bisa dibuka.
- Ekspor **CSV** → tersimpan/terbuka.
- Ekspor **PDF rapor** (`/api/rapor/export`) → tersimpan & bisa dibuka.
- Tidak ada layar putih / unduhan "hilang".

**Catatan keamanan:** jalur (a) meneruskan cookie sesi ke DownloadManager — itu memang perlu agar route ber-auth (rapor/hasil) terunduh. Pastikan tidak bocor ke domain lain (URL selalu `ujiancbt.space`).

---

✅ **Akhir Bagian A = APK fungsional penuh** untuk admin/guru (debug build). Bisa langsung dipakai harian. Sisanya = enhancement & rilis resmi.

---

# BAGIAN B — ENHANCEMENT NATIVE (OPSIONAL, bisa ditunda)

## Fase 5 — Push Notification (FCM) — *butuh kerja backend*
**Tujuan:** notif HP saat ada pesan chat baru, pengajuan langganan, guru menunggu approval, atau essay perlu dikoreksi. Nyambung ke sistem `notifications` + `notify/notifyMany` yang sudah ada.

**Native:**
1. Firebase project → `google-services.json` ke `android/app/`.
2. `npm i @capacitor/push-notifications` → minta izin, daftar, dapat **FCM token**.

**Backend (tambahan baru):**
3. Tabel baru **additive + idempotent** (tampilkan SQL inline ke user untuk dijalankan di Supabase SQL Editor):
   ```sql
   create table if not exists public.push_tokens (
     id uuid primary key default gen_random_uuid(),
     user_id uuid not null references public.profiles(id) on delete cascade,
     token text not null,
     platform text not null default 'android',
     created_at timestamptz not null default now(),
     unique (user_id, token)
   );
   alter table public.push_tokens enable row level security;
   -- tulis hanya via service role (tanpa policy publik); atau policy own-row bila perlu klien.
   ```
4. Server action `registerPushToken(token)` (service role, simpan/upsert per user).
5. Saat `notify/notifyMany` dipanggil → **kirim FCM** (HTTP v1) ke token user terkait. Pakai `firebase-admin` (service account) atau FCM HTTP v1 + OAuth. Service account key disimpan di **env Vercel** (jangan commit).
6. Tap notif → deep-link ke halaman terkait (mis. `?chat=1`).

**Definition of Done:** kirim pesan chat dari akun lain → HP terima push → tap → buka widget chat. Token tersimpan di `push_tokens`. Defensif bila tabel belum ada.

**Caveat:** ini menambah env + tabel + secret. Bisa ditunda tanpa memblok rilis Bagian A/C.

---

## Fase 6 — Login biometrik (OPSIONAL polish)
`npm i @capacitor-community/biometric-auth` (atau setara) → "Buka dengan sidik jari". Sesi Supabase sudah persist di cookie WebView; biometrik = lapisan kunci di depan app, bukan ganti auth. **Definition of Done:** buka app → prompt biometrik → sukses → dashboard.

## Fase 7 — App Links / deep link (OPSIONAL)
Agar tautan `https://ujiancbt.space/...` membuka app. Host `/.well-known/assetlinks.json` (route/`public`) berisi SHA-256 fingerprint sertifikat rilis + intent-filter `autoVerify` di `AndroidManifest.xml`. **Definition of Done:** klik link ujiancbt.space dari WA/email → tawaran buka di app.

---

# BAGIAN C — RILIS & DISTRIBUSI

## Fase 8 — Build rilis ber-tanda tangan
**Tujuan:** APK (atau AAB) rilis yang ter-signed.

1. **Versi** di `android/app/build.gradle`: `versionCode` (naik tiap rilis) + `versionName` (mis. `"1.0.0"`).
2. **Keystore** (sekali, SIMPAN BAIK-BAIK — hilang = tak bisa update app):
   ```bash
   keytool -genkey -v -keystore ujiancbt-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ujiancbt
   ```
   Simpan di luar repo / secret. Set `signingConfigs` di `build.gradle` baca dari `android/keystore.properties` (gitignored).
3. **Build:**
   ```bash
   cd android
   ./gradlew assembleRelease   # → app/build/outputs/apk/release/app-release.apk
   # atau bundleRelease → .aab untuk Play Store
   ```
4. Uji APK rilis di HP bersih (uninstall debug dulu — beda signature).

**Definition of Done:** `app-release.apk` ter-signed, terpasang di HP, semua flow Bagian A jalan.

## Fase 9 — Distribusi
- **Sideload langsung (tercepat):** bagikan `app-release.apk` ke admin/guru sekolah (link/WA). HP perlu izinkan "Install dari sumber tak dikenal". Cocok untuk pemakaian internal sekolah **sekarang**.
- **Google Play (opsional, nanti):** butuh akun Play Console (\$25 sekali), upload **AAB**, listing (judul/deskripsi/screenshot), **kebijakan privasi** (pakai/lengkapi halaman legal yang ada), content rating, target API terbaru. Mulai dari **Internal testing track**.

## Fase 10 — Matriks QA (lakukan sebelum sebar luas)
Uji di **≥2 HP** (Android berbeda) + emulator:

- [ ] Login admin & guru (email/password) — sesi persist setelah app ditutup-buka.
- [ ] Dashboard, banner paket, "Perlu Tindakan".
- [ ] CRUD ujian (buat/edit/duplikat/nonaktif), generate token.
- [ ] **Monitor live** — realtime ter-update saat siswa (di laptop SEB) mengerjakan.
- [ ] LiveRankingBoard update.
- [ ] **Unduh** hasil .xlsx, .csv, **PDF rapor** — tersimpan & terbuka.
- [ ] Koreksi essay, rilis nilai.
- [ ] Chat realtime (kirim/terima/hapus pesan).
- [ ] Langganan / billing (lihat status, hubungi WA).
- [ ] Tombol back, link eksternal (iframe GForm) buka di browser sistem.
- [ ] Rotasi layar / HP kecil & besar — layout tidak rusak.
- [ ] Mode gelap/terang.
- [ ] Jaringan putus → pesan ramah, recover saat online lagi.
- [ ] (Bila Fase 5) push notif diterima & deep-link benar.

---

## 4. Gotchas khusus app ini (WAJIB diingat Fable 5)

1. **Auth = cookie WebView.** Karena `server.url` = domain asli, cookie/localStorage/sesi Supabase jalan persis seperti browser. **Tidak perlu** ubah konfigurasi Supabase Auth untuk email/password. Cookie WebView persisten → sesi bertahan antar buka-tutup app.
2. **Google OAuth di WebView DIBLOKIR Google** (`disallowed_useragent`). App ini utama email/password (Google OAuth masih "pending akun"). **Bila** nanti aktifkan login Google → harus lewat `@capacitor/browser` (Custom Tab) + deep-link balik, atau plugin native Google sign-in. Jangan andalkan OAuth di dalam WebView.
3. **Realtime aman** — websocket Supabase jalan normal di Android WebView (monitor & chat OK).
4. **Unduhan = kerja ekstra** (Fase 4). Jangan anggap "klik = terunduh".
5. **Next.js 16 ≠ Next yang kamu tahu** — baca `node_modules/next/dist/docs/` (per `AGENTS.md`) sebelum sentuh manifest/viewport/icon. Verifikasi pola di plan ini vs docs.
6. **SSR, bukan static export** — JANGAN coba `output: export` / bundle web ke dalam APK. Tetap remote URL.
7. **Jangan rusak web live.** Perubahan web (Fase 1, helper unduhan, native-bridge) harus **no-op di browser biasa** & lewat verifikasi build/tsc/lint. Web dan app berbagi satu codebase.
8. **Server Action bodySizeLimit 6MB** sudah di-set (`next.config.ts`) — relevan untuk impor soal; tetap pertahankan.

## 5. Model maintenance (penting buat user paham)

- **Update fitur/konten web** → `git push main` → Vercel → **otomatis muncul di app**, tanpa rebuild APK. Ini keunggulan utama pendekatan remote-URL.
- **Rebuild + sebar APK baru** hanya bila ubah: ikon/splash, plugin native, versi, perilaku shell (back/unduh/push).
- **Keystore = harta.** Hilang → tak bisa rilis update di Play Store. Backup aman.

## 6. Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Unduhan blob klien rewel di WebView | Opsi B1 (Filesystem+Share) atau fallback B2 (pindah ke route server) |
| Serwist/SW bentrok Next 16 | SW opsional — lewati; tidak wajib untuk Capacitor |
| Versi JDK/Capacitor berubah | Verifikasi di docs Capacitor saat eksekusi; jangan hardcode asumsi |
| Web live rusak gara-gara perubahan PWA | Branch terpisah, build+tsc+lint+uji manual sebelum merge |
| Google OAuth gagal di app | Tetap email/password; bila perlu Google → Custom Tab |

## 7. Catatan untuk Fable 5 (cara eksekusi)

- Kerja di branch `feat/android-apk`. **Commit per fase** (message Indonesia, `Co-Authored-By: Claude Opus 4.8`). Web yang live auto-deploy dari `main` — hati-hati, jangan dorong perubahan setengah jadi ke `main`.
- **Migrasi DB (Fase 5 saja):** tampilkan SQL **inline lengkap** di chat untuk user jalankan di Supabase SQL Editor (preferensi user), additive + idempotent, defensif. Jangan destruktif.
- Setiap fase punya **Definition of Done** — verifikasi nyata di emulator/HP, jangan diasumsikan.
- Urutan: **Bagian A wajib & berurutan (0→4)**. Bagian B opsional (boleh skip/ tunda). Bagian C saat siap rilis.
- Kalau prasyarat (§2) belum ada di mesin user → **stop & minta install**, jangan dipaksa.
- Ikuti preferensi user: tidak over-engineer, paripurna sampai akar, tidak merusak yang sudah jalan.

---

### Ringkas jalur tercepat ke "APK di tangan"
**Fase 0 → 1 → 2 → 3 → 4 → 8 → 9.** (Lewati 5/6/7 dulu.) Itu sudah menghasilkan APK admin/guru fungsional yang bisa disebar ke sekolah. Push notif & biometrik nyusul kapan saja.
