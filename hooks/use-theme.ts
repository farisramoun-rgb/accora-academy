"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { THEMES, type ThemeId } from "@/lib/themes";

export function useThemeToggle() {
  const { theme, setTheme, resolvedTheme, themes } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = (mounted ? theme : "light") as ThemeId;

  const cycle = () => {
    const currentIndex = THEMES.findIndex((t) => t.id === currentTheme);
    const nextIndex = (currentIndex + 1) % THEMES.length;
    const nextTheme = THEMES[nextIndex];
    setTheme(nextTheme.id);
  };

  const cyclePrevious = () => {
    const currentIndex = THEMES.findIndex((t) => t.id === currentTheme);
    const prevIndex = (currentIndex - 1 + THEMES.length) % THEMES.length;
    const prevTheme = THEMES[prevIndex];
    setTheme(prevTheme.id);
  };

  return {
    theme: currentTheme,
    setTheme,
    cycle,
    cyclePrevious,
    themes: THEMES,
    mounted,
    isDark: currentTheme === "dark" || currentTheme === "midnight",
  };
}
