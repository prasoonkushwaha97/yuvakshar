"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCms } from "@/store/CmsContext";
import { getUserSettings, updateUserSettings } from "@/lib/actions/settingsActions";
import {
  DEFAULT_APPEARANCE,
  PREFERENCE_KEYS,
  applyAppearanceToDocument,
  applyResolvedThemeToDom,
  getThemeStorageKey,
  normalizeAppearance,
  parseStoredThemeRecord,
  readStoredAppearance,
  readStoredThemeRecord,
  reconcileThemeRecords,
  resolveTheme,
  setActiveThemeUserPointer,
  writeStoredThemeRecord,
  writeThemeCookie,
  type AppearancePreferences,
  type ResolvedTheme,
  type StoredThemeRecord,
  type ThemePreference,
} from "@/lib/preferences/userPreferences";

export type AppearanceSyncStatus = "idle" | "saving" | "saved" | "error";

interface AppearanceContextValue {
  appearance: AppearancePreferences;
  /** Canonical stored user choice: "light" | "dark" | "system" */
  theme: ThemePreference;
  /** Actual currently rendered theme: "light" | "dark" */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
  setAppearance: (next: AppearancePreferences, opts?: { sync?: boolean }) => void;
  updateAppearance: (patch: Partial<AppearancePreferences>, opts?: { sync?: boolean }) => void;
  persistAppearanceToServer: (next: AppearancePreferences) => Promise<boolean>;
  syncStatus: AppearanceSyncStatus;
  hydrated: boolean;
}

const AppearanceContext = createContext<AppearanceContextValue | undefined>(undefined);

const THEME_CYCLE_ORDER: readonly ThemePreference[] = ["light", "dark", "system"];

