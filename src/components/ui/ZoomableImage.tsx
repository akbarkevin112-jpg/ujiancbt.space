/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface ZoomableImageProps {
  src: string;
  alt?: string;
  /** Kelas untuk <img> thumbnail (ukuran/tampilan). */
  className?: string;
  /** Kelas untuk pembungkus (mis. margin/letak). */
  wrapperClassName?: string;
  /**
   * "full" = seluruh gambar memicu zoom (gambar soal).
   * "badge" = hanya ikon kecil yang memicu zoom; klik gambar diteruskan ke
   * induk (dipakai untuk gambar di dalam tombol opsi agar tetap bisa dipilih).
   */
  trigger?: "full" | "badge";
}

const MIN = 1;
const MAX = 6;
const clamp = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n * 100) / 100));

const MagnifierIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className}>
    <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Zm7-3a.75.75 0 0 1 .75.75v1.5h1.5a.75.75 0 0 1 0 1.5h-1.5v1.5a.75.75 0 0 1-1.5 0v-1.5h-1.5a.75.75 0 0 1 0-1.5h1.5v-1.5A.75.75 0 0 1 9 6Z" clipRule="evenodd" />
  </svg>
);

/**
 * Gambar yang bisa diperbesar: buka lightbox layar penuh dengan zoom in/out
 * (tombol, scroll, tombol +/-), geser saat ter-zoom, dan tutup (✕ / klik latar /
 * Esc). Berguna untuk grafik, peta, atau tabel pada soal.
 */
export default function ZoomableImage({
  src,
  alt = "",
  className,
  wrapperClassName,
  trigger = "full",
}: ZoomableImageProps) {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ sx: number; sy: number; bx: number; by: number } | null>(null);

  const reset = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    reset();
  }, [reset]);
  const zoomTo = useCallback((next: number) => {
    const ns = clamp(next);
    setScale(ns);
    if (ns === 1) setPos({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "+" || e.key === "=") zoomTo(scale + 0.5);
      else if (e.key === "-" || e.key === "_") zoomTo(scale - 0.5);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close, zoomTo, scale]);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    zoomTo(scale - e.deltaY * 0.0015);
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return;
    drag.current = { sx: e.clientX, sy: e.clientY, bx: pos.x, by: pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos({ x: drag.current.bx + (e.clientX - drag.current.sx), y: drag.current.by + (e.clientY - drag.current.sy) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const ctrlBtn =
    "flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-40";

  const lightbox =
    open &&
    createPortal(
      <div
        className="fixed inset-0 z-[10000] flex flex-col bg-black/90 backdrop-blur-sm"
        onClick={close}
        role="dialog"
        aria-modal="true"
        aria-label="Pratinjau gambar"
      >
        <div className="flex items-center justify-end gap-2 p-3" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => zoomTo(scale - 0.5)} disabled={scale <= MIN} aria-label="Perkecil" className={ctrlBtn}>
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path d="M5 9.25a.75.75 0 0 0 0 1.5h10a.75.75 0 0 0 0-1.5H5Z" /></svg>
          </button>
          <span className="min-w-14 text-center text-sm font-semibold text-white tabular-nums">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => zoomTo(scale + 0.5)} disabled={scale >= MAX} aria-label="Perbesar" className={ctrlBtn}>
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path d="M10 4.25a.75.75 0 0 1 .75.75v4.25H15a.75.75 0 0 1 0 1.5h-4.25V15a.75.75 0 0 1-1.5 0v-4.25H5a.75.75 0 0 1 0-1.5h4.25V5a.75.75 0 0 1 .75-.75Z" /></svg>
          </button>
          <button type="button" onClick={reset} className="h-10 rounded-lg bg-white/10 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/20">
            Reset
          </button>
          <button type="button" onClick={close} aria-label="Tutup" className={ctrlBtn}>
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-hidden p-4" onWheel={onWheel}>
          <img
            src={src}
            alt={alt}
            draggable={false}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            style={{
              transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
              cursor: scale > 1 ? "grab" : "default",
              touchAction: "none",
            }}
            className="max-h-full max-w-full select-none object-contain"
          />
        </div>

        <p className="pb-4 text-center text-xs text-white/50" onClick={(e) => e.stopPropagation()}>
          Scroll / tombol +/− untuk zoom · seret untuk geser · Esc untuk tutup
        </p>
      </div>,
      document.body
    );

  // Mode "badge": gambar polos (klik diteruskan ke induk), hanya ikon kecil yg zoom.
  if (trigger === "badge") {
    return (
      <span className={`relative inline-block ${wrapperClassName ?? ""}`}>
        <img src={src} alt={alt} draggable={false} className={className} />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          aria-label="Perbesar gambar"
          title="Perbesar gambar"
          className="absolute bottom-1.5 right-1.5 flex items-center justify-center rounded-md bg-black/60 p-1.5 text-white transition-colors hover:bg-black/80"
        >
          <MagnifierIcon className="h-4 w-4" />
        </button>
        {lightbox}
      </span>
    );
  }

  // Mode "full": seluruh gambar memicu zoom.
  return (
    <>
      <span
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-label="Perbesar gambar"
        title="Klik untuk memperbesar"
        className={`group relative inline-block cursor-zoom-in ${wrapperClassName ?? ""}`}
      >
        <img src={src} alt={alt} draggable={false} className={className} />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 flex items-center justify-center rounded-md bg-black/55 p-1 text-white opacity-80 transition-opacity group-hover:opacity-100">
          <MagnifierIcon className="h-4 w-4" />
        </span>
      </span>
      {lightbox}
    </>
  );
}
