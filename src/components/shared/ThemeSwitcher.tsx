"use client";

import React from "react";
import { Sun, Moon, Laptop } from "lucide-react";
import { useAppearance } from "@/store/AppearanceContext";
import { useLanguage } from "@/store/LanguageContext";
import type { ThemePreference } from "@/lib/preferences/userPreferences";

export default function ThemeSwitcher() {
  const { appearance, setTheme, hydrated } = useAppearance();
  const { t } = useLanguage();

  if (!hydrated) return null;

  const options: { id: ThemePreference; label: string; icon: React.ElementType }[] = [
    { id: "light", label: t("settings.appearance.themeLight"), icon: Sun },
    { id: "dark", label: t("settings.appearance.themeDark"), icon: Moon },
    { id: "system", label: t("settings.appearance.themeSystem"), icon: Laptop },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={t("settings.appearance.theme")}
      className="flex w-full items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-[#303238] dark:bg-[#23252A]"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const isSelected = appearance.theme === opt.id;

        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => setTheme(opt.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] ${
              isSelected
                ? "bg-white text-zinc-900 shadow-sm dark:bg-[#34363B] dark:text-[#F97316]"
                : "text-zinc-600 hover:text-zinc-900 dark:text-[#A1A1AA] dark:hover:text-[#F5F5F5]"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
