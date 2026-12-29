"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Columns2,
  Maximize2,
  Minimize2,
  Pin,
  RotateCcw,
  X,
} from "lucide-react";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { cn } from "@/lib/utils";

export function NewsroomWorkspaceBar() {
  const pathname = usePathname();
  const {
    locale,
    openTabs,
    closedTabs,
    closeTab,
    pinTab,
    reopenLastClosedTab,
    focusMode,
    toggleFocusMode,
    splitUrl,
    setSplitUrl,
  } = useAdmin();

  const hi = locale === "hi";

  if (focusMode) {
    return (
      <div className="os-glass sticky top-0 z-[var(--admin-z-sticky)] flex h-10 items-center justify-between border-b px-4">
        <span className="text-xs font-medium text-[var(--admin-text-muted)]">
          {hi ? "फ़ोकस मोड सक्रिय — व्याकुलता-मुक्त लेखन" : "Focus Mode active — distraction-free workspace"}
        </span>
        <button
          type="button"
          onClick={toggleFocusMode}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] px-3 py-1 text-xs font-semibold text-white cursor-pointer hover:opacity-90"
        >
          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{hi ? "फ़ोकस मोड बंद करें" : "Exit Focus Mode"}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="os-glass flex h-10 shrink-0 items-center justify-between gap-2 border-b md:rounded-xl md:border px-2.5 sm:px-4">
      {/* Multi-Tab Strip */}
      <div
        role="tablist"
        aria-label={hi ? "खुले कार्यक्षेत्र टैब" : "Open workspace tabs"}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-none py-1"
      >
        {openTabs.map((tab) => {
          const active = pathname === tab.href;
          const label = hi ? tab.titleHi : tab.titleEn;
          return (
            <div
              key={tab.href}
              role="tab"
              aria-selected={active}
              className={cn(
                "group flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs transition-all duration-[var(--os-dur-tab,180ms)]",
                active
                  ? "border-[var(--admin-accent)]/40 bg-[var(--admin-accent-soft)] text-[var(--admin-accent)] font-semibold"
                  : "border-transparent text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:bg-[var(--admin-surface-subtle)]/70 hover:text-[var(--admin-text)]"
              )}
            >
              {tab.dirty && (
                <span
                  title={hi ? "सहेजे न गए परिवर्तन" : "Unsaved changes"}
                  className="h-1.5 w-1.5 rounded-full bg-amber-500"
                />
              )}
              <Link href={tab.href} className="max-w-[130px] truncate">
                {label}
              </Link>
              <button
                type="button"
                onClick={() => pinTab(tab.href)}
                title={tab.pinned ? (hi ? "अनपिन करें" : "Unpin") : hi ? "पिन करें" : "Pin"}
                aria-label={tab.pinned ? "Unpin tab" : "Pin tab"}
                className={cn(
                  "hidden sm:inline-flex h-4 w-4 items-center justify-center rounded opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer",
                  tab.pinned && "opacity-100 text-[var(--admin-accent)]"
                )}
              >
                <Pin className="h-2.5 w-2.5" aria-hidden="true" />
              </button>
              {!tab.pinned && openTabs.length > 1 && (
                <button
                  type="button"
                  onClick={() => closeTab(tab.href)}
                  title={hi ? "टैब बंद करें" : "Close tab"}
                  aria-label={`Close ${label}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded hover:bg-[var(--admin-border)] cursor-pointer"
                >
                  <X className="h-2.5 w-2.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}

        {closedTabs.length > 0 && (
          <button
            type="button"
            onClick={reopenLastClosedTab}
            title={hi ? "अंतिम बंद टैब पुनः खोलें" : "Reopen last closed tab"}
            aria-label={hi ? "अंतिम बंद टैब पुनः खोलें" : "Reopen last closed tab"}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-1.5 text-[11px] text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-subtle)] hover:text-[var(--admin-text)] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Split-Screen & Focus controls (desktop) */}
      <div className="hidden lg:flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setSplitUrl(splitUrl ? null : "/admin/editorial")}
          title={hi ? "स्प्लिट-स्क्रीन" : "Split-Screen"}
          aria-pressed={Boolean(splitUrl)}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium cursor-pointer transition-colors",
            splitUrl
              ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent)]"
              : "border-transparent text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:text-[var(--admin-text)]"
          )}
        >
          <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{hi ? "स्प्लिट" : "Split"}</span>
        </button>
        <button
          type="button"
          onClick={toggleFocusMode}
          title={hi ? "फ़ोकस मोड" : "Focus Mode"}
          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-transparent px-2 text-[11px] font-medium text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:text-[var(--admin-text)] cursor-pointer transition-colors"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{hi ? "फ़ोकस" : "Focus"}</span>
        </button>
      </div>
    </div>
  );
}
