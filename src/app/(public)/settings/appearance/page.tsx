"use client";

import React, { useCallback } from "react";
import { useAppearance } from "@/store/AppearanceContext";
import { useLanguage } from "@/store/LanguageContext";
import {
  type AppearancePreferences,
  type FontSizePreference,
  type ReadingWidthPreference,
  type ThemePreference,
} from "@/lib/preferences/userPreferences";
import { Monitor, Moon, Sun, Type, Maximize2, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

function ThemePreviewSwatch({ mode }: { mode: ThemePreference }) {
  if (mode === "light") {
    return (
      <div
        aria-hidden="true"
        className="w-full h-14 rounded-lg border border-zinc-200 bg-[#FDFCF7] p-2 flex flex-col justify-between overflow-hidden"
      >
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
          <span className="h-1.5 w-10 rounded-full bg-zinc-300" />
        </div>
        <div className="rounded bg-white border border-zinc-200/80 px-1.5 py-1 space-y-1">
          <span className="block h-1 w-3/4 rounded-full bg-zinc-700" />
          <span className="block h-1 w-1/2 rounded-full bg-zinc-300" />
        </div>
      </div>
    );
  }

  if (mode === "dark") {
    return (
      <div
        aria-hidden="true"
        className="w-full h-14 rounded-lg border border-[#303238] bg-[#111214] p-2 flex flex-col justify-between overflow-hidden"
      >
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
          <span className="h-1.5 w-10 rounded-full bg-zinc-600" />
        </div>
        <div className="rounded bg-[#1C1E22] border border-[#303238] px-1.5 py-1 space-y-1">
          <span className="block h-1 w-3/4 rounded-full bg-zinc-200" />
          <span className="block h-1 w-1/2 rounded-full bg-zinc-600" />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-full h-14 rounded-lg border border-zinc-300 dark:border-[#303238] overflow-hidden grid grid-cols-2"
    >
      <div className="bg-[#FDFCF7] p-2 flex flex-col justify-between border-r border-zinc-200">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
        <div className="space-y-1">
          <span className="block h-1 w-4/5 rounded-full bg-zinc-700" />
          <span className="block h-1 w-3/5 rounded-full bg-zinc-300" />
        </div>
      </div>
      <div className="bg-[#111214] p-2 flex flex-col justify-between">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F97316] ml-auto" />
        <div className="space-y-1">
          <span className="block h-1 w-4/5 rounded-full bg-zinc-200" />
          <span className="block h-1 w-3/5 rounded-full bg-zinc-600" />
        </div>
      </div>
    </div>
  );
}

export default function AppearanceSettingsPage() {
  const { appearance, theme, resolvedTheme, updateAppearance, syncStatus, hydrated } =
    useAppearance();
  const { t, locale } = useLanguage();
  const isEn = locale === "en";

  const applyAndPersist = useCallback(
    (patch: Partial<AppearancePreferences>) => {
      updateAppearance(patch);
    },
    [updateAppearance]
  );

  if (!hydrated) {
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

  const resolvedLabel =
    resolvedTheme === "dark"
      ? t("settings.appearance.themeDark")
      : t("settings.appearance.themeLight");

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
          {syncStatus === "saving" && (
            <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-[#A1A1AA]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F97316]" />
              {t("settings.saving")}
            </span>
          )}
          {syncStatus === "saved" && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t("settings.saved")}
            </span>
          )}
        </div>
      </div>

      {/* Theme Selection — Single global source of truth with visual preview swatches */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
            <Monitor className="h-4 w-4 text-[#F97316]" aria-hidden="true" />
            <span>{t("settings.appearance.theme")}</span>
          </div>
          {theme === "system" && (
            <span className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
              {isEn
                ? `Active from system: ${resolvedLabel}`
                : `सिस्टम से सक्रिय: ${resolvedLabel}`}
            </span>
          )}
        </div>
        <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
          {t("settings.appearance.themeScope")}
        </p>
        <div
          role="radiogroup"
          aria-label={t("settings.appearance.theme")}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => applyAndPersist({ theme: opt.id })}
                className={`flex flex-col gap-2.5 rounded-xl border p-3 text-left text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/8 text-[#C2410C] dark:text-[#FB923C]"
                    : "border-zinc-200 bg-zinc-50/70 text-zinc-700 hover:border-zinc-300 dark:border-[#303238] dark:bg-[#1C1E22] dark:text-[#F5F5F5] dark:hover:border-[#40434B]"
                }`}
              >
                <ThemePreviewSwatch mode={opt.id} />
                <span className="flex items-center justify-between gap-2 px-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[#F97316]"
                    />
                  )}
                </span>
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
                className={`rounded-xl border px-3 py-3 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10 font-semibold text-[#C2410C] dark:text-[#FB923C]"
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
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10 text-[#C2410C] dark:text-[#FB923C]"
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
            className="mt-1 h-4 w-4 accent-[#F97316]"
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
            className="mt-1 h-4 w-4 accent-[#F97316]"
          />
        </label>
      </section>

      {syncStatus === "error" && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t("settings.saveError")}</span>
        </div>
      )}
    </div>
  );
}
