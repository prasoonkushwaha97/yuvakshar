"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Search } from "lucide-react";
import { getDiscussionRooms } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalRoomItem } from "@/lib/chaupal/types";
import SkeletonLoader from "@/components/chaupal/shared/SkeletonLoader";

/**
 * Compact, editorial list-based discussion rooms directory.
 * Avoids heavy decorative card grids while preserving room search, rules, and proposals.
 */
export default function DiscussionRoomsDirectoryPage() {
  const [rooms, setRooms] = useState<ChaupalRoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    getDiscussionRooms()
      .then(setRooms)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = rooms.filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title.toLowerCase().includes(q) ||
      String(r.description || "").toLowerCase().includes(q) ||
      String(r.topicKey || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="pt-3">
      {/* Compact filter & propose row */}
      <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="चर्चा कक्ष खोजें..."
            aria-label="चर्चा कक्ष खोजें"
            className="w-full rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 pl-8 pr-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />
        </div>
        <Link
          href="/community/support?category=room_proposal"
          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 hover:border-[#f97316] hover:text-[#ea580c] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors min-h-[34px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">कक्ष प्रस्ताव</span>
          <span className="sm:hidden">प्रस्ताव</span>
        </Link>
      </div>

      {loading ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          <SkeletonLoader type="room-item" count={6} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          आपकी खोज के अनुरूप कोई चर्चा कक्ष नहीं मिला।
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
          {filtered.map((room) => {
            const href = room.id.startsWith("topic:")
              ? `/community?topic=${encodeURIComponent(room.topicKey || "")}`
              : `/community/discussion/${room.id}`;
            return (
              <li key={room.id}>
                <Link
                  href={href}
                  className="group py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-900/30 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <h2 className="font-serif font-semibold text-[15px] sm:text-base text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors">
                      {room.title}
                    </h2>
                    {room.description && (
                      <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                        {room.description}
                      </p>
                    )}
                    {room.rules && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 line-clamp-1">
                        नियम: {room.rules}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#f97316] shrink-0 mt-1 transition-colors" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
