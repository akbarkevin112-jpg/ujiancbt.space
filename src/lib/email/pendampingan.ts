// Isi email sambutan pembelian pertama: ajak pelanggan menghubungi tim
// pendampingan (WA pribadi Kevin), pertanyaan teknis ke WA ujiancbt.
// Fungsi murni (tanpa I/O) agar mudah diuji.

import { CONTACT, PENDAMPINGAN_CONTACT } from "@/lib/marketing";

export interface PendampinganEmailInput {
  namaPenerima?: string | null;
  namaSekolah: string;
  planLabel: string;
  berlakuHingga: Date;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
  fromName: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTanggal(d: Date): string {
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
}

/** 0877-1800-3215 dari "6287718003215". */
function formatWa(intl: string): string {
  const local = intl.startsWith("62") ? "0" + intl.slice(2) : intl;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

export function pendampinganWaLink(input: Pick<PendampinganEmailInput, "namaPenerima" | "namaSekolah" | "planLabel">): string {
  const siapa = input.namaPenerima?.trim() ? `${input.namaPenerima.trim()} dari ${input.namaSekolah}` : `dari ${input.namaSekolah}`;
  const pesan = `Halo Kak ${PENDAMPINGAN_CONTACT.nama}, saya ${siapa}. Paket ${input.planLabel} kami sudah aktif, mau jadwalkan pendampingan ujiancbt.space.`;
  return `https://wa.me/${PENDAMPINGAN_CONTACT.whatsapp}?text=${encodeURIComponent(pesan)}`;
}

export function buildPendampinganEmail(input: PendampinganEmailInput): BuiltEmail {
  const nama = input.namaPenerima?.trim() || "";
  const sapaan = nama ? `Bapak/Ibu ${nama}` : "Bapak/Ibu";
  const tanggal = formatTanggal(input.berlakuHingga);
  const waLink = pendampinganWaLink(input);
  const waTeknis = `https://wa.me/${CONTACT.whatsapp}`;
  const waTeknisDisplay = formatWa(CONTACT.whatsapp);
  const p = PENDAMPINGAN_CONTACT;
  // Bila nomor teknis = nomor pendampingan, cukup sebut sekali.
  const satuNomor = CONTACT.whatsapp === p.whatsapp;
  const teknisText = satuNomor
    ? "Nomor yang sama juga melayani pertanyaan teknis (kendala saat ujian, cara pakai fitur)."
    : `Untuk pertanyaan teknis (kendala saat ujian, cara pakai fitur), hubungi WhatsApp ujiancbt.space: ${waTeknisDisplay} (${waTeknis}).`;

  const subject = `Paket ${input.planLabel} aktif — jadwalkan pendampingan ujian pertama`;

  const text = [
    `Halo ${sapaan},`,
    "",
    `Terima kasih, paket ${input.planLabel} untuk ${input.namaSekolah} sudah aktif hingga ${tanggal}.`,
    "",
    "Agar ujian pertama berjalan lancar, Bapak/Ibu mendapat pendampingan langsung dari kami: setup akun guru & kelas, impor soal dari Word, simulasi dengan siswa, sampai ujian pertama.",
    "",
    `Silakan hubungi saya lewat WhatsApp untuk menjadwalkan pendampingan: ${p.whatsappDisplay}`,
    waLink,
    "",
    teknisText,
    "",
    "Salam,",
    p.nama,
    "Tim Pendampingan ujiancbt.space",
  ].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="id">
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#059669;padding:20px 24px;color:#ffffff;font-size:18px;font-weight:bold;">ujiancbt.space</td></tr>
        <tr><td style="padding:24px;font-size:15px;line-height:1.6;">
          <p style="margin:0 0 12px;">Halo ${e(sapaan)},</p>
          <p style="margin:0 0 12px;">Terima kasih, paket <strong>${e(input.planLabel)}</strong> untuk <strong>${e(input.namaSekolah)}</strong> sudah aktif hingga <strong>${e(tanggal)}</strong>.</p>
          <p style="margin:0 0 12px;">Agar ujian pertama berjalan lancar, Bapak/Ibu mendapat <strong>pendampingan langsung</strong> dari kami: setup akun guru &amp; kelas, impor soal dari Word, simulasi dengan siswa, sampai ujian pertama.</p>
          <p style="margin:0 0 16px;">Silakan hubungi saya lewat WhatsApp untuk menjadwalkan pendampingan:</p>
          <p style="margin:0 0 20px;"><a href="${e(waLink)}" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px;">Chat WhatsApp ${e(p.nama)} · ${e(p.whatsappDisplay)}</a></p>
          <p style="margin:0 0 20px;font-size:13px;color:#475569;">${
            satuNomor
              ? e(teknisText)
              : `Untuk pertanyaan teknis (kendala saat ujian, cara pakai fitur), hubungi WhatsApp ujiancbt.space: <a href="${e(waTeknis)}" style="color:#059669;">${e(waTeknisDisplay)}</a>.`
          }</p>
          <p style="margin:0;">Salam,<br><strong>${e(p.nama)}</strong><br><span style="color:#475569;">Tim Pendampingan ujiancbt.space</span></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html, text, fromName: `${p.nama} · ujiancbt.space` };
}
