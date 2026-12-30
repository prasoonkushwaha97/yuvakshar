"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_APPEARANCE,
  PREFERENCE_KEYS,
  applyAppearanceToDocument,
  normalizeAppearance,
  readStoredAppearance,
  type AppearancePreferences,
  type ThemePreference,
} from "@/lib/preferences/userPreferences";

interface AppearanceContextValue {
  appearance: AppearancePreferences;
  setAppearance: (next: AppearancePreferences) => void;
  updateAppearance: (patch: Partial<AppearancePreferences>) => void;
  setTheme: (theme: ThemePreference) => void;
  hydrated: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue | undefined>(undefined);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearancePreferences>(DEFAULT_APPEARANCE);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from unified localStorage once mounted
  useEffect(() => {
    const stored = readStoredAppearance();
    setAppearanceState(stored);
    applyAppearanceToDocument(stored);
    setHydrated(true);
  }, []);

  // Keep OS color-scheme changes synced while in "system" mode
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    if (appearance.theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      document.documentElement.classList.toggle("dark", mq.matches);
    };
    handleChange();
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, [appearance.theme]);

  // Synchronize changes across browser tabs
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFERENCE_KEYS.appearance && e.newValue) {
        try {
          const parsed = normalizeAppearance(JSON.parse(e.newValue));
          setAppearanceState(parsed);
          applyAppearanceToDocument(parsed);
        } catch {
          // ignore invalid JSON
        }
      } else if (e.key === PREFERENCE_KEYS.theme && e.newValue) {
        const next = { ...readStoredAppearance(), theme: normalizeAppearance({ theme: e.newValue }).theme };
        setAppearanceState(next);
        applyAppearanceToDocument(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setAppearance = useCallback((next: AppearancePreferences) => {
    const normalized = normalizeAppearance(next);
    setAppearanceState(normalized);
    applyAppearanceToDocument(normalized);
  }, []);

  const updateAppearance = useCallback((patch: Partial<AppearancePreferences>) => {
    setAppearanceState((prev) => {
      const next = normalizeAppearance({ ...prev, ...patch });
      applyAppearanceToDocument(next);
      return next;
    });
  }, []);

  const setTheme = useCallback(
    (theme: ThemePreference) => {
      updateAppearance({ theme });
    },
    [updateAppearance]
  );

  return (
    <AppearanceContext.Provider
      value={{ appearance, setAppearance, updateAppearance, setTheme, hydrated }}
    >
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance must be used within an AppearanceProvider");
  }
  return ctx;
}
