import React from "react";

export default function PublicationsLoading() {
  return (
    <div className="w-full bg-[#FAF8F4] dark:bg-[#11100E]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-3 pb-10 md:pt-5 md:pb-14 animate-pulse">
        {/* Horizontal discovery bar skeleton */}
        <div className="mb-5 md:mb-7 flex items-center justify-between gap-3">
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-7 w-16 shrink-0 rounded-full bg-stone-200 dark:bg-zinc-800" />
            ))}
          </div>
          <div className="h-8 w-44 rounded-full bg-stone-200 dark:bg-zinc-800" />
        </div>

        {/* Balanced 2-spread showcase skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7 lg:gap-10">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-[118px_1fr] sm:grid-cols-[164px_1fr] gap-5 items-center rounded-xl p-5 border border-stone-200/80 dark:border-[#303238] bg-white/50 dark:bg-[#1C1E22]/40"
            >
              <div className="aspect-[3/4] w-full rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="space-y-3">
                <div className="h-3 w-20 rounded bg-stone-200 dark:bg-zinc-800" />
                <div className="h-6 w-3/4 rounded bg-stone-200 dark:bg-zinc-800" />
                <div className="h-3 w-1/2 rounded bg-stone-200 dark:bg-zinc-800" />
                <div className="h-9 w-24 rounded-lg bg-stone-200 dark:bg-zinc-800" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
