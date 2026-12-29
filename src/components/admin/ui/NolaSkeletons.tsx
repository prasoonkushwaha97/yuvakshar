import React from "react";

/**
 * Reusable NOLA-inspired, layout-matched skeleton primitives for Yuvakshar CMS.
 * Uses semantic --admin-* tokens so Light (#EEEEEC/#FFFFFF) and Neutral Graphite Dark
 * (#101114/#1C1E22) match the live shell with zero flash or layout shift.
 */

export function ShimmerBar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-[var(--admin-surface-subtle)] ${className}`}
    />
  );
}

/** Matches RoleDashboardClient 12-column Bento layout */
export function BentoDashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading dashboard">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <ShimmerBar className="h-7 w-36" />
          <ShimmerBar className="h-3.5 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <ShimmerBar className="h-10 w-24 rounded-2xl" />
          <ShimmerBar className="h-10 w-28 rounded-2xl" />
        </div>
      </div>

      {/* Row 1: 4 Bento KPI Cards (1 dark hero card + 3 neutral) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="nola-feature-card flex min-h-[146px] flex-col justify-between rounded-[22px] border p-5">
          <div className="flex items-start justify-between">
            <div className="h-4 w-28 animate-pulse rounded-lg bg-white/20" />
            <div className="h-9 w-9 animate-pulse rounded-xl bg-white/20" />
          </div>
          <div className="space-y-2">
            <div className="h-9 w-20 animate-pulse rounded-lg bg-white/25" />
            <div className="h-3 w-36 animate-pulse rounded-lg bg-white/15" />
          </div>
        </div>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="nola-card flex min-h-[146px] flex-col justify-between rounded-[22px] border p-5"
          >
            <div className="flex items-start justify-between">
              <ShimmerBar className="h-4 w-28" />
              <ShimmerBar className="h-9 w-9 rounded-xl" />
            </div>
            <div className="space-y-2">
              <ShimmerBar className="h-9 w-20" />
              <ShimmerBar className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 7/5 Asymmetric Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="nola-card rounded-[22px] border p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <ShimmerBar className="h-5 w-44" />
            <ShimmerBar className="h-8 w-28 rounded-xl" />
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex-1 w-full space-y-4">
              <ShimmerBar className="h-9 w-24" />
              <div className="flex items-end gap-3 h-[112px]">
                {[42, 76, 58, 92, 48, 66].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className="flex-1 animate-pulse rounded-t-xl bg-[var(--admin-surface-subtle)]"
                  />
                ))}
              </div>
            </div>
            <div className="h-[168px] w-[168px] shrink-0 animate-pulse rounded-full border-[20px] border-[var(--admin-surface-subtle)]" />
          </div>
        </div>
        <div className="nola-card rounded-[22px] border p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <ShimmerBar className="h-5 w-40" />
            <ShimmerBar className="h-9 w-9 rounded-xl" />
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-2">
              <ShimmerBar className="h-4 flex-1" />
              <ShimmerBar className="h-5 w-16 rounded-full" />
              <ShimmerBar className="h-3.5 w-14" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Matches Advertising Centre (/admin/cms/ads) layout exactly */
export function AdsCentreSkeleton() {
  return (
    <div className="space-y-5 pb-12" role="status" aria-busy="true" aria-label="Loading Advertising Centre">
      {/* Sub-nav pills */}
      <div className="flex gap-2 overflow-hidden">
        {[88, 108, 76, 112, 96, 84].map((w, i) => (
          <div
            key={i}
            style={{ width: w }}
            className="h-9 shrink-0 animate-pulse rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)]"
          />
        ))}
      </div>

      {/* Header + global status toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <ShimmerBar className="h-7 w-52" />
          <ShimmerBar className="h-3.5 w-72" />
        </div>
        <ShimmerBar className="h-10 w-36 rounded-2xl" />
      </div>

      {/* 4 KPI Bento cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="nola-card rounded-[22px] border p-5 space-y-3">
            <ShimmerBar className="h-4 w-28" />
            <ShimmerBar className="h-8 w-20" />
            <ShimmerBar className="h-3 w-36" />
          </div>
        ))}
      </div>

      {/* Slot/Campaign Table */}
      <div className="nola-card rounded-[22px] border p-5 space-y-3">
        <div className="flex items-center justify-between">
          <ShimmerBar className="h-5 w-44" />
          <ShimmerBar className="h-9 w-28 rounded-xl" />
        </div>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-2.5 border-t border-[var(--admin-border)]">
            <ShimmerBar className="h-4 w-24" />
            <ShimmerBar className="h-4 flex-1" />
            <ShimmerBar className="h-6 w-20 rounded-full" />
            <ShimmerBar className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Matches list/table CMS modules (Editorial, Publications, Media, Analytics, Performance, Users) */
export function ModuleWorkspaceSkeleton({ cards = 4, rows = 6 }: { cards?: number; rows?: number }) {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Loading module">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <ShimmerBar className="h-7 w-48" />
          <ShimmerBar className="h-3.5 w-72" />
        </div>
        <div className="flex gap-2">
          <ShimmerBar className="h-10 w-28 rounded-2xl" />
          <ShimmerBar className="h-10 w-28 rounded-2xl" />
        </div>
      </div>

      {cards > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="nola-card rounded-[22px] border p-5 space-y-2.5">
              <ShimmerBar className="h-3.5 w-24" />
              <ShimmerBar className="h-8 w-16" />
            </div>
          ))}
        </div>
      )}

      <div className="nola-card rounded-[22px] border p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <ShimmerBar className="h-9 w-56 rounded-xl" />
          <ShimmerBar className="h-9 w-28 rounded-xl" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-3 border-t border-[var(--admin-border)]">
            <ShimmerBar className="h-4 flex-1 max-w-md" />
            <ShimmerBar className="h-5 w-20 rounded-full" />
            <ShimmerBar className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
