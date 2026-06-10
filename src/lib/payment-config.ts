// Tipe + default + sanitasi konfig pembayaran MANUAL (transfer / QRIS / e-wallet)
// + nomor WhatsApp konfirmasi. Modul murni (BUKAN "use server") agar konstanta &
// helper bisa diimpor komponen client maupun server action.

import { CONTACT } from "@/lib/marketing";

export interface BankAccount {
  bank: string;
  accountNumber: string;
  accountName: string;
}
export interface EwalletAccount {
  provider: string;
  number: string;
  name: string;
}
export interface PaymentConfig {
  /** Nomor WhatsApp bisnis untuk konfirmasi (format wa.me, mis. 62812...). */
  whatsappNumber: string;
  /** Instruksi pembayaran bebas (ditampilkan apa adanya). */
  instructions: string;
  banks: BankAccount[];
  /** URL gambar QRIS statis (kosong = tidak ditampilkan). */
  qrisImageUrl: string;
  ewallets: EwalletAccount[];
}

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  whatsappNumber: CONTACT.whatsapp,
  instructions:
    "Transfer sesuai nominal paket, lalu klik “Konfirmasi via WhatsApp”. Paket diaktifkan setelah pembayaran diverifikasi.",
  banks: [],
  qrisImageUrl: "",
  ewallets: [],
};

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
/** Hanya digit untuk nomor WhatsApp (format wa.me tanpa + / spasi / strip). */
export const waDigits = (v: unknown): string => str(v).replace(/[^0-9]/g, "").slice(0, 20);

function sanitizeBank(raw: unknown): BankAccount | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const bank = str(r.bank).slice(0, 40).trim();
  const accountNumber = str(r.accountNumber).slice(0, 40).trim();
  if (!bank && !accountNumber) return null;
  return { bank, accountNumber, accountName: str(r.accountName).slice(0, 80).trim() };
}
function sanitizeEwallet(raw: unknown): EwalletAccount | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const provider = str(r.provider).slice(0, 40).trim();
  const number = str(r.number).slice(0, 40).trim();
  if (!provider && !number) return null;
  return { provider, number, name: str(r.name).slice(0, 80).trim() };
}

export function sanitizePaymentConfig(raw: unknown): PaymentConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_PAYMENT_CONFIG;
  const r = raw as Record<string, unknown>;
  return {
    whatsappNumber: waDigits(r.whatsappNumber) || DEFAULT_PAYMENT_CONFIG.whatsappNumber,
    instructions: str(r.instructions, DEFAULT_PAYMENT_CONFIG.instructions).slice(0, 1000),
    banks: Array.isArray(r.banks)
      ? r.banks.map(sanitizeBank).filter((b): b is BankAccount => b !== null).slice(0, 10)
      : [],
    qrisImageUrl: str(r.qrisImageUrl).slice(0, 500).trim(),
    ewallets: Array.isArray(r.ewallets)
      ? r.ewallets.map(sanitizeEwallet).filter((e): e is EwalletAccount => e !== null).slice(0, 10)
      : [],
  };
}
