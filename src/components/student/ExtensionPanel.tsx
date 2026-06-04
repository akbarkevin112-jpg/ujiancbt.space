"use client";

import { useState, useEffect, lazy, Suspense } from "react";
import { AVAILABLE_EXTENSIONS } from "@/lib/extensions";

// Lazy load extensions so they don't bloat the main bundle unless opened
const Calculator = lazy(() => import("@/components/extensions/CalculatorExtension"));
const Scratchpad = lazy(() => import("@/components/extensions/ScratchpadExtension"));
const WorldMap = lazy(() => import("@/components/extensions/WorldMapExtension"));
const PeriodicTable = lazy(() => import("@/components/extensions/PeriodicTableExtension"));
const Stopwatch = lazy(() => import("@/components/extensions/StopwatchExtension"));
const UnitConverter = lazy(() => import("@/components/extensions/UnitConverterExtension"));
const DrawingBoard = lazy(() => import("@/components/extensions/DrawingBoardExtension"));
const MultiplicationTable = lazy(() => import("@/components/extensions/MultiplicationTableExtension"));
const PhysicsConstants = lazy(() => import("@/components/extensions/PhysicsConstantsExtension"));
const FormulaSheet = lazy(() => import("@/components/extensions/FormulaSheetExtension"));
const CharacterMap = lazy(() => import("@/components/extensions/CharacterMapExtension"));
const TrigTable = lazy(() => import("@/components/extensions/TrigTableExtension"));
const PrimeNumbers = lazy(() => import("@/components/extensions/PrimeNumbersExtension"));
const LogTable = lazy(() => import("@/components/extensions/LogTableExtension"));
const CurrencyTable = lazy(() => import("@/components/extensions/CurrencyTableExtension"));
const NumberLine = lazy(() => import("@/components/extensions/NumberLineExtension"));
const ScientificCalculator = lazy(() => import("@/components/extensions/ScientificCalculatorExtension"));
const GraphPlotter = lazy(() => import("@/components/extensions/GraphPlotterExtension"));
const MoleculeViewer = lazy(() => import("@/components/extensions/MoleculeViewerExtension"));
const IndonesiaMap = lazy(() => import("@/components/extensions/IndonesiaMapExtension"));
const HistoryTimeline = lazy(() => import("@/components/extensions/HistoryTimelineExtension"));
const EconomyCalculator = lazy(() => import("@/components/extensions/EconomyCalculatorExtension"));
const CountryProfiles = lazy(() => import("@/components/extensions/CountryProfilesExtension"));
const Highlighter = lazy(() => import("@/components/extensions/HighlighterExtension"));
const DigitalRuler = lazy(() => import("@/components/extensions/DigitalRulerExtension"));
const KbbiDictionary = lazy(() => import("@/components/extensions/KbbiDictionaryExtension"));
const EnIdDictionary = lazy(() => import("@/components/extensions/EnIdDictionaryExtension"));
const StatisticsCalculator = lazy(() => import("@/components/extensions/StatisticsCalculatorExtension"));
const QuadraticSolver = lazy(() => import("@/components/extensions/QuadraticSolverExtension"));
const GcdLcm = lazy(() => import("@/components/extensions/GcdLcmExtension"));
const NumberBaseConverter = lazy(() => import("@/components/extensions/NumberBaseConverterExtension"));
const AsciiTable = lazy(() => import("@/components/extensions/AsciiTableExtension"));
const DateCalculator = lazy(() => import("@/components/extensions/DateCalculatorExtension"));
const MolarMass = lazy(() => import("@/components/extensions/MolarMassExtension"));
const Protractor = lazy(() => import("@/components/extensions/ProtractorExtension"));

interface ExtensionPanelProps {
  extensionId: string;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

const MIN_W = 240;
const MIN_H = 200;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

interface Interaction {
  mode: "move" | "resize";
  sx: number;
  sy: number;
  px: number;
  py: number;
  pw: number;
  ph: number;
}

export default function ExtensionPanel({ extensionId, onClose, zIndex, onFocus }: ExtensionPanelProps) {
  const ext = AVAILABLE_EXTENSIONS.find((e) => e.id === extensionId);

  const [box, setBox] = useState({ x: 100, y: 100, w: 320, h: 440 });
  const [minimized, setMinimized] = useState(false);
  const [drag, setDrag] = useState<Interaction | null>(null);

  // Ukuran & posisi awal: menyesuaikan layar + selalu di dalam viewport (cascade).
  useEffect(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(360, vw - 24);
    const h = Math.min(460, vh - 24);
    const offset = Math.floor(Math.random() * 60);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBox({
      w,
      h,
      x: clamp(80 + offset, 8, Math.max(8, vw - w - 8)),
      y: clamp(72 + offset, 8, Math.max(8, vh - h - 8)),
    });
  }, []);

