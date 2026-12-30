"use client";

import React, { useState, useEffect, useCallback } from "react";
import { getUserSettings, updateUserSettings } from "@/lib/actions/settingsActions";
import { useAppearance } from "@/store/AppearanceContext";
import { useLanguage } from "@/store/LanguageContext";
import {
  normalizeAppearance,
  type AppearancePreferences,
  type FontSizePreference,
  type ReadingWidthPreference,
  type ThemePreference,
} from "@/lib/preferences/userPreferences";
import { Monitor, Moon, Sun, Type, Maximize2, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

export default function AppearanceSettingsPage() {
  const { appearance, setAppearance } = useAppearance();
  const { t } = useLanguage();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const settings = await getUserSettings();
        if (active && settings?.appearance) {
          setAppearance(normalizeAppearance(settings.appearance));
        }
      } catch {
        // Keep local device preference if unauthenticated or offline
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [setAppearance]);

  const applyAndPersist = useCallback(
    async (patch: Partial<AppearancePreferences>) => {
      const prev = appearance;
      const next: AppearancePreferences = normalizeAppearance({ ...prev, ...patch });

      // Apply immediately to live DOM & localStorage so user sees instant feedback
      setAppearance(next);
      setErrorMsg("");
      setSavedAt(null);
      setIsSaving(true);

      try {
        await updateUserSettings("appearance", next as unknown as Record<string, unknown>);
        setSavedAt(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      } catch {
        setErrorMsg(t("settings.saveError"));
      } finally {
        setIsSaving(false);
      }
    },
    [appearance, setAppearance, t]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const themeOptions: { id: ThemePreference; label: string; icon: React.ElementType }[] = [
    { id: "light", label: t("settings.appearance.themeLight"), icon: Sun },
    { id: "dark", label: t("settings.appearance.themeDark"), icon: Moon },
    { id: "system", label: t("settings.appearance.themeSystem"), icon: Monitor },
  ];

  const fontOptions: { id: FontSizePreference; label: string; sampleClass: string }[] = [
    { id: "small", label: t("settings.appearance.fontSmall"), sampleClass: "text-sm" },
    { id: "medium", label: t("settings.appearance.fontMedium"), sampleClass: "text-base" },
    { id: "large", label: t("settings.appearance.fontLarge"), sampleClass: "text-lg" },
  ];

  const widthOptions: { id: ReadingWidthPreference; label: string }[] = [
    { id: "standard", label: t("settings.appearance.widthStandard") },
    { id: "wide", label: t("settings.appearance.widthWide") },
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-[#303238]">
        <div>
          <h2 className="font-serif text-xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
            {t("settings.appearance.title")}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A1A1AA]">
            {t("settings.appearance.subtitle")}
          </p>
        </div>

        <div className="flex min-h-[24px] items-center text-xs">
          {isSaving && (
            <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-[#A1A1AA]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F97316]" />
              {t("settings.saving")}
            </span>
          )}
          {!isSaving && savedAt && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t("settings.saved")} · {savedAt}
            </span>
          )}
        </div>
      </div>

      {/* Theme Selection — Instant + Synced across header, tabs & account */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
          <Monitor className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
          <span>{t("settings.appearance.theme")}</span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
          {t("settings.appearance.themeScope")}
        </p>
        <div
          role="radiogroup"
          aria-label={t("settings.appearance.theme")}
          className="grid grid-cols-3 gap-3"
        >
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = appearance.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => applyAndPersist({ theme: opt.id })}
                className={`flex flex-col items-center justify-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10 text-[#EA580C] dark:text-[#F97316]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5] dark:hover:border-[#40434B]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Reading Font Size */}
      <section className="space-y-2.5 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
          <Type className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
          <span>{t("settings.appearance.fontSize")}</span>
        </div>
        <div
          role="radiogroup"
          aria-label={t("settings.appearance.fontSize")}
          className="grid grid-cols-3 gap-3"
        >
          {fontOptions.map((opt) => {
            const active = appearance.fontSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => applyAndPersist({ fontSize: opt.id })}
                className={`rounded-xl border px-3 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10 font-semibold text-[#EA580C] dark:text-[#F97316]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                }`}
              >
                <span className={opt.sampleClass}>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Reading Width */}
      <section className="space-y-2.5 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
          <Maximize2 className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
          <span>{t("settings.appearance.readingWidth")}</span>
        </div>
        <div
          role="radiogroup"
          aria-label={t("settings.appearance.readingWidth")}
          className="grid grid-cols-2 gap-3"
        >
          {widthOptions.map((opt) => {
            const active = appearance.readingWidth === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => applyAndPersist({ readingWidth: opt.id })}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10 text-[#EA580C] dark:text-[#F97316]"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#F5F5F5]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
          {t("settings.appearance.readingScope")}
        </p>

        {/* Live Reading Preview */}
        <div className="rounded-xl border border-zinc-200 bg-[#FDFCF7] p-4 dark:border-[#303238] dark:bg-[#151619]">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A1A1AA]">
            {t("settings.appearance.previewLabel")}
          </p>
          <p className="article-reading-surface mx-0 text-zinc-800 dark:text-[#F5F5F5]">
            {t("settings.appearance.previewSample")}
          </p>
        </div>
      </section>

      {/* Accessibility Toggles */}
      <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-[#303238]">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
          {t("settings.appearance.accessibility")}
        </h3>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-[#303238] dark:bg-[#23252A]">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-[#F5F5F5]">
              {t("settings.appearance.reducedMotion")}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#A1A1AA]">
              {t("settings.appearance.reducedMotionDesc")}
            </p>
          </div>
          <input
            type="checkbox"
            checked={appearance.reducedMotion}
            onChange={(e) => applyAndPersist({ reducedMotion: e.target.checked })}
            className="mt-1 h-5 w-5 rounded border-zinc-300 accent-[#F97316]"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-[#303238] dark:bg-[#23252A]">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-[#F5F5F5]">
              {t("settings.appearance.highContrast")}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#A1A1AA]">
              {t("settings.appearance.highContrastDesc")}
            </p>
          </div>
          <input
            type="checkbox"
            checked={appearance.highContrast}
            onChange={(e) => applyAndPersist({ highContrast: e.target.checked })}
            className="mt-1 h-5 w-5 rounded border-zinc-300 accent-[#F97316]"
          />
        </label>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{errorMsg}</p>
        </div>
      )}
    </div>
  );
}
