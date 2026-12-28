import React from "react";

export default function PublicationsLoading() {
  return (
    <div className="w-full min-h-[70vh] bg-[#FAFAF9] dark:bg-[#1C1917]">
      <main className="mx-auto max-w-[1400px] px-4 md:px-8 py-8 md:py-12 animate-pulse">
        <div className="border-b border-stone-200 dark:border-stone-800 pb-6 mb-6 space-y-3">
          <div className="h-3 w-28 rounded bg-stone-200 dark:bg-zinc-800" />
          <div className="h-9 w-48 rounded bg-stone-200 dark:bg-zinc-800" />
          <div className="h-4 w-full max-w-lg rounded bg-stone-200 dark:bg-zinc-800" />
        </div>

        <div className="mb-5 flex gap-2 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 w-24 shrink-0 rounded-full bg-stone-200 dark:bg-zinc-800" />
          ))}
        </div>

        <div className="mb-8 h-10 w-full max-w-md rounded-xl bg-stone-200 dark:bg-zinc-800" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl p-3 border border-stone-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 space-y-3"
            >
              <div className="aspect-[3/4] w-full rounded-xl bg-stone-200 dark:bg-zinc-800" />
              <div className="h-3 w-20 rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="h-5 w-4/5 rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="h-3 w-full rounded bg-stone-200 dark:bg-zinc-800" />
              <div className="h-3 w-1/2 rounded bg-stone-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
