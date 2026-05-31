"use client";

import { useState, useMemo } from "react";

const INITIAL_EVENTS = [
  { sortYear: 1998, date: "Mei 1998", title: "Era Reformasi", desc: "Berakhirnya masa Orde Baru (Presiden Soeharto) dan dimulainya era Reformasi." },
  { sortYear: 1965, date: "30 Sep 1965", title: "Peristiwa G30S/PKI", desc: "Gerakan 30 September yang memicu pergantian kekuasaan ke masa Orde Baru." },
  { sortYear: 1955, date: "18-24 Apr 1955", title: "Konferensi Asia Afrika", desc: "KAA diselenggarakan di Bandung, mempertemukan 29 negara Asia-Afrika." },
  { sortYear: 1949, date: "27 Des 1949", title: "Pengakuan Kedaulatan", desc: "Belanda resmi mengakui kedaulatan Indonesia lewat Konferensi Meja Bundar (KMB)." },
  { sortYear: 1945, date: "17 Ags 1945", title: "Kemerdekaan RI", desc: "Pembacaan teks Proklamasi Kemerdekaan Indonesia oleh Soekarno-Hatta." },
  { sortYear: 1942, date: "8 Mar 1942", title: "Penjajahan Jepang", desc: "Pemerintah Hindia Belanda menyerah tanpa syarat kepada Jepang di Kalijati." },
  { sortYear: 1928, date: "28 Okt 1928", title: "Sumpah Pemuda", desc: "Kongres Pemuda II yang melahirkan ikrar bertumpah darah, berbangsa, dan berbahasa satu." },
  { sortYear: 1908, date: "20 Mei 1908", title: "Budi Utomo", desc: "Berdirinya organisasi pergerakan nasional pertama (diperingati sebagai Hari Kebangkitan Nasional)." },
  { sortYear: 1825, date: "1825 - 1830", title: "Perang Diponegoro", desc: "Perang besar melawan penjajahan Belanda di tanah Jawa yang dipimpin Pangeran Diponegoro." },
  { sortYear: 1602, date: "20 Mar 1602", title: "VOC Didirikan", desc: "Kongsi Dagang Hindia Timur Belanda (VOC) dibentuk untuk memonopoli rempah-rempah." },
  { sortYear: 1511, date: "Agustus 1511", title: "Portugis di Malaka", desc: "Kejatuhan pusat perdagangan Kesultanan Malaka ke tangan armada Portugis (Afonso de Albuquerque)." },
  { sortYear: 1293, date: "10 Nov 1293", title: "Majapahit Didirikan", desc: "Raden Wijaya dinobatkan sebagai Raja pertama Kerajaan Nusantara Majapahit." },
  { sortYear: 683, date: "Abad ke-7", title: "Kedatuan Sriwijaya", desc: "Prasasti Kedukan Bukit (683 M) mencatat awal kejayaan armada maritim Sriwijaya di Nusantara." }
];

export default function HistoryTimelineExtension() {
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const filteredEvents = useMemo(() => {
    const result = INITIAL_EVENTS.filter(
      (ev) =>
        ev.title.toLowerCase().includes(search.toLowerCase()) ||
        ev.desc.toLowerCase().includes(search.toLowerCase()) ||
        ev.date.toLowerCase().includes(search.toLowerCase()) ||
        ev.sortYear.toString().includes(search)
    );

    result.sort((a, b) => {
      if (sortOrder === "desc") {
        return b.sortYear - a.sortYear;
      } else {
        return a.sortYear - b.sortYear;
      }
    });

    return result;
  }, [search, sortOrder]);

  return (
    <div className="flex h-full w-full flex-col p-3 gap-3">
      <h3 className="text-sm font-bold text-[var(--color-text)] text-center">Garis Waktu Sejarah Indonesia</h3>
      
      {/* Search & Sort Controls */}
      <div className="flex flex-col gap-2 shrink-0">
        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="w-4 h-4 text-[var(--color-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35M16.65 16.65A7.5 7.5 0 1110.5 3a7.5 7.5 0 016.15 13.65z" />
            </svg>
          </div>
          <input
            type="text"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[var(--color-surface-light)] border border-[var(--color-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] text-[var(--color-text)] transition-shadow"
            placeholder="Cari peristiwa atau tahun..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <button 
          onClick={() => setSortOrder(prev => prev === "desc" ? "asc" : "desc")}
          className="flex items-center justify-center gap-1.5 w-full py-1.5 text-xs font-semibold bg-[var(--color-surface-light)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg text-[var(--color-text)] transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
          </svg>
          {sortOrder === "desc" ? "Urutkan: Terbaru ke Terlama" : "Urutkan: Terlama ke Terbaru"}
        </button>
      </div>

      {/* Timeline List */}
      <div className="flex-1 overflow-y-auto min-h-0 max-h-[300px] sm:max-h-[400px] pr-2 relative mt-2 rounded-lg custom-scrollbar">
        {filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <span className="text-3xl mb-2">🕵️</span>
            <p className="text-sm text-[var(--color-text-muted)]">Peristiwa tidak ditemukan.</p>
          </div>
        ) : (
          <>
            <div className="absolute left-[85px] top-2 bottom-0 w-[2px] bg-gradient-to-b from-[var(--color-primary)] to-[var(--color-border)] opacity-30"></div>
            <div className="space-y-4 relative z-10 pb-4">
              {filteredEvents.map((ev, i) => (
                <div key={i} className="flex gap-3 items-start group">
                  <div className="w-[85px] shrink-0 text-right">
                    <span className="inline-block font-black text-[10px] bg-[var(--color-primary)]/10 text-[var(--color-primary)] px-2 py-1 rounded-md shadow-sm border border-[var(--color-primary)]/20 transition-transform group-hover:scale-105">
                      {ev.date}
                    </span>
                  </div>
                  <div className="w-2.5 h-2.5 rounded-full bg-[var(--color-surface-light)] border-2 border-[var(--color-primary)] shrink-0 mt-2 -ml-[18px] shadow-[0_0_0_2px_var(--color-surface)] group-hover:bg-[var(--color-primary)] transition-colors"></div>
                  <div className="flex-1 bg-[var(--color-surface-light)] border border-[var(--color-border)] rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow group-hover:border-[var(--color-primary)]/40 cursor-default">
                    <h4 className="text-sm font-bold text-[var(--color-text)] leading-tight">{ev.title}</h4>
                    <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5 leading-relaxed">{ev.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
