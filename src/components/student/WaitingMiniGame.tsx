"use client";

// Hub minigame untuk mengisi waktu menunggu kode keluar SEB setelah submit.
// SEPENUHNYA client-side — tidak ada panggilan server/DB/jaringan. Tiap game
// di-LAZY-LOAD (dynamic import) sehingga hanya yang dipilih yang dimuat → bundle
// halaman exit tetap kecil.

import { useState, type ComponentType } from "react";
import dynamic from "next/dynamic";

type GameId =
  | "2048"
  | "snake"
  | "memory"
  | "tebak"
  | "refleks"
  | "tictactoe"
  | "whack"
  | "simon"
  | "geser"
  | "tetris"
  | "connect4"
  | "ranjau"
  | "breakout";

const GAMES: { id: GameId; name: string; emoji: string; desc: string }[] = [
  { id: "2048", name: "2048", emoji: "🔢", desc: "Gabung angka" },
  { id: "snake", name: "Snake", emoji: "🐍", desc: "Arcade klasik" },
  { id: "memory", name: "Cocokkan Kartu", emoji: "🃏", desc: "Latih ingatan" },
  { id: "tebak", name: "Tebak Angka", emoji: "🎯", desc: "Nebak 1–100" },
  { id: "refleks", name: "Tes Refleks", emoji: "⚡", desc: "Reaksi tercepat" },
  { id: "tictactoe", name: "Tic-Tac-Toe", emoji: "⭕", desc: "Lawan komputer" },
  { id: "whack", name: "Pukul Tikus", emoji: "🐹", desc: "Refleks 30 detik" },
  { id: "simon", name: "Ikuti Pola", emoji: "🎨", desc: "Hafal urutan" },
  { id: "geser", name: "Geser Angka", emoji: "🧩", desc: "Susun 1–15" },
  { id: "tetris", name: "Tetris", emoji: "🧱", desc: "Susun balok" },
  { id: "connect4", name: "4 Sejajar", emoji: "🔴", desc: "Lawan komputer" },
  { id: "ranjau", name: "Ranjau", emoji: "💣", desc: "Cari kotak aman" },
  { id: "breakout", name: "Pemecah Bata", emoji: "🏓", desc: "Pantul & hancur" },
];

function GameLoading() {
  return <div className="py-12 text-center text-sm text-[var(--color-text-muted)]">Memuat game…</div>;
}

const COMPONENTS: Record<GameId, ComponentType> = {
  "2048": dynamic(() => import("./games/Game2048"), { ssr: false, loading: GameLoading }),
  snake: dynamic(() => import("./games/GameSnake"), { ssr: false, loading: GameLoading }),
  memory: dynamic(() => import("./games/GameMemory"), { ssr: false, loading: GameLoading }),
  tebak: dynamic(() => import("./games/GameTebakAngka"), { ssr: false, loading: GameLoading }),
  refleks: dynamic(() => import("./games/GameRefleks"), { ssr: false, loading: GameLoading }),
  tictactoe: dynamic(() => import("./games/GameTicTacToe"), { ssr: false, loading: GameLoading }),
  whack: dynamic(() => import("./games/GameWhack"), { ssr: false, loading: GameLoading }),
  simon: dynamic(() => import("./games/GameSimon"), { ssr: false, loading: GameLoading }),
  geser: dynamic(() => import("./games/GameGeser"), { ssr: false, loading: GameLoading }),
  tetris: dynamic(() => import("./games/GameTetris"), { ssr: false, loading: GameLoading }),
  connect4: dynamic(() => import("./games/GameConnect4"), { ssr: false, loading: GameLoading }),
  ranjau: dynamic(() => import("./games/GameRanjau"), { ssr: false, loading: GameLoading }),
  breakout: dynamic(() => import("./games/GameBreakout"), { ssr: false, loading: GameLoading }),
};

export default function WaitingMiniGame() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<GameId | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-3 text-sm font-semibold text-[var(--color-text)] shadow-token-sm transition-colors hover:bg-[var(--color-surface)]"
      >
        <span aria-hidden className="text-base">🎮</span>
        Bosan menunggu? Main game
      </button>
    );
  }

  const Active = selected ? COMPONENTS[selected] : null;
  const meta = GAMES.find((g) => g.id === selected);

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 text-left shadow-token-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        {selected ? (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
          >
            ← Pilih game lain
          </button>
        ) : (
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <span aria-hidden className="text-base">🎮</span> Pilih Game
          </h3>
        )}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setSelected(null);
          }}
          className="rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)]"
        >
          Tutup
        </button>
      </div>

      {Active && meta ? (
        <>
          <p className="mb-3 text-sm font-bold">
            {meta.emoji} {meta.name}
          </p>
          <Active />
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelected(g.id)}
              className="flex flex-col items-center gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-center transition-all hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-[var(--color-surface-light)]"
            >
              <span aria-hidden className="text-2xl">{g.emoji}</span>
              <span className="text-sm font-bold text-[var(--color-text)]">{g.name}</span>
              <span className="text-[11px] text-[var(--color-text-muted)]">{g.desc}</span>
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-[11px] text-[var(--color-text-muted)]">
        Skor cuma tersimpan di perangkatmu — murni hiburan, tidak dikirim ke mana pun.
      </p>
    </div>
  );
}
