"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, LayoutGrid, Plus, Search, ArrowRight, Loader2 } from "lucide-react";
import { getDiscussionRooms } from "@/lib/actions/chaupalFeedActions";
import type { ChaupalRoomItem } from "@/lib/chaupal/types";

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
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-[#f97316]" />
              चर्चा कक्ष निर्देशिका
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              विषय-आधारित स्थायी सार्वजनिक संवाद कक्ष। नए कक्ष का प्रस्ताव भी भेजा जा सकता है।
            </p>
          </div>
          <Link
            href="/community/support?category=room_proposal"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 text-xs font-bold hover:bg-orange-100 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            नया कक्ष प्रस्तावित करें
          </Link>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="चर्चा कक्ष खोजें..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          आपकी खोज के अनुरूप कोई चर्चा कक्ष नहीं मिला।
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filtered.map((room) => {
            const href = room.id.startsWith("topic:")
              ? `/community?topic=${encodeURIComponent(room.topicKey || "")}`
              : `/community/discussion/${room.id}`;
            return (
              <Link
                key={room.id}
                href={href}
                className="group bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700 rounded-2xl p-4 flex flex-col justify-between transition-colors"
              >
                <div>
                  <h3 className="font-serif font-bold text-base text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors">
                    {room.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {room.description}
                  </p>
                  {room.rules && (
                    <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-lg">
                      <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                      <span>{room.rules}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#f97316]">
                  <span>चर्चाएँ देखें</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
