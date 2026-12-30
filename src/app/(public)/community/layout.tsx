"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  FileEdit,
  FileText,
  LifeBuoy,
  MoreHorizontal,
  PenSquare,
  Plus,
  Scale,
  ShieldCheck,
} from "lucide-react";
import SkeletonLoader from "@/components/chaupal/shared/SkeletonLoader";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";

/**
 * Minimalist Chaupal shell.
 * - Single-column reading feed (max-w-[680px]) on Main Chaupal; balanced editorial grid (max-w-6xl) on Discussion Rooms directory.
 * - Equal-width 50/50 primary tabs across mobile, tablet, and desktop (centered labels + sliding full-tab orange indicator).
 * - Redundant standalone Chaupal heading removed; New Post and overflow menu sit in a compact aligned toolbar.
 */
export default function ChaupalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/community";
  const { currentUser } = useCms();
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isRoomsDirectory = pathname === "/community/discussion" || pathname === "/community/discussion/";
  const isRoomsActive =
    pathname.startsWith("/community/discussion") &&
    !pathname.startsWith("/community/discussion/thread/");
  const isMainActive =
    pathname === "/community" ||
    pathname.startsWith("/community/discussion/thread/");
  const isComposePage = pathname.startsWith("/community/compose");

  const roleLower = String(currentUser?.role || "").toLowerCase();
  const isAdmin = roleLower === "founder" || roleLower === "admin";

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#101114] pb-24 lg:pb-14">
      <div
        className={`mx-auto px-4 sm:px-6 lg:px-8 pt-2 sm:pt-3 ${
          isRoomsDirectory ? "max-w-6xl" : "max-w-[680px]"
        }`}
      >
        {/* Unified Compact Navigation Bar (no redundant Chaupal heading) */}
        {!isComposePage && (
          <header className="mb-1 border-b border-slate-200 dark:border-[#303238]">
            <div className="flex items-stretch justify-between gap-2 sm:gap-4">
              {/* Primary Navigation: Equal-width 50/50 tabs on mobile, tablet, and desktop */}
              <nav
                aria-label={isEn ? "Chaupal primary sections" : "चौपाल मुख्य अनुभाग"}
                className="relative grid grid-cols-2 flex-1 min-w-0"
              >
                <Link
                  href="/community"
                  aria-current={isMainActive ? "page" : undefined}
                  className={`relative flex items-center justify-center min-h-[46px] sm:min-h-[48px] px-2 sm:px-4 text-center text-[13.5px] sm:text-sm font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f97316] motion-reduce:transition-none ${
                    isMainActive
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-[#A1A1AA] hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {isEn ? "Main Chaupal" : "मुख्य चौपाल"}
                </Link>

                <Link
                  href="/community/discussion"
                  aria-current={isRoomsActive ? "page" : undefined}
                  className={`relative flex items-center justify-center min-h-[46px] sm:min-h-[48px] px-2 sm:px-4 text-center text-[13.5px] sm:text-sm font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f97316] motion-reduce:transition-none ${
                    isRoomsActive
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-[#A1A1AA] hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {isEn ? "Discussion Rooms" : "चर्चा कक्ष"}
                </Link>

                {/* Smooth full-tab sliding active orange indicator across all viewports */}
                {(isMainActive || isRoomsActive) && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-px left-0 w-1/2 h-[2px] rounded-full bg-[#f97316] transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      isRoomsActive ? "translate-x-full" : "translate-x-0"
                    }`}
                  />
                )}
              </nav>

              {/* Compact inline toolbar: New Post (tablet/desktop) + overflow menu */}
              <div className="flex items-center gap-1.5 shrink-0 py-1.5">
                <Link
                  href="/community/compose"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold transition-colors duration-200 min-h-[34px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#101114]"
                >
                  <PenSquare className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "New Post" : "नई प्रस्तुति"}</span>
                </Link>

                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label={isEn ? "More Chaupal options" : "चौपाल के अतिरिक्त विकल्प"}
                    className="p-1.5 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#23252A]/80 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                  >
                    <MoreHorizontal className="w-5 h-5" strokeWidth={1.8} />
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={isEn ? "Chaupal menu" : "चौपाल मेनू"}
                      className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-xl shadow-lg py-1.5 z-40 text-sm"
                    >
                      {currentUser && (
                        <>
                          <Link
                            role="menuitem"
                            href="/community/my-posts"
                            className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                          >
                            <FileText className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                            <span>{isEn ? "My Posts" : "मेरी पोस्ट"}</span>
                          </Link>
                          <Link
                            role="menuitem"
                            href="/community/my-posts?tab=drafts"
                            className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                          >
                            <FileEdit className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                            <span>{isEn ? "Drafts" : "ड्राफ्ट"}</span>
                          </Link>
                          <Link
                            role="menuitem"
                            href="/community/bookmarks"
                            className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                          >
                            <Bookmark className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                            <span>{isEn ? "Bookmarks" : "बुकमार्क"}</span>
                          </Link>
                          <div className="my-1 border-t border-slate-100 dark:border-[#303238]" />
                        </>
                      )}
                      <Link
                        role="menuitem"
                        href="/community/support?category=room_proposal"
                        className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                      >
                        <Plus className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                        <span>{isEn ? "Propose a room" : "नया कक्ष प्रस्तावित करें"}</span>
                      </Link>
                      <Link
                        role="menuitem"
                        href="/community/support"
                        className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                      >
                        <LifeBuoy className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                        <span>{isEn ? "Support" : "प्रशासनिक सहायता"}</span>
                      </Link>
                      <Link
                        role="menuitem"
                        href="/community/support?category=appeal"
                        className="flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A]/70 transition-colors"
                      >
                        <Scale className="w-4 h-4 text-slate-400" strokeWidth={1.8} />
                        <span>{isEn ? "Appeal" : "अपील"}</span>
                      </Link>
                      {isAdmin && (
                        <>
                          <div className="my-1 border-t border-slate-100 dark:border-[#303238]" />
                          <Link
                            role="menuitem"
                            href="/admin/community"
                            className="flex items-center gap-2.5 px-3.5 py-2 text-[#ea580c] font-medium hover:bg-orange-50/70 dark:hover:bg-orange-950/30 transition-colors"
                          >
                            <ShieldCheck className="w-4 h-4" strokeWidth={1.8} />
                            <span>{isEn ? "Chaupal Management" : "चौपाल प्रबंधन"}</span>
                          </Link>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        )}

        {/* Reading / Discussion Explorer Area */}
        <main className="w-full min-w-0">
          <Suspense
            fallback={
              <div className="divide-y divide-slate-200/80 dark:divide-[#303238]/80">
                <SkeletonLoader type="feed-card" count={3} />
              </div>
            }
          >
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
