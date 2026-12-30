/**
 * Single authoritative preference keys, types, defaults, and DOM applicators
 * for Yuvakshar's unified Theme, Appearance, and Language architecture.
 */

export type ThemePreference = "light" | "dark" | "system";
export type FontSizePreference = "small" | "medium" | "large";
export type ReadingWidthPreference = "standard" | "wide";
export type AppLocale = "hi" | "en";

export interface AppearancePreferences {
  theme: ThemePreference;
  fontSize: FontSizePreference;
  readingWidth: ReadingWidthPreference;
  reducedMotion: boolean;
  highContrast: boolean;
}

export const PREFERENCE_KEYS = {
  theme: "theme_preference",
  appearance: "yuvakshar_appearance",
  locale: "yuvakshar_locale",
} as const;

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: "system",
  fontSize: "medium",
  readingWidth: "standard",
  reducedMotion: false,
  highContrast: false,
};

export function normalizeTheme(value: unknown): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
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
  return {
    theme: normalizeTheme(obj.theme),
    fontSize: normalizeFontSize(obj.fontSize),
    readingWidth: normalizeReadingWidth(obj.readingWidth),
    reducedMotion: Boolean(obj.reducedMotion),
    highContrast: Boolean(obj.highContrast),
  };
}

export function resolveIsDark(theme: ThemePreference): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  return false;
}

export function applyAppearanceToDocument(prefs: AppearancePreferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolveIsDark(prefs.theme));
  root.setAttribute("data-theme-pref", prefs.theme);
  root.setAttribute("data-font-size", prefs.fontSize);
  root.setAttribute("data-reading-width", prefs.readingWidth);
  root.setAttribute("data-reduced-motion", prefs.reducedMotion ? "true" : "false");
  root.setAttribute("data-high-contrast", prefs.highContrast ? "true" : "false");

  try {
    window.localStorage.setItem(PREFERENCE_KEYS.theme, prefs.theme);
    window.localStorage.setItem(PREFERENCE_KEYS.appearance, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function readStoredAppearance(): AppearancePreferences {
  if (typeof window === "undefined") return { ...DEFAULT_APPEARANCE };
  try {
    const rawJson = window.localStorage.getItem(PREFERENCE_KEYS.appearance);
    if (rawJson) {
      return normalizeAppearance(JSON.parse(rawJson));
    }
    const rawTheme = window.localStorage.getItem(PREFERENCE_KEYS.theme);
    if (rawTheme) {
      return { ...DEFAULT_APPEARANCE, theme: normalizeTheme(rawTheme) };
    }
  } catch {
    // Fallback to defaults
  }
  return { ...DEFAULT_APPEARANCE };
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
