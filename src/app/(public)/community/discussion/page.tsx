"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, X } from "lucide-react";
import { getDiscussionRooms } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalRoomItem } from "@/lib/chaupal/types";
import { useLanguage } from "@/store/LanguageContext";
import RoomExplorerCard from "@/components/chaupal/discussion/RoomExplorerCard";
import { DIRECTORY_SCROLL_KEY } from "@/components/chaupal/discussion/RoomScrollReset";

function RoomGridSkeleton() {
  return (
    <div
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
      aria-busy="true"
      aria-label="Loading discussion rooms"
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-[#303238] bg-white dark:bg-[#1C1E22]"
        >
          <div className="w-full aspect-[16/9] animate-pulse bg-slate-100 dark:bg-[#23252A]" />
          <div className="p-3 sm:p-3.5 space-y-2">
            <div className="h-4 w-3/4 rounded animate-pulse bg-slate-100 dark:bg-[#23252A]" />
            <div className="h-3 w-full rounded animate-pulse bg-slate-100 dark:bg-[#23252A]" />
            <div className="h-3 w-2/3 rounded animate-pulse bg-slate-100 dark:bg-[#23252A]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Editorial Discussion Rooms Explorer.
 * Displays permanent database-backed discussion rooms (or approved taxonomy fallback)
 * in a clean, responsive 2 / 3 / 4-column editorial card grid with search & proposals.
 */
export default function DiscussionRoomsDirectoryPage() {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [rooms, setRooms] = useState<ChaupalRoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    getDiscussionRooms()
      .then(setRooms)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (loading || rooms.length === 0) return;
    try {
      const saved = sessionStorage.getItem(DIRECTORY_SCROLL_KEY);
      if (!saved) return;
      sessionStorage.removeItem(DIRECTORY_SCROLL_KEY);
      const y = Number(saved);
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: y, behavior: "instant" });
        });
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, [loading, rooms.length]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 180);
    return () => clearTimeout(timer);
  }, [query]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter((r) => {
      return (
        r.title.toLowerCase().includes(q) ||
        String(r.description || "").toLowerCase().includes(q) ||
        String(r.topicKey || "").toLowerCase().includes(q) ||
        String(r.slug || "").toLowerCase().includes(q)
      );
    });
  }, [rooms, debouncedQuery]);

  return (
    <div className="pt-3.5 sm:pt-5 space-y-4 sm:space-y-5">
      {/* Compact search & proposal bar directly above card grid */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? "Search discussion rooms..." : "चर्चा कक्ष खोजें..."}
            aria-label={isEn ? "Search discussion rooms" : "चर्चा कक्ष खोजें"}
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-[#303238] bg-slate-50/70 dark:bg-[#1C1E22] pl-9 pr-9 py-2 text-[13px] sm:text-sm text-slate-900 dark:text-[#F5F5F5] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDebouncedQuery("");
              }}
              aria-label={isEn ? "Clear search" : "खोज हटाएँ"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <Link
          href="/community/support?category=room_proposal"
          className="shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[40px] rounded-xl border border-slate-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] hover:border-[#f97316] hover:text-[#C2410C] dark:hover:text-[#FB923C] text-xs sm:text-[13px] font-medium text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{isEn ? "Propose Room" : "कक्ष प्रस्ताव"}</span>
          <span className="sm:hidden">{isEn ? "Propose" : "प्रस्ताव"}</span>
        </Link>
      </div>

      {loading ? (
        <RoomGridSkeleton />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#303238] py-12 px-4 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {isEn
              ? "No discussion rooms match your search."
              : "आपकी खोज के अनुरूप कोई चर्चा कक्ष नहीं मिला।"}
          </p>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setDebouncedQuery("");
              }}
              className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline"
            >
              {isEn ? "Clear search" : "खोज हटाएँ"}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5 items-stretch">
          {filtered.map((room, index) => (
            <RoomExplorerCard
              key={room.id}
              room={room}
              locale={locale}
              priority={index < 4}
            />
          ))}
        </div>
      )}
    </div>
  );
}
