"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBestScore } from "./useBestScore";
import { StatChip, MiniButton } from "./ui";

const EMOJIS = ["🍎", "🎈", "⚽", "🎮", "🌟", "🐱", "🍕", "🚀"];
type Card = { id: number; emoji: string; matched: boolean };

function shuffle<T>(arr: T[]): T[] {
  const r = [...arr];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
function newDeck(): Card[] {
  return shuffle([...EMOJIS, ...EMOJIS]).map((emoji, id) => ({ id, emoji, matched: false }));
}

export default function GameMemory() {
  const [cards, setCards] = useState<Card[]>(newDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [lock, setLock] = useState(false);
  const [best, updateBest] = useBestScore("ujiancbt_memory_best", "min");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const won = cards.every((c) => c.matched);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const reset = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setCards(newDeck());
    setFlipped([]);
    setMoves(0);
    setLock(false);
  }, []);

  const onClick = (i: number) => {
    if (lock || flipped.length === 2 || flipped.includes(i) || cards[i].matched) return;
    const nf = [...flipped, i];
    setFlipped(nf);
    if (nf.length === 2) {
      const nm = moves + 1;
      setMoves(nm);
      const [a, b] = nf;
      if (cards[a].emoji === cards[b].emoji) {
        const nc = cards.map((c, idx) => (idx === a || idx === b ? { ...c, matched: true } : c));
        setCards(nc);
        setFlipped([]);
        if (nc.every((c) => c.matched)) updateBest(nm);
      } else {
        setLock(true);
        timeoutRef.current = setTimeout(() => {
          setFlipped([]);
          setLock(false);
        }, 800);
      }
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">Cocokkan semua pasangan.</p>
        <div className="flex items-center gap-2">
          <StatChip label="Langkah" value={moves} />
          <StatChip label="Terbaik" value={best ?? "—"} />
        </div>
      </div>

      <div className="relative">
        <div className="grid grid-cols-4 gap-2">
          {cards.map((card, i) => {
            const faceUp = flipped.includes(i) || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onClick(i)}
                aria-label={faceUp ? card.emoji : "kartu tertutup"}
                className={`flex aspect-square items-center justify-center rounded-lg border text-2xl transition-all duration-150 ${
                  faceUp
                    ? card.matched
                      ? "border-emerald-500/40 bg-emerald-500/15 opacity-70"
                      : "border-[var(--color-border)] bg-[var(--color-surface-light)]"
                    : "border-transparent bg-[var(--color-border)]/60 hover:bg-[var(--color-border)] active:scale-95"
                }`}
              >
                {faceUp ? card.emoji : ""}
              </button>
            );
          })}
        </div>

        {won && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-black/55 backdrop-blur-sm">
            <p className="text-lg font-black text-white">🎉 Selesai!</p>
            <p className="text-sm text-white/80">{moves} langkah</p>
            <MiniButton variant="primary" onClick={reset}>Main lagi</MiniButton>
          </div>
        )}
      </div>

      <div className="mt-3 flex justify-end">
        <MiniButton onClick={reset}>Ulang</MiniButton>
      </div>
    </div>
  );
}
