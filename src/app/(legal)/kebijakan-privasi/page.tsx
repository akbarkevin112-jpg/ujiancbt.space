import type { Metadata } from "next";
import LegalArticle, { type LegalContent } from "@/components/legal/LegalArticle";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — Ujian CBT",
  description: "Bagaimana Ujian CBT mengumpulkan, menggunakan, dan melindungi data Anda.",
};

const content: LegalContent = {
  "title": "Kebijakan Privasi",
  "intro": "Kebijakan Privasi ini menjelaskan bagaimana layanan \"Ujian CBT\" (portal ujian berbasis komputer untuk sekolah dan guru) mengumpulkan, menggunakan, menyimpan, dan melindungi data Anda saat menggunakan layanan kami di ujiancbt.space. Kami berkomitmen menjaga kerahasiaan dan keamanan data Anda sesuai hukum Republik Indonesia. Dengan menggunakan layanan kami, Anda menyetujui praktik yang diuraikan dalam kebijakan ini. Kami mengimbau Anda membacanya dengan saksama.",
  "sections": [
    {
      "heading": "1. Identitas Pengendali Data",
      "body": [
        "Layanan \"Ujian CBT\" dioperasikan dan dimiliki secara perorangan oleh Kevin Akbar Maulana selaku pengendali data (data controller).",
        "Untuk pertanyaan, permintaan, atau keluhan terkait perlindungan data pribadi, Anda dapat menghubungi kami melalui informasi kontak yang tercantum pada bagian akhir kebijakan ini."
      ],
      "bullets": [
        "Operator/pemilik: Kevin Akbar Maulana (perorangan)",
        "Alamat usaha: Jln. Ahmad Yani Timur, Garut, Jawa Barat, 44182",
        "Email: halo@ujiancbt.space",
        "Telepon/WhatsApp: 0881-0363-91654 (wa.me/62881036391654)"
      ]
    },
    {
      "heading": "2. Data yang Kami Kumpulkan",
      "body": [
        "Kami mengumpulkan data yang diperlukan untuk menjalankan layanan ujian berbasis komputer. Jenis data yang kami proses meliputi:"
      ],
      "bullets": [
        "Data institusi/sekolah: nama sekolah dan logo.",
        "Data akun admin/guru: nama, alamat email, dan nomor telepon.",
        "Data siswa: nama, kelas, jawaban ujian, dan skor.",
        "Data transaksi: informasi terkait pembelian paket langganan dan status pembayaran."
      ]
    },
    {
      "heading": "3. Dasar dan Tujuan Penggunaan Data",
      "body": [
        "Kami menggunakan data yang dikumpulkan untuk tujuan yang sah dan terbatas pada penyediaan serta pengelolaan layanan. Tujuan penggunaan data meliputi:"
      ],
      "bullets": [
        "Menyediakan dan menjalankan fitur ujian berbasis komputer (pembuatan soal, pelaksanaan ujian, penilaian, dan pelaporan skor).",
        "Membuat dan mengelola akun admin, guru, serta data siswa yang dikelola sekolah.",
        "Memproses langganan paket dan transaksi pembayaran.",
        "Menghubungi Anda terkait layanan, dukungan teknis, dan pemberitahuan penting.",
        "Menjaga keamanan, mencegah penyalahgunaan, dan memenuhi kewajiban hukum yang berlaku."
      ]
    },
    {
      "heading": "4. Pembayaran",
      "body": [
        "Pembayaran langganan diproses melalui payment gateway pihak ketiga, Mayar, dengan metode transfer bank, QRIS, e-wallet, kartu, dan Virtual Account.",
        "Kami TIDAK menyimpan detail kartu atau kredensial pembayaran Anda. Data pembayaran diproses langsung oleh Mayar sesuai kebijakan dan standar keamanan mereka."
      ]
    },
    {
      "heading": "5. Penyimpanan dan Keamanan Data",
      "body": [
        "Data Anda disimpan di Supabase dengan penerapan langkah keamanan berikut:"
      ],
      "bullets": [
        "Enkripsi at-rest untuk data yang tersimpan.",
        "Row Level Security (RLS) sehingga data antar-sekolah terisolasi total dan tidak dapat saling diakses.",
        "Kunci jawaban dan token ujian tidak pernah dikirimkan ke perangkat siswa, untuk menjaga integritas ujian."
      ]
    },
    {
      "heading": "6. Pihak Ketiga / Pemroses Data",
      "body": [
        "Untuk menjalankan layanan, kami bekerja sama dengan penyedia pihak ketiga terpercaya yang bertindak sebagai pemroses data. Pihak ketiga ini hanya memproses data sesuai keperluan layanan:"
      ],
      "bullets": [
        "Supabase — penyimpanan dan pengelolaan basis data.",
        "Mayar — pemrosesan pembayaran.",
        "Vercel — hosting dan penyediaan aplikasi.",
        "Kami TIDAK menjual data Anda kepada pihak mana pun."
      ]
    },
    {
      "heading": "7. Retensi Data",
      "body": [
        "Kami menyimpan data selama akun dan langganan Anda aktif serta selama diperlukan untuk memenuhi tujuan layanan dan kewajiban hukum yang berlaku.",
        "Jika Anda ingin data dihapus, Anda dapat mengajukan permintaan melalui kontak kami. Untuk data siswa, permintaan penghapusan dikelola bersama sekolah selaku penanggung jawab data siswa."
      ]
    },
    {
      "heading": "8. Hak Subjek Data",
      "body": [
        "Sesuai hukum yang berlaku, Anda memiliki hak atas data pribadi Anda, meliputi:"
      ],
      "bullets": [
        "Hak akses — meminta salinan data yang kami simpan tentang Anda.",
        "Hak koreksi — meminta perbaikan data yang tidak akurat atau tidak lengkap.",
        "Hak penghapusan — meminta penghapusan data sesuai ketentuan yang berlaku.",
        "Untuk menggunakan hak-hak ini, silakan hubungi kami melalui informasi kontak di bawah."
      ]
    },
    {
      "heading": "9. Cookie",
      "body": [
        "Layanan kami dapat menggunakan cookie atau teknologi serupa untuk menjaga sesi login, mengingat preferensi, dan mendukung fungsi dasar layanan.",
        "Anda dapat mengatur atau menonaktifkan cookie melalui pengaturan peramban Anda. Namun, menonaktifkan cookie tertentu dapat memengaruhi fungsi layanan."
      ]
    },
    {
      "heading": "10. Data Anak / Siswa",
      "body": [
        "Data siswa dikumpulkan dan dikelola oleh sekolah selaku penanggung jawab atas data siswanya. Sekolah bertanggung jawab memperoleh dasar yang sah untuk memasukkan data siswa ke dalam layanan.",
        "Kami memproses data siswa hanya atas instruksi dan untuk kepentingan penyelenggaraan ujian oleh sekolah, serta menerapkan pengamanan yang sama sebagaimana dijelaskan pada bagian Penyimpanan dan Keamanan Data."
      ]
    },
    {
      "heading": "11. Perubahan Kebijakan",
      "body": [
        "Kami dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu untuk menyesuaikan dengan perkembangan layanan atau ketentuan hukum.",
        "Perubahan akan diumumkan melalui situs kami. Kami mengimbau Anda meninjau kebijakan ini secara berkala. Penggunaan layanan yang berkelanjutan setelah perubahan berarti Anda menyetujui kebijakan yang diperbarui."
      ]
    },
    {
      "heading": "12. Kontak",
      "body": [
        "Jika Anda memiliki pertanyaan, permintaan terkait hak data, atau keluhan mengenai Kebijakan Privasi ini, silakan hubungi kami:"
      ],
      "bullets": [
        "Email: halo@ujiancbt.space",
        "Telepon/WhatsApp: 0881-0363-91654 (wa.me/62881036391654)",
        "Alamat usaha: Jln. Ahmad Yani Timur, Garut, Jawa Barat, 44182",
        "Kebijakan ini tunduk pada hukum Republik Indonesia."
      ]
    }
  ]
};

export default function KebijakanPrivasiPage() {
  return <LegalArticle data={content} />;
}
