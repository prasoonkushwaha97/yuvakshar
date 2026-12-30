"use client";

import React, { useState, useEffect, useCallback } from "react";
import { getUserSettings, updateUserSettings } from "@/lib/actions/settingsActions";
import { useLanguage } from "@/store/LanguageContext";
import { normalizeLocale, type AppLocale } from "@/lib/preferences/userPreferences";
import { Globe, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

export default function LanguageSettingsPage() {
  const { locale, setLocale, t } = useLanguage();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const settings = await getUserSettings();
        const serverLang = settings?.language?.interfaceLanguage;
        if (active && (serverLang === "hi" || serverLang === "en")) {
          setLocale(normalizeLocale(serverLang));
        }
      } catch {
        // Keep stored local locale if offline
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [setLocale]);

  const handleSelectLocale = useCallback(
    async (next: AppLocale) => {
      setLocale(next);
      setErrorMsg("");
      setSavedAt(null);
      setIsSaving(true);
      try {
        await updateUserSettings("language", {
          interfaceLanguage: next,
          contentLanguage: next,
          bilingualMode: false,
        });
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
    [setLocale, t]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const options: { id: AppLocale; label: string; desc: string }[] = [
    {
      id: "hi",
      label: t("settings.language.hiLabel"),
      desc: t("settings.language.hiDesc"),
    },
    {
      id: "en",
      label: t("settings.language.enLabel"),
      desc: t("settings.language.enDesc"),
    },
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-[#303238]">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-zinc-900 dark:text-[#F5F5F5]">
            <Globe className="h-5 w-5 text-[#F97316]" aria-hidden="true" />
            {t("settings.language.title")}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-[#A1A1AA]">
            {t("settings.language.subtitle")}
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

      <section className="space-y-3">
        <label className="block text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
          {t("settings.language.interfaceLabel")}
        </label>
        <div
          role="radiogroup"
          aria-label={t("settings.language.interfaceLabel")}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {options.map((opt) => {
            const active = locale === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectLocale(opt.id)}
                className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
                  active
                    ? "border-[#F97316] bg-[#F97316]/10"
                    : "border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-[#303238] dark:bg-[#23252A] dark:hover:border-[#40434B]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-lg font-bold ${
                      active
                        ? "text-[#EA580C] dark:text-[#F97316]"
                        : "text-zinc-900 dark:text-[#F5F5F5]"
                    }`}
                  >
                    {opt.label}
                  </span>
                  {active && (
                    <span className="rounded-full bg-[#F97316] px-2 py-0.5 text-[11px] font-semibold text-white">
                      {t("settings.language.activeLabel")}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-zinc-600 dark:text-[#A1A1AA]">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600 dark:border-[#303238] dark:bg-[#23252A] dark:text-[#A1A1AA]">
          {t("settings.language.note")}
        </p>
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
