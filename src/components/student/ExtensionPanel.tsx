"use client";

import { useState, useRef, useEffect, lazy, Suspense, useCallback } from "react";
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

interface ExtensionPanelProps {
  extensionId: string;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
}

export default function ExtensionPanel({
  extensionId,
  onClose,
  zIndex,
  onFocus,
}: ExtensionPanelProps) {
  const ext = AVAILABLE_EXTENSIONS.find((e) => e.id === extensionId);
  
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Posisikan awal secara acak agar tidak menumpuk persis
  useEffect(() => {
    const offset = Math.floor(Math.random() * 50);
// eslint-disable-next-line react-hooks/set-state-in-effect
    setPosition({ x: 100 + offset, y: 100 + offset });
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    onFocus();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) {
      setPosition({
        x: Math.max(0, e.clientX - dragStart.x),
        y: Math.max(0, e.clientY - dragStart.y),
      });
    }
  }, [dragStart.x, dragStart.y, isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    } else {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  if (!ext) return null;

  return (
    <div
      ref={panelRef}
      onMouseDown={onFocus}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex,
      }}
      className={`fixed flex flex-col w-80 min-h-[250px] max-h-[80vh] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl transition-shadow ${
        isDragging ? "shadow-[var(--color-primary-light)]/20" : ""
      }`}
    >
      {/* Panel Header (Draggable) */}
      <div
        onMouseDown={handleMouseDown}
        className="flex cursor-grab items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 select-none">
          <span className="text-lg">{ext.icon}</span>
          <span className="text-sm font-bold text-[var(--color-text)]">{ext.label}</span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="rounded p-1 text-[var(--color-text-muted)] hover:bg-red-500/10 hover:text-red-500 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        </button>
      </div>

      {/* Panel Content Area */}
      <div className="flex-1 bg-[var(--color-background)] p-3 overflow-y-auto" onMouseDown={(e) => e.stopPropagation()}>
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
        </Suspense>
      </div>
    </div>
  );
}
