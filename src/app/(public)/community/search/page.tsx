"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Loader2, Newspaper, BookOpen, MessageSquare, User, LayoutGrid } from "lucide-react";
import { globalSearch, type SearchResult } from "@/lib/actions/searchActions";

/**
 * D-18: Context-aware unified search initiated from Chaupal.
 * Prioritizes Chaupal results while still surfacing relevant public News, Magazine, Rooms & Profiles.
 */
export default function ChaupalSearchPage() {
  const sp = useSearchParams();
  const initialQ = sp?.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await globalSearch(clean, { context: "chaupal" });
        setResults(res.filter((r) => r.type !== "chaupal_group"));
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const iconFor = (type: SearchResult["type"]) => {
    switch (type) {
      case "article":
        return <Newspaper className="w-4 h-4 text-blue-600" />;
      case "magazine":
        return <BookOpen className="w-4 h-4 text-purple-600" />;
      case "author":
        return <User className="w-4 h-4 text-emerald-600" />;
      case "chaupal_discussion":
        return <LayoutGrid className="w-4 h-4 text-orange-600" />;
      default:
        return <MessageSquare className="w-4 h-4 text-[#f97316]" />;
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="चौपाल, समाचार, पत्रिका, चर्चा कक्ष या लेखक खोजें..."
            autoFocus
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          संदर्भ-आधारित एकीकृत खोज: चौपाल के परिणाम प्राथमिकता पर दिखते हैं।
        </p>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : query.trim().length >= 2 && results.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          &ldquo;{query}&rdquo; के लिए कोई सार्वजनिक परिणाम नहीं मिला।
        </div>
      ) : (
        <div className="space-y-2.5">
          {results.map((r) => (
            <Link
              key={`${r.type}-${r.id}`}
              href={r.url}
              className="flex items-start gap-3 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700 rounded-2xl p-4 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                {iconFor(r.type)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">{r.title}</p>
                {r.subtitle && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{r.subtitle}</p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
