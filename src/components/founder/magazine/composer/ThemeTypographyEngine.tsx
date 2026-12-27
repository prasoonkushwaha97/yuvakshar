"use client";

import React from "react";
import { ThemeConfig, ThemePreset } from "@/types/magazineComposer";
import { Palette, Type, Sliders } from "lucide-react";
import FontPickerStudio from "./FontPickerStudio";

interface ThemeTypographyEngineProps {
  themeConfig: ThemeConfig;
  onChange: (updated: ThemeConfig) => void;
}

export default function ThemeTypographyEngine({ themeConfig, onChange }: ThemeTypographyEngineProps) {
  const presets: { id: ThemePreset; name: string; desc: string }[] = [
    { id: "classic", name: "Classic Editorial", desc: "Traditional serif journalism look with gold accents" },
    { id: "modern", name: "Modern Clean", desc: "Sleek sans-serif, high contrast, vibrant accents" },
    { id: "magazine", name: "Glossy Magazine", desc: "Bold headlines, warm paper tones & rich imagery" },
    { id: "minimal", name: "Minimalist Mono", desc: "Clean layout, crisp typography, generous whitespace" },
    { id: "newspaper", name: "Newspaper Press", desc: "Columnar style, ink black text on newsprint texture" },
    { id: "dark", name: "Cyber Dark", desc: "Dark mode first with neon accent highlights" },
  ];

  const handleSelectPreset = (preset: ThemePreset) => {
    let updated: Partial<ThemeConfig> = { preset };
    if (preset === "classic") {
      updated = { ...updated, headingFont: "Noto Serif Devanagari, serif", bodyFont: "Noto Serif Devanagari, serif", accentColor: "#d97706" };
    } else if (preset === "modern") {
      updated = { ...updated, headingFont: "Mukta, sans-serif", bodyFont: "Mukta, sans-serif", accentColor: "#e11d48" };
    } else if (preset === "minimal") {
      updated = { ...updated, headingFont: "Inter, sans-serif", bodyFont: "Inter, sans-serif", accentColor: "#0284c7" };
    } else if (preset === "dark") {
      updated = { ...updated, backgroundColor: "#090d16", textColor: "#f8fafc", accentColor: "#f43f5e" };
    }
    onChange({ ...themeConfig, ...updated });
  };

  return (
    <div className="space-y-6 text-xs select-none">
      {/* Theme Presets */}
      <div className="space-y-3">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-rose-500" />
          Theme Presets
        </h4>
        <div className="grid grid-cols-1 gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p.id)}
              className={`p-3 rounded-xl border text-left transition flex items-start justify-between ${
                themeConfig.preset === p.id
                  ? "border-rose-500 bg-rose-50/20 dark:bg-rose-950/20 shadow-sm"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
              }`}
            >
              <div>
                <div className="font-bold text-slate-900 dark:text-white text-xs">{p.name}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{p.desc}</div>
              </div>
              {themeConfig.preset === p.id && (
                <span className="w-2 h-2 rounded-full bg-rose-500 mt-1" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* PROFESSIONAL HINDI & DTP FONT PICKER */}
      <div className="space-y-6 pt-4 border-t border-slate-200 dark:border-slate-800">
        <FontPickerStudio
          label="Headline Font (Hindi & Editorial)"
          selectedFontFamily={themeConfig.headingFont || "Noto Sans Devanagari, sans-serif"}
          onSelectFont={(fontFamily) => onChange({ ...themeConfig, headingFont: fontFamily })}
        />

        <FontPickerStudio
          label="Body Text Font"
          selectedFontFamily={themeConfig.bodyFont || "Mukta, sans-serif"}
          onSelectFont={(fontFamily) => onChange({ ...themeConfig, bodyFont: fontFamily })}
        />
      </div>

      {/* Typography Controls */}
      <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-rose-500" />
          Typography Metrics
        </h4>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Font Size Scale
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(["sm", "base", "lg", "xl"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onChange({ ...themeConfig, fontSize: sz })}
                className={`py-1 text-xs font-bold uppercase rounded-lg border transition ${
                  themeConfig.fontSize === sz
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Line Height
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(["tight", "normal", "relaxed"] as const).map((lh) => (
              <button
                key={lh}
                type="button"
                onClick={() => onChange({ ...themeConfig, lineHeight: lh })}
                className={`py-1 text-xs font-bold uppercase rounded-lg border transition ${
                  themeConfig.lineHeight === lh
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                }`}
              >
                {lh}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Accent Highlight Color
          </label>
          <input
            type="color"
            value={themeConfig.accentColor || "#e11d48"}
            onChange={(e) => onChange({ ...themeConfig, accentColor: e.target.value })}
            className="w-full h-8 rounded-lg border p-0.5 cursor-pointer bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
