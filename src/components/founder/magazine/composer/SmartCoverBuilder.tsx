"use client";

import React from "react";
import { CoverBuilderConfig } from "@/types/magazineComposer";
import CoverImageUploader from "../CoverImageUploader";

interface SmartCoverBuilderProps {
  config: CoverBuilderConfig;
  onChange: (updated: CoverBuilderConfig) => void;
}

export default function SmartCoverBuilder({ config, onChange }: SmartCoverBuilderProps) {
  const handleChange = (key: keyof CoverBuilderConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <div className="space-y-6 text-xs select-none">
      {/* Live Cover Thumbnail Preview */}
      <div className="space-y-2">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
          Live Cover Preview
        </h4>
        <div
          className="relative w-full h-72 rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between"
          style={{
            backgroundColor: config.themeColor || "#0f172a",
            color: config.textColor || "#ffffff",
          }}
        >
          {config.backgroundImageUrl && (
            <img
              src={config.backgroundImageUrl}
              alt="Cover Background"
              className="absolute inset-0 w-full h-full object-cover"
              style={{ opacity: 1 - (config.backgroundOverlayOpacity ?? 0.3) }}
            />
          )}

          {/* Top Bar on Cover */}
          <div className="relative z-10 flex justify-between items-start">
            <span className="font-mono text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-black/40 backdrop-blur-sm">
              Vol. {config.volumeNumber || 1} &bull; Issue #{config.issueNumber || 1}
            </span>
            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-black/40 backdrop-blur-sm">
              {config.publicationDate || "JULY 2026"}
            </span>
          </div>

          {/* Center Title on Cover */}
          <div className="relative z-10 space-y-1">
            {config.badgeText && (
              <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-rose-600 text-white">
                {config.badgeText}
              </span>
            )}
            <h2 className="text-xl font-black uppercase tracking-tight leading-tight">
              {config.headline || "YUVAKSHAR MAGAZINE"}
            </h2>
            {config.subtitle && (
              <p className="text-xs opacity-80 line-clamp-2">{config.subtitle}</p>
            )}
          </div>

          {/* Bottom Featured Bullet List */}
          <div className="relative z-10 pt-2 border-t border-white/20">
            <div className="text-[10px] uppercase tracking-wider opacity-70 font-bold mb-1">In This Issue:</div>
            <ul className="space-y-0.5 text-[11px] font-medium opacity-95">
              {(config.featuredStoryTitles || ["Feature Story 1", "Feature Story 2"]).slice(0, 3).map((st, i) => (
                <li key={i} className="truncate">&bull; {st}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Layer Controls */}
      <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Background Image
          </label>
          <CoverImageUploader
            value={config.backgroundImageUrl}
            onChange={(url) => handleChange("backgroundImageUrl", url)}
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Overlay Dimming ({Math.round((config.backgroundOverlayOpacity ?? 0.3) * 100)}%)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={config.backgroundOverlayOpacity ?? 0.3}
            onChange={(e) => handleChange("backgroundOverlayOpacity", parseFloat(e.target.value))}
            className="w-full"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Main Headline
          </label>
          <input
            type="text"
            value={config.headline}
            onChange={(e) => handleChange("headline", e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Subtitle / Tagline
          </label>
          <input
            type="text"
            value={config.subtitle}
            onChange={(e) => handleChange("subtitle", e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Badge Label (e.g. SPECIAL ISSUE)
          </label>
          <input
            type="text"
            value={config.badgeText}
            onChange={(e) => handleChange("badgeText", e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Theme Color
            </label>
            <input
              type="color"
              value={config.themeColor || "#0f172a"}
              onChange={(e) => handleChange("themeColor", e.target.value)}
              className="w-full h-8 rounded border p-0.5 cursor-pointer bg-transparent"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Accent Color
            </label>
            <input
              type="color"
              value={config.accentColor || "#e11d48"}
              onChange={(e) => handleChange("accentColor", e.target.value)}
              className="w-full h-8 rounded border p-0.5 cursor-pointer bg-transparent"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
