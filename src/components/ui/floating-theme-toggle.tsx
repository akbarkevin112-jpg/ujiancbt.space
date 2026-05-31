"use client";

import ThemeToggle from "@/components/ui/theme-toggle";

/**
 * Floating theme toggle button positioned at the top-right corner.
 * Used on standalone pages that don't have a DashboardLayout or CbtLayout.
 */
export default function FloatingThemeToggle() {
  return (
    <div className="fixed right-4 top-4 z-50">
      <ThemeToggle />
    </div>
  );
}
