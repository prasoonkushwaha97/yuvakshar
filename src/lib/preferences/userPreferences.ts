/**
 * Single authoritative preference keys, types, defaults, conflict resolution,
 * and DOM applicators for Yuvakshar's unified Theme, Appearance, and Language architecture.
 */

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type FontSizePreference = "small" | "medium" | "large";
export type ReadingWidthPreference = "standard" | "wide";
export type AppLocale = "hi" | "en";

export interface AppearancePreferences {
  theme: ThemePreference;
  fontSize: FontSizePreference;
  readingWidth: ReadingWidthPreference;
  reducedMotion: boolean;
  highContrast: boolean;
  themeUpdatedAt?: number;
}

export interface StoredThemeRecord {
  v: 2;
  theme: ThemePreference;
  updatedAt: number;
}

export const PREFERENCE_KEYS = {
  /** Legacy device-level key (read-only migration fallback + kept synced for legacy listeners) */
  theme: "theme_preference",
  /** Legacy full appearance JSON key (stores fontSize/readingWidth/accessibility + theme) */
  appearance: "yuvakshar_appearance",
  /** Legacy admin theme key (kept only for one-time migration fallback; never written independently) */
  legacyAdminTheme: "yuvakshar_admin_theme",
  /** Canonical versioned guest theme key */
  themeGuest: "yuvakshar:theme:guest",
  /** Canonical versioned authenticated user prefix: yuvakshar:theme:user:<user-id> */
  themeUserPrefix: "yuvakshar:theme:user:",
  /** Non-sensitive pointer tracking the active account scope for zero-flash pre-paint init */
  activeThemeUser: "yuvakshar:theme:active_user",
  /** First-party non-sensitive cookie for SSR / pre-paint restoration */
  themeCookie: "yuvakshar_theme",
  locale: "yuvakshar_locale",
} as const;

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: "system",
  fontSize: "medium",
  readingWidth: "standard",
  reducedMotion: false,
  highContrast: false,
};

export function getThemeStorageKey(userId?: string | null): string {
  const clean = typeof userId === "string" ? userId.trim() : "";
  return clean ? `${PREFERENCE_KEYS.themeUserPrefix}${clean}` : PREFERENCE_KEYS.themeGuest;
}

export function parseThemePreference(value: unknown): ThemePreference | null {
  if (value === "light" || value === "dark" || value === "system") return value;
  return null;
}

export function normalizeTheme(value: unknown): ThemePreference {
  return parseThemePreference(value) ?? "system";
}

export function normalizeFontSize(value: unknown): FontSizePreference {
  if (value === "small" || value === "medium" || value === "large") return value;
  return "medium";
}

export function normalizeReadingWidth(value: unknown): ReadingWidthPreference {
  if (value === "standard" || value === "wide") return value;
  return "standard";
}

export function normalizeLocale(value: unknown): AppLocale {
  return value === "en" ? "en" : "hi";
}

export function normalizeAppearance(raw: unknown): AppearancePreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_APPEARANCE };
  const obj = raw as Record<string, unknown>;
  const ts =
    typeof obj.themeUpdatedAt === "number" && Number.isFinite(obj.themeUpdatedAt)
      ? obj.themeUpdatedAt
      : undefined;
  return {
    theme: normalizeTheme(obj.theme),
    fontSize: normalizeFontSize(obj.fontSize),
    readingWidth: normalizeReadingWidth(obj.readingWidth),
    reducedMotion: Boolean(obj.reducedMotion),
    highContrast: Boolean(obj.highContrast),
    ...(ts ? { themeUpdatedAt: ts } : {}),
  };
}

export function resolveTheme(theme: ThemePreference): ResolvedTheme {
  if (theme === "dark") return "dark";
  if (theme === "light") return "light";
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

export function resolveIsDark(theme: ThemePreference): boolean {
  return resolveTheme(theme) === "dark";
}

export function readThemeCookie(): ThemePreference | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(/(?:^|;\s*)yuvakshar_theme=(light|dark|system)(?:;|$)/);
    return match ? parseThemePreference(match[1]) : null;
  } catch {
    return null;
  }
}

