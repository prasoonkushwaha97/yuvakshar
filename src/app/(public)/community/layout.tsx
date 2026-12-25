"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, FileText, LifeBuoy, MessageSquare, PenSquare, Search, LayoutGrid } from "lucide-react";
import { CHAUPAL_IDENTITY } from "@/lib/chaupal/types";
import SkeletonLoader from "@/components/chaupal/shared/SkeletonLoader";
import { useCms } from "@/store/CmsContext";

/**
 * D-15: Single-column desktop & responsive layout.
 * D-02: Exactly two primary sections: Main Chaupal (मुख्य चौपाल) and Discussion Rooms (चर्चा कक्ष).
 * D-08 / D-12: No Groups, no Follow, no sidebars, no duplicate notification bell (uses global header bell).
 */
export default function ChaupalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/community";
  const { currentUser } = useCms();

  const isRoomsActive = pathname.startsWith("/community/discussion") && !pathname.startsWith("/community/discussion/thread/");
  const isMainActive = pathname === "/community" || pathname.startsWith("/community/discussion/thread/");

  return (
    <div className="min-h-screen bg-[#FDFCF7] dark:bg-[#090D16] pb-24 lg:pb-14">
      <div className="max-w-[760px] mx-auto px-3 sm:px-5 pt-4 sm:pt-6">
        {/* Compact Intellectual Platform Header */}
        <header className="mb-4 sm:mb-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <Link href="/community" className="inline-block group">
                <h1 className="font-serif font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight group-hover:text-[#f97316] transition-colors">
                  {CHAUPAL_IDENTITY.titleHi}
                </h1>
              </Link>
              <p className="text-xs sm:text-sm font-medium text-[#f97316] mt-0.5">
                {CHAUPAL_IDENTITY.subtitleHi}
                <span className="text-slate-500 dark:text-slate-400 font-normal hidden sm:inline">
                  {" "}· {CHAUPAL_IDENTITY.philosophyHi}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/community/search"
                aria-label="चौपाल खोज"
                className="p-2.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 hover:text-[#f97316] hover:border-orange-300 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <Search className="w-4 h-4" />
              </Link>
              <Link
                href="/community/compose"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors min-h-[40px]"
              >
                <PenSquare className="w-4 h-4" />
                <span>नई प्रस्तुति</span>
              </Link>
            </div>
          </div>

          {/* D-02: Exactly TWO primary navigation tabs */}
          <nav
            aria-label="चौपाल मुख्य अनुभाग"
            className="flex items-center border-b border-slate-200 dark:border-slate-800 gap-1"
          >
            <Link
              href="/community"
              className={`relative flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition-colors ${
                isMainActive
                  ? "text-[#f97316]"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>मुख्य चौपाल</span>
              {isMainActive && (
                <span className="absolute bottom-0 left-2 right-2 h-[2.5px] bg-[#f97316] rounded-t-full" />
              )}
            </Link>

            <Link
              href="/community/discussion"
              className={`relative flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition-colors ${
                isRoomsActive
                  ? "text-[#f97316]"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>चर्चा कक्ष</span>
              {isRoomsActive && (
                <span className="absolute bottom-0 left-2 right-2 h-[2.5px] bg-[#f97316] rounded-t-full" />
              )}
            </Link>
          </nav>

          {/* Compact secondary links (NOT primary tabs) */}
          <div className="flex items-center gap-3 overflow-x-auto py-2 text-xs text-slate-600 dark:text-slate-400 scrollbar-none">
            {currentUser && (
              <>
                <Link
                  href="/community/my-posts"
                  className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-[#f97316] ${
                    pathname === "/community/my-posts" ? "text-[#f97316] font-bold" : ""
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  मेरी पोस्ट / ड्राफ्ट
                </Link>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                <Link
                  href="/community/bookmarks"
                  className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-[#f97316] ${
                    pathname === "/community/bookmarks" ? "text-[#f97316] font-bold" : ""
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  बुकमार्क
                </Link>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              </>
            )}
            <Link
              href="/community/support"
              className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-[#f97316] ${
                pathname === "/community/support" ? "text-[#f97316] font-bold" : ""
              }`}
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              प्रशासनिक सहायता / अपील
            </Link>
          </div>
        </header>

        {/* Single-Column Content Area */}
        <main className="w-full min-w-0">
          <Suspense
            fallback={
              <div className="py-4">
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
