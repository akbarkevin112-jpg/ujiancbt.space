/**
 * Daftar video panduan di YouTube, channel ujiancbt.space (@ujiancbtspace).
 * Satu sumber untuk halaman /panduan dan tautan "Tonton panduan" di aplikasi.
 *
 * Video hanya tampil bila sudah bisa ditonton orang lain: isi `youtubeId`, lalu
 * ubah `status` ke "public" setelah video dipublikasikan di YouTube Studio.
 */

export type TutorialId = "A1" | "B1" | "B2" | "B3" | "B4" | "B6" | "B7" | "C1" | "C2" | "C3" | "D1" | "E1" | "E2";
export type TutorialStatus = "private" | "public" | "unlisted";
export type TutorialGroupId = "mulai" | "guru" | "seb" | "siswa" | "admin" | "internal";

export type Tutorial = {
  id: TutorialId;
  title: string;
  summary: string;
  group: TutorialGroupId;
  duration: string;
  youtubeId: string | null;
  status: TutorialStatus;
};

/** Urutan bagian di halaman /panduan. Grup internal sengaja tidak masuk. */
export const TUTORIAL_GROUPS: { id: TutorialGroupId; label: string; description: string }[] = [
  { id: "mulai", label: "Mulai", description: "Dari daftar akun sampai ujian pertama." },
  { id: "guru", label: "Guru", description: "Membuat ujian, soal, memantau, dan rekap nilai." },
  { id: "seb", label: "Safe Exam Browser", description: "Menyiapkan komputer lab dan menutup SEB." },
  { id: "siswa", label: "Siswa", description: "Diputar di kelas sebelum ujian pertama." },
  { id: "admin", label: "Admin sekolah", description: "Profil, logo sekolah, dan akun guru." },
];

export const TUTORIALS: Tutorial[] = [
  { id: "A1", title: "Kenalan dengan ujiancbt.space", summary: "Ujian sekolah yang aman, rapi, dan terpantau dalam satu menit.", group: "mulai", duration: "0:59", youtubeId: "6NPN2XoYsjw", status: "public" },
  { id: "B1", title: "Mulai Cepat: Dari Daftar sampai Ujian Pertama", summary: "Buat akun, buat ujian, isi soal, periksa, lalu bagikan token.", group: "mulai", duration: "1:40", youtubeId: "YLafMNTRqBw", status: "public" },
  { id: "B2", title: "Membuat Ujian dan Semua Pengaturannya", summary: "Jadwal, token, pengacakan, roster, pengulangan, KKM, dan kategori.", group: "guru", duration: "2:08", youtubeId: "XkwkFfD9htQ", status: "public" },
  { id: "B3", title: "Membuat 7 Jenis Soal", summary: "Pilihan Ganda sampai Essay, satu per satu.", group: "guru", duration: "2:00", youtubeId: "smAwYXvMByY", status: "public" },
  { id: "B4", title: "Import Soal dari Word, PDF, atau CSV", summary: "Format file yang benar dan cara memeriksa hasil baca sebelum disimpan.", group: "guru", duration: "1:39", youtubeId: "lyIrUtesUEg", status: "public" },
  { id: "B6", title: "Memantau Ujian secara Langsung", summary: "Membaca Live Monitor dan membuka layar siswa yang terkunci.", group: "guru", duration: "1:26", youtubeId: "nDkkfcEIiOM", status: "public" },
  { id: "B7", title: "Hasil, Rekap Nilai, dan Ekspor", summary: "Mengoreksi essay, mengeluarkan soal keliru, dan mengunduh nilai.", group: "guru", duration: "1:20", youtubeId: "vNsMmzxT0Og", status: "public" },
  { id: "E2", title: "Mengisi Roster Peserta", summary: "Daftar siswa per kelas supaya rekap nilai bebas salah ketik.", group: "guru", duration: "1:09", youtubeId: "7Mszt4YFb6Y", status: "public" },
  { id: "C1", title: "Memasang Safe Exam Browser di Komputer Siswa", summary: "Tiga langkah menyiapkan komputer siswa.", group: "seb", duration: "1:18", youtubeId: "kSUKr5MEr_s", status: "public" },
  { id: "C2", title: "Kode Keluar SEB dan Menutup SEB Setelah Ujian", summary: "Membuat, mengganti, dan mencabut Kode Keluar.", group: "seb", duration: "1:13", youtubeId: "0T0V5iAF3Y8", status: "public" },
  { id: "D1", title: "Cara Masuk dan Mengerjakan Ujian", summary: "Dari mengetik token sampai mengumpulkan dan menutup SEB.", group: "siswa", duration: "1:54", youtubeId: "criT8Grmnfw", status: "public" },
  { id: "E1", title: "Menyiapkan Sekolah: Profil, Logo, dan Akun Guru", summary: "Daftar, pasang logo sekolah, dan undang guru lewat link.", group: "admin", duration: "1:49", youtubeId: "xkawFBmePJQ", status: "public" },
  { id: "C3", title: "SOP Pengawas di Hari Ujian", summary: "Panduan internal pengawas, jangan dibagikan kepada siswa.", group: "internal", duration: "1:42", youtubeId: "o8apvzqxr0Q", status: "unlisted" },
];

export function getTutorial(id: TutorialId): Tutorial {
  return TUTORIALS.find((t) => t.id === id) as Tutorial;
}

/** Bisa ditonton orang lain: sudah terunggah dan tidak Private. */
export function canWatch(tutorial: Tutorial): boolean {
  return Boolean(tutorial.youtubeId) && tutorial.status !== "private";
}

export function tutorialsInGroup(group: TutorialGroupId): Tutorial[] {
  return TUTORIALS.filter((t) => t.group === group);
}

/** "1:40" → 100 detik. */
export function durationSeconds(duration: string): number {
  const [m, s] = duration.split(":").map(Number);
  return (m || 0) * 60 + (s || 0);
}

export function tutorialUrl(tutorial: Tutorial): string {
  return `https://youtu.be/${tutorial.youtubeId}`;
}

/** Domain nocookie: YouTube tidak memasang cookie sebelum video diputar. */
export function tutorialEmbedUrl(tutorial: Tutorial): string {
  return `https://www.youtube-nocookie.com/embed/${tutorial.youtubeId}?autoplay=1&rel=0`;
}
