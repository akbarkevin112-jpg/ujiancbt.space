// Pengirim push notification via Firebase Cloud Messaging (HTTP v1).
//
// NO-OP bila env FIREBASE_SERVICE_ACCOUNT_JSON tidak diisi → perilaku produksi
// tidak berubah sampai push diaktifkan. Tanpa dependency tambahan: JWT OAuth
// ditandatangani pakai `node:crypto` (RS256).
//
// FAIL-OPEN: kegagalan kirim push tidak boleh menggagalkan aksi inti.

import "server-only";
import crypto from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id: string;
}

let cachedToken: { value: string; exp: number } | null = null;

function loadServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (j.client_email && j.private_key && j.project_id) {
      return {
        client_email: j.client_email,
        // Env sering menyimpan newline sebagai "\n" literal.
        private_key: String(j.private_key).replace(/\\n/g, "\n"),
        project_id: j.project_id,
      };
    }
  } catch {
    console.error("FIREBASE_SERVICE_ACCOUNT_JSON bukan JSON valid.");
  }
  return null;
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getAccessToken(sa: ServiceAccount): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.exp - 60 > now) return cachedToken.value;

  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signingInput = `${header}.${claims}`;
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(signingInput)
    .sign(sa.private_key);
  const jwt = `${signingInput}.${base64url(signature)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    console.error("Gagal ambil access token FCM:", await res.text());
    return null;
  }
  const j = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: j.access_token, exp: now + (j.expires_in ?? 3600) };
  return cachedToken.value;
}

export interface PushPayload {
  title: string;
  body?: string | null;
  href?: string | null;
}

/**
 * Kirim push ke semua perangkat milik daftar user. No-op bila push tak
 * dikonfigurasi atau tak ada token. Token mati (404/403/UNREGISTERED) dibersihkan.
 */
export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload
): Promise<void> {
  const sa = loadServiceAccount();
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!sa || ids.length === 0 || !payload.title) return;

  try {
    const svc = createServiceClient();
    const { data, error } = await svc
      .from("push_tokens")
      .select("token")
      .in("user_id", ids);
    if (error || !data || data.length === 0) return;

    const accessToken = await getAccessToken(sa);
    if (!accessToken) return;

    const url = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
    await Promise.allSettled(
      data.map(async (row: { token: string }) => {
        const message = {
          message: {
            token: row.token,
            notification: { title: payload.title, body: payload.body ?? "" },
            data: payload.href ? { href: payload.href } : {},
            android: { priority: "high" as const },
          },
        };
        const r = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(message),
        });
        if (r.status === 404 || r.status === 403) {
          await svc.from("push_tokens").delete().eq("token", row.token);
        }
      })
    );
  } catch (e) {
    console.error("sendPushToUsers fail-open:", e);
  }
}
