"use client";

import { useState } from "react";

const DAY = 86400000;
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function diffYMD(a: Date, b: Date) {
  let years = b.getFullYear() - a.getFullYear();
  let months = b.getMonth() - a.getMonth();
  let days = b.getDate() - a.getDate();
  if (days < 0) {
    months--;
    days += new Date(b.getFullYear(), b.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  return { years, months, days };
}

export default function DateCalculatorExtension() {
  const [d1, setD1] = useState("");
  const [d2, setD2] = useState("");
  const [base, setBase] = useState("");
  const [delta, setDelta] = useState("");

  const inputCls =
    "w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-primary-light)]";
  const todayBtn = "shrink-0 rounded-md bg-[var(--color-surface-light)] px-2 py-1.5 text-[10px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]";

  let diffBody: React.ReactNode = null;
  if (d1 && d2) {
    const a = new Date(d1);
    const b = new Date(d2);
    const lo = a <= b ? a : b;
    const hi = a <= b ? b : a;
    const totalDays = Math.round((hi.getTime() - lo.getTime()) / DAY);
    const { years, months, days } = diffYMD(lo, hi);
    diffBody = (
      <div className="space-y-2">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
          <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Selisih total</p>
          <p className="text-xl font-bold text-[var(--color-primary)]">{totalDays.toLocaleString("id-ID")} hari</p>
        </div>
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
          <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Rincian</p>
          <p className="font-bold">{years} tahun, {months} bulan, {days} hari</p>
        </div>
      </div>
    );
  }

  let addBody: React.ReactNode = null;
  if (base && delta !== "" && !Number.isNaN(Number(delta))) {
    const r = new Date(new Date(base).getTime() + Number(delta) * DAY);
    addBody = (
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
        <p className="text-[10px] uppercase tracking-wide text-[var(--color-text-muted)]">Hasil tanggal</p>
        <p className="font-bold">
          {r.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-3 overflow-y-auto text-[var(--color-text)]">
      <section className="space-y-2">
        <h4 className="text-xs font-bold">Selisih Dua Tanggal / Usia</h4>
        <div className="flex items-center gap-1.5">
          <input type="date" value={d1} onChange={(e) => setD1(e.target.value)} className={inputCls} />
          <button type="button" onClick={() => setD1(todayStr())} className={todayBtn}>Hari ini</button>
        </div>
        <div className="flex items-center gap-1.5">
          <input type="date" value={d2} onChange={(e) => setD2(e.target.value)} className={inputCls} />
          <button type="button" onClick={() => setD2(todayStr())} className={todayBtn}>Hari ini</button>
        </div>
        {diffBody ?? <p className="text-center text-[11px] text-[var(--color-text-muted)]">Isi kedua tanggal (utk usia: tgl lahir & hari ini).</p>}
      </section>

      <div className="h-px bg-[var(--color-border)]" />

      <section className="space-y-2">
        <h4 className="text-xs font-bold">Tanggal ± Hari</h4>
        <div className="flex items-center gap-1.5">
          <input type="date" value={base} onChange={(e) => setBase(e.target.value)} className={inputCls} />
          <button type="button" onClick={() => setBase(todayStr())} className={todayBtn}>Hari ini</button>
        </div>
        <input
          type="number"
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          onWheel={(e) => e.currentTarget.blur()}
          placeholder="Tambah/kurang hari (mis. 100 atau -30)"
          className={inputCls}
        />
        {addBody}
      </section>
    </div>
  );
}