function extractRemoteThemeRecord(settings: unknown): StoredThemeRecord | null {
  if (!settings || typeof settings !== "object") return null;
  const s = settings as Record<string, unknown>;
  const app = s.appearance && typeof s.appearance === "object"
    ? (s.appearance as Record<string, unknown>)
    : null;
  if (!app) return null;
  const rawTheme = app.theme;
  if (rawTheme !== "light" && rawTheme !== "dark" && rawTheme !== "system") return null;
  const explicitTs =
    typeof app.themeUpdatedAt === "number" && Number.isFinite(app.themeUpdatedAt)
      ? app.themeUpdatedAt
      : 0;
  const rowTs =
    typeof s.updated_at === "string" ? Date.parse(s.updated_at) || 0 : 0;
  return {
    v: 2,
    theme: rawTheme,
    updatedAt: explicitTs || rowTs || 0,
  };
}

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useCms();
  const activeUserId = currentUser?.id ?? null;

  const [appearance, setAppearanceState] = useState<AppearancePreferences>(DEFAULT_APPEARANCE);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [hydrated, setHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<AppearanceSyncStatus>("idle");

  const activeUserIdRef = useRef<string | null>(activeUserId);
  const hydratedRef = useRef(false);
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  const pendingMutationAtRef = useRef(0);
  const requestSeqRef = useRef(0);
  const pendingOfflineSyncRef = useRef<{ userId: string; prefs: AppearancePreferences } | null>(
    null
  );
  const appearanceRef = useRef<AppearancePreferences>(DEFAULT_APPEARANCE);

  useEffect(() => {
    activeUserIdRef.current = activeUserId;
  }, [activeUserId]);

  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  const persistAppearanceToServer = useCallback(async (next: AppearancePreferences): Promise<boolean> => {
    const uid = activeUserIdRef.current;
    if (!uid) {
      setSyncStatus("idle");
      return true;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      pendingOfflineSyncRef.current = { userId: uid, prefs: next };
      setSyncStatus("error");
      return false;
    }

    const seq = ++requestSeqRef.current;
    setSyncStatus("saving");
    try {
      await updateUserSettings("appearance", next as unknown as Record<string, unknown>);
      if (seq === requestSeqRef.current && activeUserIdRef.current === uid) {
        if (pendingOfflineSyncRef.current?.userId === uid) {
          pendingOfflineSyncRef.current = null;
        }
        setSyncStatus("saved");
      }
      return true;
    } catch {
      if (seq === requestSeqRef.current && activeUserIdRef.current === uid) {
        pendingOfflineSyncRef.current = { userId: uid, prefs: next };
        setSyncStatus("error");
      }
      return false;
    }
  }, []);

  // 1. Initial mount hydration & account-switch reconciliation (eliminates mount race!)
  useEffect(() => {
    const isInitialMount = !hydratedRef.current;
    const userChanged = prevUserIdRef.current !== activeUserId;
    if (!isInitialMount && !userChanged) return;

    prevUserIdRef.current = activeUserId;
    setActiveThemeUserPointer(activeUserId);

    const localStored = readStoredAppearance(activeUserId);
    const localRecord = readStoredThemeRecord(activeUserId);

    // Apply immediately from the active scope's local cache (zero cross-account leakage)
    const nextResolved = applyAppearanceToDocument(localStored, {
      userId: activeUserId,
      persist: false,
    });
    writeThemeCookie(localStored.theme);
    setAppearanceState(localStored);
    setResolvedTheme(nextResolved);

    if (isInitialMount) {
      hydratedRef.current = true;
      setHydrated(true);
    }

    // Guests stay purely device-scoped; authenticated users reconcile with server
    if (!activeUserId) {
      pendingMutationAtRef.current = 0;
      setSyncStatus("idle");
      return;
    }

    const syncSeq = ++requestSeqRef.current;
    let active = true;

    async function reconcileFromServer() {
      try {
        const settings = await getUserSettings();
        if (!active || syncSeq !== requestSeqRef.current || activeUserIdRef.current !== activeUserId) {
          return;
        }
        const remoteRecord = extractRemoteThemeRecord(settings);
        const { winner, shouldPushToServer } = reconcileThemeRecords(
          localRecord,
          remoteRecord,
          pendingMutationAtRef.current
        );

        const mergedRemoteApp =
          settings?.appearance && typeof settings.appearance === "object"
            ? normalizeAppearance(settings.appearance)
            : localStored;

        const reconciled: AppearancePreferences = {
          ...mergedRemoteApp,
          theme: winner.theme,
          themeUpdatedAt: winner.updatedAt || mergedRemoteApp.themeUpdatedAt || Date.now(),
        };

        const resolved = applyAppearanceToDocument(reconciled, {
          userId: activeUserId,
          updatedAt: reconciled.themeUpdatedAt,
          persist: true,
        });
        setAppearanceState(reconciled);
        setResolvedTheme(resolved);

        if (shouldPushToServer && activeUserId) {
          await updateUserSettings("appearance", reconciled as unknown as Record<string, unknown>);
        }
      } catch {
        // Offline or auth race: keep locally cached account preference intact — NEVER reset to dark!
      }
    }

    reconcileFromServer();
    return () => {
      active = false;
    };
  }, [activeUserId]);

  // 2. OS color-scheme listener — strictly guarded by `hydrated` AND `theme === "system"`
  useEffect(() => {
    if (!hydrated) return;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    if (appearance.theme !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      const resolved: ResolvedTheme = mq.matches ? "dark" : "light";
      applyResolvedThemeToDom("system", resolved);
      setResolvedTheme(resolved);
    };
    handleChange();
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, [hydrated, appearance.theme]);

  // 3. Cross-tab synchronization (scoped key + appearance key; never triggers redundant server write)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      const currentKey = getThemeStorageKey(activeUserIdRef.current);
      if (e.key === currentKey && e.newValue) {
        const record = parseStoredThemeRecord(e.newValue);
        if (!record) return;
        const next: AppearancePreferences = {
          ...appearanceRef.current,
          theme: record.theme,
          themeUpdatedAt: record.updatedAt || Date.now(),
        };
        const resolved = applyAppearanceToDocument(next, {
          userId: activeUserIdRef.current,
          persist: false,
        });
        writeThemeCookie(record.theme);
        setAppearanceState(next);
        setResolvedTheme(resolved);
      } else if (e.key === PREFERENCE_KEYS.appearance && e.newValue) {
        try {
          const parsed = normalizeAppearance(JSON.parse(e.newValue));
          const resolved = applyAppearanceToDocument(parsed, {
            userId: activeUserIdRef.current,
            persist: false,
          });
          setAppearanceState(parsed);
          setResolvedTheme(resolved);
        } catch {
          // ignore malformed storage value
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 4. Retry pending preference sync when network connectivity returns
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOnline = () => {
      const pending = pendingOfflineSyncRef.current;
      if (pending && pending.userId === activeUserIdRef.current) {
        void persistAppearanceToServer(pending.prefs);
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [persistAppearanceToServer]);

  const commitAppearance = useCallback(
    (next: AppearancePreferences, sync = true) => {
      const now = Date.now();
      const normalized: AppearancePreferences = {
        ...normalizeAppearance(next),
        themeUpdatedAt: now,
      };
      pendingMutationAtRef.current = now;

      const resolved = applyAppearanceToDocument(normalized, {
        userId: activeUserIdRef.current,
        updatedAt: now,
        persist: true,
      });
      writeStoredThemeRecord(normalized.theme, activeUserIdRef.current, now);
      setAppearanceState(normalized);
      setResolvedTheme(resolved);

      if (sync && activeUserIdRef.current) {
        void persistAppearanceToServer(normalized);
      }
    },
    [persistAppearanceToServer]
  );

  const setAppearance = useCallback(
    (next: AppearancePreferences, opts?: { sync?: boolean }) => {
      commitAppearance(next, opts?.sync !== false);
    },
    [commitAppearance]
  );

  const updateAppearance = useCallback(
    (patch: Partial<AppearancePreferences>, opts?: { sync?: boolean }) => {
      const next = normalizeAppearance({ ...appearanceRef.current, ...patch });
      commitAppearance(next, opts?.sync !== false);
    },
    [commitAppearance]
  );

  const setTheme = useCallback(
    (theme: ThemePreference) => {
      updateAppearance({ theme });
    },
    [updateAppearance]
  );

  const cycleTheme = useCallback(() => {
    const current = appearanceRef.current.theme;
    const next = THEME_CYCLE_ORDER[(THEME_CYCLE_ORDER.indexOf(current) + 1) % THEME_CYCLE_ORDER.length];
    updateAppearance({ theme: next });
  }, [updateAppearance]);

  const value = useMemo<AppearanceContextValue>(
    () => ({
      appearance,
      theme: appearance.theme,
      resolvedTheme: hydrated ? resolvedTheme : resolveTheme(appearance.theme),
      setTheme,
      cycleTheme,
      setAppearance,
      updateAppearance,
      persistAppearanceToServer,
      syncStatus,
      hydrated,
    }),
    [
      appearance,
      resolvedTheme,
      hydrated,
      setTheme,
      cycleTheme,
      setAppearance,
      updateAppearance,
      persistAppearanceToServer,
      syncStatus,
    ]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance must be used within an AppearanceProvider");
  }
  return ctx;
}
