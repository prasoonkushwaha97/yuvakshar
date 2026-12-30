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
 * - Single-column reading feed (max-w-[680px]) on Main Chaupal; wider editorial grid (max-w-5xl) on Discussion Rooms directory.
 * - Equal-width 50/50 primary tabs on mobile (min-h 48px) with smooth sliding active orange underline; preserved compact desktop layout.
 * - Secondary actions tucked cleanly into an accessible overflow menu.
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
        className={`mx-auto px-4 sm:px-6 pt-3 sm:pt-5 ${
          isRoomsDirectory ? "max-w-5xl" : "max-w-[680px]"
        }`}
      >
        {/* Compact Editorial Header */}
        {!isComposePage && (
          <header className="mb-1">
            <div className="flex items-center justify-between gap-2 pb-2">
              <Link
                href="/community"
                className="font-serif font-bold text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight hover:text-[#f97316] transition-colors"
              >
                {isEn ? "Chaupal" : "चौपाल"}
              </Link>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Desktop compact compose CTA (mobile uses global bottom-nav + button) */}
                <Link
                  href="/community/compose"
                  className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold transition-colors min-h-[34px]"
                >
                  <PenSquare className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{isEn ? "New Post" : "नई प्रस्तुति"}</span>
                </Link>

                {/* Overflow menu for secondary Chaupal navigation */}
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label={isEn ? "More Chaupal options" : "चौपाल के अतिरिक्त विकल्प"}
                    className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#23252A]/80 transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                  >
                    <MoreHorizontal className="w-5 h-5" strokeWidth={1.8} />
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={isEn ? "Chaupal menu" : "चौपाल मेनू"}
                      className="absolute right-0 mt-1 w-52 bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-xl shadow-lg py-1.5 z-40 text-sm"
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

            {/* Primary Navigation: Equal-width 50/50 tabs on mobile, compact horizontal tabs on desktop */}
            <nav
              aria-label={isEn ? "Chaupal primary sections" : "चौपाल मुख्य अनुभाग"}
              className="relative grid grid-cols-2 w-full lg:flex lg:items-center lg:gap-6 border-b border-slate-200 dark:border-[#303238]"
            >
              <Link
                href="/community"
                aria-current={isMainActive ? "page" : undefined}
                className={`relative flex items-center justify-center lg:justify-start min-h-[48px] lg:min-h-0 px-2 lg:px-0 lg:py-2.5 text-center text-sm font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f97316] motion-reduce:transition-none ${
                  isMainActive
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-[#A1A1AA] hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {isEn ? "Main Chaupal" : "मुख्य चौपाल"}
                <span
                  aria-hidden="true"
                  className={`hidden lg:block absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#f97316] transition-transform duration-200 ease-out origin-left motion-reduce:transition-none ${
                    isMainActive ? "scale-x-100" : "scale-x-0"
                  }`}
                />
              </Link>

              <Link
                href="/community/discussion"
                aria-current={isRoomsActive ? "page" : undefined}
                className={`relative flex items-center justify-center lg:justify-start min-h-[48px] lg:min-h-0 px-2 lg:px-0 lg:py-2.5 text-center text-sm font-semibold transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#f97316] motion-reduce:transition-none ${
                  isRoomsActive
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-[#A1A1AA] hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {isEn ? "Discussion Rooms" : "चर्चा कक्ष"}
                <span
                  aria-hidden="true"
                  className={`hidden lg:block absolute bottom-0 left-0 right-0 h-[2px] rounded-full bg-[#f97316] transition-transform duration-200 ease-out origin-left motion-reduce:transition-none ${
                    isRoomsActive ? "scale-x-100" : "scale-x-0"
                  }`}
                />
              </Link>

              {/* Smooth full-width sliding active indicator for mobile 50/50 tabs */}
              {(isMainActive || isRoomsActive) && (
                <span
                  aria-hidden="true"
                  className={`lg:hidden pointer-events-none absolute bottom-0 left-0 w-1/2 h-[2px] rounded-full bg-[#f97316] transition-transform duration-200 ease-out motion-reduce:transition-none ${
                    isRoomsActive ? "translate-x-full" : "translate-x-0"
                  }`}
                />
              )}
            </nav>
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