export function writeThemeCookie(theme: ThemePreference): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${PREFERENCE_KEYS.themeCookie}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

export function setActiveThemeUserPointer(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const clean = typeof userId === "string" ? userId.trim() : "";
    if (clean) {
      window.localStorage.setItem(PREFERENCE_KEYS.activeThemeUser, clean);
    } else {
      window.localStorage.removeItem(PREFERENCE_KEYS.activeThemeUser);
    }
  } catch {
    // Ignore storage errors
  }
}

export function parseStoredThemeRecord(raw: string | null): StoredThemeRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const theme = parseThemePreference(parsed?.theme);
    if (!theme) return null;
    const updatedAt =
      typeof parsed.updatedAt === "number" && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : 0;
    return { v: 2, theme, updatedAt };
  } catch {
    // Also gracefully handle plain string values if someone wrote a raw mode
    const plain = parseThemePreference(raw.trim());
    return plain ? { v: 2, theme: plain, updatedAt: 0 } : null;
  }
}

export function readStoredThemeRecord(userId?: string | null): StoredThemeRecord | null {
  if (typeof window === "undefined") return null;
  const scopedKey = getThemeStorageKey(userId);
  try {
    const scoped = parseStoredThemeRecord(window.localStorage.getItem(scopedKey));
    if (scoped) return scoped;

    // For guests only, safely migrate from legacy device keys or cookie
    if (!userId) {
      const legacyJson = window.localStorage.getItem(PREFERENCE_KEYS.appearance);
      if (legacyJson) {
        try {
          const parsed = JSON.parse(legacyJson) as Record<string, unknown>;
          const theme = parseThemePreference(parsed?.theme);
          if (theme) {
            const ts =
              typeof parsed.themeUpdatedAt === "number" && Number.isFinite(parsed.themeUpdatedAt)
                ? parsed.themeUpdatedAt
                : 0;
            return { v: 2, theme, updatedAt: ts };
          }
        } catch {
          // ignore malformed JSON
        }
      }
      const legacyTheme = parseThemePreference(window.localStorage.getItem(PREFERENCE_KEYS.theme));
      if (legacyTheme) return { v: 2, theme: legacyTheme, updatedAt: 0 };

      const cookieTheme = readThemeCookie();
      if (cookieTheme) return { v: 2, theme: cookieTheme, updatedAt: 0 };
    }
  } catch {
    return readThemeCookie() ? { v: 2, theme: readThemeCookie()!, updatedAt: 0 } : null;
  }
  return null;
}

