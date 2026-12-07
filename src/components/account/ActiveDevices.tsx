"use client";

import { useState, useTransition } from "react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { revokeDevice, revokeOtherDevices, type DevicesResult } from "@/app/actions/account";
import { MAX_ADMIN_SESSIONS, type DeviceKind, type LoginDevice } from "@/lib/login-devices";

function DeviceIcon({ kind }: { kind: DeviceKind }) {
  if (kind === "mobile" || kind === "tablet") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
        <path d="M8 16.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z" />
        <path
          fillRule="evenodd"
          d="M4 4a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V4Zm4-1.5v.75c0 .414.336.75.75.75h2.5a.75.75 0 0 0 .75-.75V2.5h1A1.5 1.5 0 0 1 14.5 4v12a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 16V4A1.5 1.5 0 0 1 7 2.5h1Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M2 4.25A2.25 2.25 0 0 1 4.25 2h11.5A2.25 2.25 0 0 1 18 4.25v8.5A2.25 2.25 0 0 1 15.75 15h-3.105a3.501 3.501 0 0 0 1.1 1.677A.75.75 0 0 1 13.26 18H6.74a.75.75 0 0 1-.484-1.323A3.501 3.501 0 0 0 7.355 15H4.25A2.25 2.25 0 0 1 2 12.75v-8.5Zm1.5 0a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-.75.75H4.25a.75.75 0 0 1-.75-.75v-7.5Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export interface ActiveDevicesProps {
  initialDevices: LoginDevice[];
  /** false = migration_batas_sesi_admin.sql belum dijalankan. */
  available: boolean;
  /** true = admin sekolah (maksimal MAX_ADMIN_SESSIONS perangkat). */
  limited: boolean;
}

/** Kartu "Perangkat yang Sedang Masuk" di halaman Akun Saya. */
export default function ActiveDevices({ initialDevices, available, limited }: ActiveDevicesProps) {
  const toast = useToast();
  const [devices, setDevices] = useState(initialDevices);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const apply = (result: DevicesResult) => {
    if (result.devices) setDevices(result.devices);
    if (result.error) toast.error(result.error);
    else if (result.success) toast.success(result.success);
  };

  const handleRevoke = (id: string) => {
    setBusyId(id);
    startTransition(async () => {
      try {
        apply(await revokeDevice(id));
      } catch {
        toast.error("Gagal mengeluarkan perangkat. Coba lagi.");
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleRevokeOthers = () => {
    setBusyId("__others__");
    startTransition(async () => {
      try {
        apply(await revokeOtherDevices());
      } catch {
        toast.error("Gagal mengeluarkan perangkat. Coba lagi.");
      } finally {
        setBusyId(null);
      }
    });
  };

  const otherCount = devices.filter((d) => !d.isCurrent).length;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Perangkat yang Sedang Masuk</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {limited
              ? `Akun admin sekolah bisa masuk di maksimal ${MAX_ADMIN_SESSIONS} perangkat sekaligus. Saat masuk di perangkat berikutnya, perangkat yang paling lama tidak dipakai otomatis keluar.`
              : "Daftar perangkat yang sedang masuk ke akun Anda. Keluarkan perangkat yang tidak Anda kenali."}
          </p>
        </div>
        {available && limited && (
          <Badge variant={devices.length >= MAX_ADMIN_SESSIONS ? "warning" : "neutral"}>
            {Math.min(devices.length, MAX_ADMIN_SESSIONS)} dari {MAX_ADMIN_SESSIONS} perangkat
          </Badge>
        )}
      </div>

      {!available ? (
        <p className="mt-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm text-[var(--color-text-muted)]">
          Daftar perangkat belum aktif. Coba lagi nanti.
        </p>
      ) : devices.length === 0 ? (
        <p className="mt-5 text-sm text-[var(--color-text-muted)]">Belum ada data perangkat.</p>
      ) : (
        <ul className="mt-5 divide-y divide-[var(--color-border)] rounded-[var(--radius-lg)] border border-[var(--color-border)]">
          {devices.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-bg)] text-[var(--color-accent-fg)]">
                <DeviceIcon kind={device.kind} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{device.label}</span>
                  {device.isCurrent && <Badge variant="success">Perangkat ini</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  {device.isCurrent ? "Sedang dipakai" : `Terakhir aktif ${device.lastActiveLabel}`}
                  {" · "}Masuk {device.signedInLabel}
                  {device.ip ? ` · IP ${device.ip}` : ""}
                </p>
              </div>
              {!device.isCurrent && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={busyId === device.id}
                  disabled={isPending}
                  onClick={() => handleRevoke(device.id)}
                >
                  Keluarkan
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {available && otherCount > 0 && (
        <div className="mt-4">
          <Button
            type="button"
            size="sm"
            variant="danger"
            loading={busyId === "__others__"}
            disabled={isPending}
            onClick={handleRevokeOthers}
          >
            Keluarkan Semua Perangkat Lain
          </Button>
        </div>
      )}
    </Card>
  );
}
