import React from "react";

export default function PublicationsLoading() {
  return (
    <div className="w-full min-h-[70vh] bg-[#FAFAF9] dark:bg-[#1C1917]">
      <main className="mx-auto max-w-[1400px] px-4 md:px-8 pt-4 pb-8 md:pt-7 md:pb-10 animate-pulse">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-3 mb-3.5 space-y-2">
          <div className="h-7 w-36 rounded bg-stone-200 dark:bg-zinc-800" />
          <div className="h-4 w-full max-w-md rounded bg-stone-200 dark:bg-zinc-800" />
        </div>

        <div className="mb-2.5 flex gap-1.5 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-7 w-20 shrink-0 rounded-full bg-stone-200 dark:bg-zinc-800" />
          ))}
        </div>

        <div className="mb-4 pb-3 border-b border-stone-200 dark:border-stone-800">
          <div className="h-9 w-full max-w-md rounded-lg bg-stone-200 dark:bg-zinc-800" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl p-3 border border-stone-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 space-y-3"
            >
              <div className="aspect-[3/4] w-full rounded-xl bg-stone-200 dark:bg-zinc-800" />
              <div className="h-3 w-20 rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="h-5 w-4/5 rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="h-3 w-1/2 rounded bg-stone-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
