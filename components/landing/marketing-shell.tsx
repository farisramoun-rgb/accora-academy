"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useThemeToggle } from "@/hooks/use-theme";

/**
 * Wraps the marketing site in the app's real 6-theme system (light/dark/ocean/forest/sunset/
 * midnight — the same ThemeToggle used in the dashboard). The extra "Neural Noir" treatment
 * (dot-grid, glass cards, Playfair headlines) layers on top specifically for the two dark-family
 * themes (dark/midnight) via the `.neural-noir` class; the other four themes render with their
 * own existing colors, unchanged.
 */
export function MarketingShell({ children, className }: { children: ReactNode; className?: string }) {
  const { isDark } = useThemeToggle();

  return (
    <div className={cn(isDark && "neural-noir", "min-h-screen flex flex-col bg-background text-foreground", className)}>
      {children}
    </div>
  );
}
