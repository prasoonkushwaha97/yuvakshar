import React from "react";

export default function PublicationsLoading() {
  return (
    <div className="w-full min-h-[70vh] bg-[#FAF8F4] dark:bg-[#141210]">
      <div className="mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 pt-3 pb-10 md:pt-5 animate-pulse">
        {/* Mobile category strip skeleton */}
        <div className="lg:hidden mb-2.5 flex gap-1.5 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-6 w-16 shrink-0 rounded-full bg-stone-200 dark:bg-zinc-800" />
          ))}
        </div>

        <div className="flex flex-col lg:flex-row gap-5 lg:gap-7">
          {/* Desktop category nav skeleton */}
          <div className="hidden lg:block w-[196px] shrink-0 space-y-2 pr-4 border-r border-stone-200/80 dark:border-zinc-800">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-7 w-full rounded-md bg-stone-200 dark:bg-zinc-800" />
            ))}
          </div>

          {/* Center bookshelf skeleton */}
          <div className="flex-1 min-w-0 space-y-4">
            <div className="h-9 w-full rounded-md bg-stone-200 dark:bg-zinc-800" />
            <div className="grid grid-cols-2 lg:flex lg:flex-wrap gap-6 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className="aspect-[3/4] w-[132px] rounded bg-stone-200 dark:bg-zinc-800" />
                  <div className="h-3.5 w-24 rounded bg-stone-200 dark:bg-zinc-800" />
                </div>
              ))}
            </div>
          </div>

          {/* Desktop explorer skeleton */}
          <div className="hidden lg:block w-[340px] shrink-0 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
            <div className="flex gap-4">
              <div className="aspect-[3/4] w-[108px] shrink-0 rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-20 rounded bg-stone-200 dark:bg-zinc-800" />
                <div className="h-5 w-full rounded bg-stone-200 dark:bg-zinc-800" />
                <div className="h-3 w-3/4 rounded bg-stone-200 dark:bg-zinc-800" />
              </div>
            </div>
            <div className="h-10 w-full rounded-lg bg-stone-200 dark:bg-zinc-800" />
          </div>
        </div>
      </div>
    </div>
  );
}
