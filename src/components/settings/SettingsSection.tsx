"use client";

import React from "react";
import { ChevronDown } from "lucide-react";

interface SettingsSectionProps {
  id: string;
  title: string;
  description?: string;
  summary?: string;
  icon?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  hasError?: boolean;
  children: React.ReactNode;
}

/**
 * Accessible collapsible settings section supporting progressive disclosure.
 * Preserves mounted form state when collapsed so unsaved values are never lost.
 */
export default function SettingsSection({
  id,
  title,
  description,
  summary,
  icon,
  open,
  onToggle,
  hasError = false,
  children,
}: SettingsSectionProps) {
  const panelId = `${id}-panel`;
  const headingId = `${id}-heading`;

  return (
    <section
      aria-labelledby={headingId}
      className={`overflow-hidden rounded-xl border transition-colors duration-200 motion-reduce:transition-none ${
        hasError
          ? "border-red-300 dark:border-red-800/80"
          : "border-zinc-200 dark:border-[#303238]"
      } bg-white dark:bg-[#1C1E22]`}
    >
      <button
        type="button"
        id={headingId}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-zinc-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F97316] dark:hover:bg-[#23252A]/70 min-h-[52px]"
      >
        <div className="flex min-w-0 items-start gap-2.5">
          {icon && (
            <span className="mt-0.5 shrink-0 text-[#C2410C] dark:text-[#FB923C]" aria-hidden="true">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-zinc-900 dark:text-[#F5F5F5]">
              {title}
            </span>
            {!open && summary ? (
              <span className="mt-0.5 block truncate text-xs text-zinc-500 dark:text-[#A1A1AA]">
                {summary}
              </span>
            ) : description ? (
              <span className="mt-0.5 block text-xs text-zinc-500 dark:text-[#A1A1AA]">
                {description}
              </span>
            ) : null}
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 motion-reduce:transition-none ${
            open ? "rotate-180 text-[#C2410C] dark:text-[#FB923C]" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headingId}
        hidden={!open}
        className="border-t border-zinc-200/80 px-4 py-4 dark:border-[#303238]"
      >
        {children}
      </div>
    </section>
  );
}
