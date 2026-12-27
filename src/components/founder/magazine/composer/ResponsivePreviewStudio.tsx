"use client";

import React, { useState } from "react";
import { Laptop, Tablet, Smartphone, Moon, Sun, ExternalLink } from "lucide-react";

interface ResponsivePreviewStudioProps {
  device: "desktop" | "tablet" | "mobile";
  onDeviceChange: (device: "desktop" | "tablet" | "mobile") => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export default function ResponsivePreviewStudio({
  device,
  onDeviceChange,
  isDarkMode,
  onToggleDarkMode,
}: ResponsivePreviewStudioProps) {
  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
        Responsive Device Viewports
      </h4>

      {/* Viewport Selectors */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onDeviceChange("desktop")}
          className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition ${
            device === "desktop"
              ? "border-primary bg-primary/5 text-primary dark:bg-primary/10 font-bold"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400"
          }`}
        >
          <Laptop className="w-5 h-5" />
          <span>Desktop (1440px)</span>
        </button>

        <button
          type="button"
          onClick={() => onDeviceChange("tablet")}
          className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition ${
            device === "tablet"
              ? "border-primary bg-primary/5 text-primary dark:bg-primary/10 font-bold"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400"
          }`}
        >
          <Tablet className="w-5 h-5" />
          <span>Tablet (768px)</span>
        </button>

        <button
          type="button"
          onClick={() => onDeviceChange("mobile")}
          className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition ${
            device === "mobile"
              ? "border-primary bg-primary/5 text-primary dark:bg-primary/10 font-bold"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400"
          }`}
        >
          <Smartphone className="w-5 h-5" />
          <span>Mobile (375px)</span>
        </button>
      </div>

      {/* Dark/Light Mode Toggle */}
      <div className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
        <span className="font-bold text-slate-700 dark:text-slate-300">Theme Simulation</span>
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold rounded-lg flex items-center gap-1.5"
        >
          {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5" />}
          {isDarkMode ? "Light Mode" : "Dark Mode"}
        </button>
      </div>
    </div>
  );
}
