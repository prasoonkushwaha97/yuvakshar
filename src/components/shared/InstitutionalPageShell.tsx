import React from "react";

interface InstitutionalPageShellProps {
  title: string;
  lastUpdated?: string;
  children: React.ReactNode;
  showBrandFooter?: boolean;
}

/**
 * Shared server-rendered typography shell for Yuvakshar institutional pages
 * (/about, /editorial-policy, /privacy-policy, /advertising-policy, /terms-and-conditions).
 *
 * Design invariants:
 * - Centered single H1 heading (+ optional centered last-updated date).
 * - Left-aligned body prose in a comfortable 820px single-column reading container.
 * - Zero client JS, zero decorative icons, cards, gradients, badges, or animations.
 */
export function InstitutionalPageShell({
  title,
  lastUpdated,
  children,
  showBrandFooter = false,
}: InstitutionalPageShellProps) {
  return (
    <main className="mx-auto max-w-[820px] px-5 sm:px-8 py-12 md:py-16">
      <article className="font-serif text-stone-800 dark:text-stone-200 text-left">
        <header className="mb-10 border-b border-stone-200 dark:border-stone-800 pb-8 text-center">
          <h1 className="font-serif text-3xl sm:text-4xl md:text-[42px] font-bold tracking-tight leading-[1.25] text-stone-900 dark:text-stone-100">
            {title}
          </h1>
          {lastUpdated && (
            <p className="mt-3 text-sm text-stone-500 dark:text-stone-400">
              अंतिम अद्यतन तिथि: {lastUpdated}
            </p>
          )}
        </header>

        <div className="text-[17px] md:text-[18px] leading-[1.9] text-stone-800 dark:text-stone-200 text-left">
          {children}
        </div>

        {showBrandFooter && (
          <footer className="mt-12 pt-8 border-t border-stone-200 dark:border-stone-800 text-left">
            <p className="text-xl font-bold text-stone-900 dark:text-stone-100">युवाक्षर</p>
            <p className="mt-1 text-base text-stone-600 dark:text-stone-400">
              लेखन, चिंतन और परिवर्तन
            </p>
          </footer>
        )}
      </article>
    </main>
  );
}