export function writeStoredThemeRecord(
  theme: ThemePreference,
  userId?: string | null,
  updatedAt = Date.now()
): StoredThemeRecord {
  const safeTheme = normalizeTheme(theme);
  const record: StoredThemeRecord = { v: 2, theme: safeTheme, updatedAt };
  writeThemeCookie(safeTheme);
  if (typeof window === "undefined") return record;
  try {
    window.localStorage.setItem(getThemeStorageKey(userId), JSON.stringify(record));
    // Keep legacy key synced strictly as a mirror for backwards compatibility
    window.localStorage.setItem(PREFERENCE_KEYS.theme, safeTheme);
    setActiveThemeUserPointer(userId);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return record;
}

/**
 * Deterministic reconciliation between local device-cached theme and server account theme.
 * Guarantees that a recent in-flight local click is NEVER reversed by a stale DB response.
 */
export function reconcileThemeRecords(
  local: StoredThemeRecord | null,
  remote: StoredThemeRecord | null,
  pendingMutationAt = 0
): { winner: StoredThemeRecord; shouldPushToServer: boolean } {
  if (pendingMutationAt > 0 && local && local.updatedAt >= pendingMutationAt) {
    return { winner: local, shouldPushToServer: false };
  }
  if (local && !remote) {
    return { winner: local, shouldPushToServer: true };
  }
  if (!local && remote) {
    return { winner: remote, shouldPushToServer: false };
  }
  if (local && remote) {
    if (remote.updatedAt > local.updatedAt) {
      return { winner: remote, shouldPushToServer: false };
    }
    if (local.updatedAt > remote.updatedAt) {
      return { winner: local, shouldPushToServer: true };
    }
    return { winner: local, shouldPushToServer: false };
  }
  return {
    winner: { v: 2, theme: DEFAULT_APPEARANCE.theme, updatedAt: 0 },
    shouldPushToServer: false,
  };
}

export function applyResolvedThemeToDom(theme: ThemePreference, resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.setAttribute("data-theme-pref", theme);
  root.setAttribute("data-theme-resolved", resolved);
  root.setAttribute("data-theme-mode", theme);
  root.style.colorScheme = resolved;
}

export function applyAppearanceToDocument(
  prefs: AppearancePreferences,
  options?: { userId?: string | null; updatedAt?: number; persist?: boolean }
): ResolvedTheme {
  const safe = normalizeAppearance(prefs);
  const resolved = resolveTheme(safe.theme);
  const persist = options?.persist !== false;

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    applyResolvedThemeToDom(safe.theme, resolved);
    root.setAttribute("data-font-size", safe.fontSize);
    root.setAttribute("data-reading-width", safe.readingWidth);
    root.setAttribute("data-reduced-motion", safe.reducedMotion ? "true" : "false");
    root.setAttribute("data-high-contrast", safe.highContrast ? "true" : "false");
  }

  if (persist && typeof window !== "undefined") {
    const ts = options?.updatedAt ?? safe.themeUpdatedAt ?? Date.now();
    writeStoredThemeRecord(safe.theme, options?.userId ?? null, ts);
    try {
      window.localStorage.setItem(
        PREFERENCE_KEYS.appearance,
        JSON.stringify({ ...safe, themeUpdatedAt: ts })
      );
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }

  return resolved;
}

export function readStoredAppearance(userId?: string | null): AppearancePreferences {
  if (typeof window === "undefined") return { ...DEFAULT_APPEARANCE };
  let base: AppearancePreferences = { ...DEFAULT_APPEARANCE };
  try {
    const rawJson = window.localStorage.getItem(PREFERENCE_KEYS.appearance);
    if (rawJson) {
      base = normalizeAppearance(JSON.parse(rawJson));
    }
  } catch {
    // Fallback to defaults
  }

  const scopedRecord = readStoredThemeRecord(userId);
  if (scopedRecord) {
    return {
      ...base,
      theme: scopedRecord.theme,
      themeUpdatedAt: scopedRecord.updatedAt || base.themeUpdatedAt,
    };
  }

  // If authenticated user has no saved record yet, do NOT leak another user's or guest's
  // theme preference into their account — default cleanly to "system" until server sync resolves.
  if (userId) {
    return {
      ...base,
      theme: DEFAULT_APPEARANCE.theme,
      themeUpdatedAt: 0,
    };
  }

  return base;
}

export function applyLocaleToDocument(locale: AppLocale): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  try {
    window.localStorage.setItem(PREFERENCE_KEYS.locale, locale);
    document.cookie = `${PREFERENCE_KEYS.locale}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // Ignore storage errors
  }
}

export function readStoredLocale(): AppLocale {
  if (typeof window === "undefined") return "hi";
  try {
    const ls = window.localStorage.getItem(PREFERENCE_KEYS.locale);
    if (ls === "hi" || ls === "en") return ls;
    const match = document.cookie.match(/(?:^|;\s*)yuvakshar_locale=(hi|en)(?:;|$)/);
    if (match) return match[1] as AppLocale;
  } catch {
    // Fallback to Hindi default
  }
  return "hi";
}
