"use client";

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";

export type FontSize = "sm" | "base" | "lg";
export type Density = "comfortable" | "compact";

const STORAGE_KEYS = {
  sidebarCollapsed: "accora-sidebar-collapsed",
  fontSize: "accora-font-size",
  density: "accora-density",
} as const;

interface PreferencesContextValue {
  mounted: boolean;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (value: boolean) => void;
  // A transient override (e.g. the topic page forcing the sidebar out of the way while
  // fullscreen) — deliberately NOT persisted, so it can never overwrite the user's actual saved
  // sidebar preference in localStorage.
  forceSidebarCollapsed: boolean;
  setForceSidebarCollapsed: (value: boolean) => void;
  fontSize: FontSize;
  setFontSize: (value: FontSize) => void;
  density: Density;
  setDensity: (value: Density) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

// Reads are wrapped in an (immediately-resolved) async function rather than called directly in
// the effect body — localStorage is only available client-side, so this can't run during the
// server render or the client's hydration render without a mismatch; deferring by a microtask
// keeps it strictly post-hydration, same intent as the mounted-flag pattern used elsewhere.
async function readStoredPreferences() {
  return {
    sidebarCollapsed: window.localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === "true",
    fontSize: (window.localStorage.getItem(STORAGE_KEYS.fontSize) as FontSize) || "base",
    density: (window.localStorage.getItem(STORAGE_KEYS.density) as Density) || "comfortable",
  };
}

// A single shared context (rather than each consumer reading localStorage independently) so
// the Sidebar and the Settings > Appearance panel — mounted side by side in the dashboard
// layout — stay in sync the moment either one changes a preference.
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [forceSidebarCollapsed, setForceSidebarCollapsed] = useState(false);
  const [fontSize, setFontSizeState] = useState<FontSize>("base");
  const [density, setDensityState] = useState<Density>("comfortable");

  useEffect(() => {
    readStoredPreferences().then((stored) => {
      setSidebarCollapsedState(stored.sidebarCollapsed);
      setFontSizeState(stored.fontSize);
      setDensityState(stored.density);
      setMounted(true);
    });
  }, []);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.setAttribute("data-font-size", fontSize);
    document.documentElement.classList.toggle("density-compact", density === "compact");
  }, [mounted, fontSize, density]);

  const setSidebarCollapsed = useCallback((value: boolean) => {
    setSidebarCollapsedState(value);
    window.localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, String(value));
  }, []);

  const setFontSize = useCallback((value: FontSize) => {
    setFontSizeState(value);
    window.localStorage.setItem(STORAGE_KEYS.fontSize, value);
  }, []);

  const setDensity = useCallback((value: Density) => {
    setDensityState(value);
    window.localStorage.setItem(STORAGE_KEYS.density, value);
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        mounted,
        sidebarCollapsed,
        setSidebarCollapsed,
        forceSidebarCollapsed,
        setForceSidebarCollapsed,
        fontSize,
        setFontSize,
        density,
        setDensity,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return ctx;
}
