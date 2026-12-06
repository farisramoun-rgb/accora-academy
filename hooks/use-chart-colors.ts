"use client";

import { useEffect, useState } from "react";

/** Recharts draws stroke colours as SVG attributes, where var() is unreliable — resolve the
 *  theme's chart tokens in JS with a static fallback for the first paint. */
const FALLBACK_CHART_COLORS = ["#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

/** Resolves the theme's `--chart-N` CSS variables into concrete colours for Recharts.
 *
 *  Re-resolves whenever the theme changes: themes are classes on `<html>` (next-themes),
 *  so a MutationObserver on the class attribute catches light/dark/ocean/forest/… switches
 *  and the chart lines/dots repaint in the new theme instead of keeping the old palette. */
export function useChartColors(count: number): string[] {
  const [colors, setColors] = useState(() => FALLBACK_CHART_COLORS.slice(0, Math.max(count, 1)));

  useEffect(() => {
    const resolve = () => {
      const styles = getComputedStyle(document.documentElement);
      const resolved = FALLBACK_CHART_COLORS.map((fallback, i) => {
        const value = styles.getPropertyValue(`--chart-${i + 1}`).trim();
        return value || fallback;
      }).slice(0, Math.max(count, 1));
      setColors((prev) => (prev.join("|") === resolved.join("|") ? prev : resolved));
    };
    resolve();
    const observer = new MutationObserver(resolve);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [count]);

  return colors.slice(0, Math.max(count, 1));
}
