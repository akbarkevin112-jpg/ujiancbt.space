import clsx from "clsx";

/** Nama situs: "ujian" navy, "cbt" biru logo, ".space" abu. `light` untuk latar gelap. */
export default function Wordmark({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={clsx("font-semibold tracking-[-0.01em]", className)}>
      <span className={light ? "text-white" : "text-[var(--color-nav)] dark:text-white"}>ujian</span>
      <span className={light ? "text-white" : "text-[var(--color-primary)] dark:text-[var(--color-primary-light)]"}>cbt</span>
      <span className={light ? "text-[#AEB7DA]" : "text-[var(--color-text-muted)]"}>.space</span>
    </span>
  );
}
