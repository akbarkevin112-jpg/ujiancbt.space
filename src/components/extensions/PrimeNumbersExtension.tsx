"use client";

import { useState } from "react";

export default function PrimeNumbersExtension() {
  const [max, setMax] = useState(100);

  const getPrimes = (limit: number) => {
    const primes = [];
    for (let i = 2; i <= limit; i++) {
      let isPrime = true;
      for (let j = 2; j <= Math.sqrt(i); j++) {
        if (i % j === 0) {
          isPrime = false;
          break;
        }
      }
      if (isPrime) primes.push(i);
    }
    return primes;
  };

  const primes = getPrimes(max);

  return (
    <div className="flex h-full w-full flex-col p-1">
      <div className="flex items-center gap-2 mb-3">
        <label className="text-xs font-bold text-[var(--color-text-muted)]">Batas Atas:</label>
        <select
          value={max}
          onChange={(e) => setMax(Number(e.target.value))}
          className="rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] px-2 py-1 text-sm outline-none"
        >
          <option value={100}>1 - 100</option>
          <option value={500}>1 - 500</option>
          <option value={1000}>1 - 1000</option>
        </select>
      </div>
      <div className="flex-1 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
        <div className="flex flex-wrap gap-1">
          {primes.map(p => (
            <span key={p} className="inline-block w-8 text-center text-xs font-mono font-bold text-[var(--color-text)]">
              {p}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        Total: {primes.length} bilangan prima
      </p>
    </div>
  );
}
