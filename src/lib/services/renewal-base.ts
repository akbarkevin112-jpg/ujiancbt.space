// Modul murni (tanpa import ber-efek-samping) agar mudah diuji tanpa bootstrap
// Supabase/notify. Dipakai oleh subscription-activate.ts.

/**
 * Basis tanggal perpanjangan: yang TERBESAR di antara sekarang, sisa paket
 * berbayar aktif, dan sisa masa trial yang belum lewat. Mencegah bayar saat
 * trial masih jalan menghanguskan sisa hari trial yang sudah dijanjikan.
 */
export function computeRenewalBase(now: Date, planExpiresAt: string | null, trialEndsAt: string | null): Date {
  let base = now;
  const curExp = planExpiresAt ? new Date(planExpiresAt) : null;
  if (curExp && curExp.getTime() > base.getTime()) base = curExp;
  const trialEnd = trialEndsAt ? new Date(trialEndsAt) : null;
  if (trialEnd && trialEnd.getTime() > base.getTime()) base = trialEnd;
  return base;
}
