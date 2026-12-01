// Pengirim email transaksional lewat SMTP kotak surat halo@ujiancbt.space (Hostinger).
//
// Konfigurasi (env, server-only):
//   SMTP_PASSWORD  — WAJIB; tanpa ini email dilewati (fail-open).
//   SMTP_HOST      — default smtp.hostinger.com
//   SMTP_PORT      — default 465 (SSL)
//   SMTP_USER      — default halo@ujiancbt.space
//
// FAIL-OPEN: kegagalan kirim email TIDAK boleh menggagalkan aksi inti (mis.
// aktivasi paket). Semua error ditangkap & dicatat, tidak dilempar.

import nodemailer from "nodemailer";
import { CONTACT } from "@/lib/marketing";

export interface MailInput {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  /** Nama pengirim yang tampil di kotak masuk penerima. */
  fromName?: string;
}

export interface MailResult {
  ok: boolean;
  /** true bila SMTP belum dikonfigurasi (email sengaja dilewati). */
  skipped?: boolean;
  error?: string;
}

const SEND_TIMEOUT_MS = 10_000;

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_PASSWORD);
}

export async function sendMail(input: MailInput): Promise<MailResult> {
  if (!isMailConfigured()) {
    console.warn("[mailer] SMTP_PASSWORD belum diset — email dilewati:", input.subject);
    return { ok: false, skipped: true };
  }
  const user = process.env.SMTP_USER || CONTACT.email;
  const port = Number(process.env.SMTP_PORT) || 465;
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.hostinger.com",
      port,
      secure: port === 465,
      auth: { user, pass: process.env.SMTP_PASSWORD },
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
      socketTimeout: SEND_TIMEOUT_MS,
    });
    await transport.sendMail({
      from: { name: input.fromName || "ujiancbt.space", address: user },
      replyTo: user,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[mailer] gagal kirim email:", input.subject, message);
    return { ok: false, error: message };
  }
}
