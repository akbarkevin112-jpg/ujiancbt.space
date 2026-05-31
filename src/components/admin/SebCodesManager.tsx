"use client";

import { useState, useEffect, useCallback } from "react";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

interface SebCode {
  id: string;
  code: string;
  is_used: boolean;
  used_at: string | null;
  created_at: string;
}

export default function SebCodesManager() {
  const [codes, setCodes] = useState<SebCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const supabase = createClient();

  const fetchCodes = useCallback(async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("seb_quit_codes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (!error && data) {
      setCodes(data);
    }
    setIsLoading(false);
  }, [supabase]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCodes();
  }, [fetchCodes]);

  const generateCodes = async (amount: number) => {
    setIsGenerating(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      const newCodes = Array.from({ length: amount }).map(() => ({
        code: Math.random().toString(36).substring(2, 8).toUpperCase(),
        created_by: userData.user.id,
      }));

      const { error } = await supabase.from("seb_quit_codes").insert(newCodes);
      if (error) throw error;

      await fetchCodes();
    } catch (err) {
      console.error("Failed to generate codes", err);
      alert("Gagal membuat kode.");
    } finally {
      setIsGenerating(false);
    }
  };

  const deleteCode = async (id: string) => {
    if (!confirm("Hapus kode ini?")) return;
    const { error } = await supabase.from("seb_quit_codes").delete().eq("id", id);
    if (!error) {
      setCodes(codes.filter((c) => c.id !== id));
    }
  };

  const deleteAllUsed = async () => {
    if (!confirm("Hapus semua kode yang sudah terpakai?")) return;
    const { error } = await supabase.from("seb_quit_codes").delete().eq("is_used", true);
    if (!error) {
      fetchCodes();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kode Keluar SEB</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Kelola kode sekali pakai untuk mengizinkan siswa keluar dari Safe Exam Browser.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={fetchCodes}
            disabled={isLoading || isGenerating}
            title="Refresh Data"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
            </svg>
          </Button>
          <a
            href="/api/seb/generate"
            className="inline-flex items-center justify-center rounded-[var(--radius-md)] border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
            download
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="mr-2 h-4 w-4">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v8.586l2.293-2.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Download Config SEB
          </a>
          <Button
            variant="secondary"
            onClick={deleteAllUsed}
            disabled={isLoading || isGenerating}
          >
            Hapus yang Terpakai
          </Button>
          <Button
            onClick={() => generateCodes(20)}
            disabled={isLoading || isGenerating}
            loading={isGenerating}
          >
            + Generate 20 Kode
          </Button>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Waktu Dibuat</th>
                <th className="px-4 py-3 font-semibold">Waktu Dipakai</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[var(--color-text-muted)]">
                    Memuat data...
                  </td>
                </tr>
              ) : codes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[var(--color-text-muted)]">
                    Belum ada kode SEB. Silakan klik Generate.
                  </td>
                </tr>
              ) : (
                codes.map((c) => (
                  <tr key={c.id} className="hover:bg-[var(--color-surface)]/50">
                    <td className="px-4 py-3 font-mono font-bold text-lg tracking-wider">
                      {c.code}
                    </td>
                    <td className="px-4 py-3">
                      {c.is_used ? (
                        <span className="rounded bg-red-500/10 px-2 py-1 text-xs font-medium text-red-500">
                          Hangus (Terpakai)
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-500">
                          Aktif
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">
                      {new Date(c.created_at).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">
                      {c.used_at ? new Date(c.used_at).toLocaleString("id-ID") : "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => deleteCode(c.id)}
                      >
                        Hapus
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
