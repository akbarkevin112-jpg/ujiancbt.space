"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/error-state";

/**
 * Menampilkan pesan verifikasi email yang RAMAH di halaman login, baik dari:
 *  - query kita sendiri (?verify=expired dari /auth/confirm), MAUPUN
 *  - error mentah Supabase di HASH (#error=access_denied&error_code=otp_expired)
 *    yang muncul bila template masih pakai {{ .ConfirmationURL }} default.
 * Setelah dibaca, query/hash dibersihkan dari URL.
 */
export default function VerifyNotice() {
  const [msg, setMsg] = useState<{ variant: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const errorCode = url.searchParams.get("error_code") || hash.get("error_code");
    const errorRaw = url.searchParams.get("error") || hash.get("error");
    const verify = url.searchParams.get("verify");

    const isExpired = verify === "expired" || errorCode === "otp_expired" || errorRaw === "access_denied";
    if (isExpired) {
      setMsg({
        variant: "error",
        text: "Link verifikasi kedaluwarsa atau sudah dipakai. Coba masuk di bawah — bila akun belum aktif, daftar ulang atau minta link verifikasi baru.",
      });
    } else if (verify === "ok") {
      setMsg({ variant: "success", text: "Email berhasil diverifikasi. Silakan masuk." });
    }

    if (isExpired || verify || errorCode || errorRaw) {
      window.history.replaceState({}, "", url.pathname);
    }
  }, []);

  if (!msg) return null;
  return <Alert variant={msg.variant}>{msg.text}</Alert>;
}