  const startMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    onFocus();
    setDrag({ mode: "move", sx: e.clientX, sy: e.clientY, px: box.x, py: box.y, pw: box.w, ph: box.h });
  };
  const startResize = (e: React.PointerEvent) => {
    e.stopPropagation();
    onFocus();
    setDrag({ mode: "resize", sx: e.clientX, sy: e.clientY, px: box.x, py: box.y, pw: box.w, ph: box.h });
  };

  // Pasang listener gerak/lepas hanya saat sedang menyeret/mengubah ukuran.
  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - drag.sx;
      const dy = e.clientY - drag.sy;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (drag.mode === "move") {
        setBox((b) => ({ ...b, x: clamp(drag.px + dx, 0, vw - 48), y: clamp(drag.py + dy, 0, vh - 48) }));
      } else {
        setBox((b) => ({ ...b, w: clamp(drag.pw + dx, MIN_W, vw - 16), h: clamp(drag.ph + dy, MIN_H, vh - 16) }));
      }
    };
    const onUp = () => setDrag(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [drag]);

  if (!ext) return null;

  return (
    <div
      onMouseDown={onFocus}
      style={{
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.w}px`,
        height: minimized ? undefined : `${box.h}px`,
        zIndex,
      }}
      className="fixed flex flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
    >
      {/* Header (drag) */}
      <div
        onPointerDown={startMove}
        style={{ touchAction: "none" }}
        className="flex shrink-0 cursor-grab items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex min-w-0 select-none items-center gap-2">
          <span className="shrink-0 text-lg">{ext.icon}</span>
          <span className="truncate text-sm font-bold text-[var(--color-text)]">{ext.label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMinimized((m) => !m);
            }}
            aria-label={minimized ? "Perbesar" : "Perkecil"}
            title={minimized ? "Perbesar" : "Perkecil"}
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-border)] hover:text-[var(--color-text)]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              {minimized ? (
                <path d="M3 5.75A.75.75 0 0 1 3.75 5h12.5a.75.75 0 0 1 0 1.5H3.75A.75.75 0 0 1 3 5.75ZM3 10a.75.75 0 0 1 .75-.75h12.5a.75.75 0 0 1 0 1.5H3.75A.75.75 0 0 1 3 10Z" />
              ) : (
                <path d="M4 10.75a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H4.75a.75.75 0 0 1-.75-.75Z" />
              )}
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Tutup"
            className="rounded p-1 text-[var(--color-text-muted)] transition-colors hover:bg-red-500/10 hover:text-red-500"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Content */}
      {!minimized && (
        <div
          className="flex-1 overflow-y-auto bg-[var(--color-background)] p-3"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-[var(--color-text-muted)]">Memuat...</div>}>
            {extensionId === "calculator_basic" && <Calculator />}
            {extensionId === "scratch_pad" && <Scratchpad />}
            {extensionId === "world_map" && <WorldMap />}
            {extensionId === "periodic_table" && <PeriodicTable />}
            {extensionId === "stopwatch" && <Stopwatch />}
            {extensionId === "unit_converter" && <UnitConverter />}
            {extensionId === "drawing_board" && <DrawingBoard />}
            {extensionId === "multiplication_table" && <MultiplicationTable />}
            {extensionId === "physics_constants" && <PhysicsConstants />}
            {extensionId === "formula_sheet" && <FormulaSheet />}
            {extensionId === "character_map" && <CharacterMap />}
            {extensionId === "trig_table" && <TrigTable />}
            {extensionId === "prime_numbers" && <PrimeNumbers />}
            {extensionId === "log_table" && <LogTable />}
            {extensionId === "currency_table" && <CurrencyTable />}
            {extensionId === "number_line" && <NumberLine />}
            {extensionId === "calculator_scientific" && <ScientificCalculator />}
            {extensionId === "graph_plotter" && <GraphPlotter />}
            {extensionId === "molecule_viewer" && <MoleculeViewer />}
            {extensionId === "indonesia_map" && <IndonesiaMap />}
            {extensionId === "history_timeline" && <HistoryTimeline />}
            {extensionId === "economy_calculator" && <EconomyCalculator />}
            {extensionId === "country_profiles" && <CountryProfiles />}
            {extensionId === "highlighter" && <Highlighter />}
            {extensionId === "digital_ruler" && <DigitalRuler />}
            {extensionId === "kbbi_dictionary" && <KbbiDictionary />}
            {extensionId === "en_id_dictionary" && <EnIdDictionary />}
            {extensionId === "statistics_calculator" && <StatisticsCalculator />}
            {extensionId === "quadratic_solver" && <QuadraticSolver />}
            {extensionId === "gcd_lcm" && <GcdLcm />}
            {extensionId === "number_base_converter" && <NumberBaseConverter />}
            {extensionId === "ascii_table" && <AsciiTable />}
            {extensionId === "date_calculator" && <DateCalculator />}
            {extensionId === "molar_mass" && <MolarMass />}
            {extensionId === "protractor" && <Protractor />}
          </Suspense>
        </div>
      )}

      {/* Resize handle (pojok kanan-bawah) */}
      {!minimized && (
        <div
          onPointerDown={startResize}
          style={{ touchAction: "none" }}
          aria-label="Ubah ukuran"
          className="absolute bottom-0 right-0 z-10 flex h-5 w-5 cursor-se-resize items-end justify-end p-0.5 text-[var(--color-text-muted)]"
        >
          <svg viewBox="0 0 10 10" fill="currentColor" className="h-2.5 w-2.5">
            <path d="M9 1v8H8V2H1V1h8ZM9 9H6V8h2V6h1v3Z" opacity="0.7" />
          </svg>
        </div>
      )}
    </div>
  );
}
