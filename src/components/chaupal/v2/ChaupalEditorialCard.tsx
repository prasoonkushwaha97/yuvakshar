"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, BookOpen, ExternalLink, Newspaper } from "lucide-react";
import type { EditorialSourceRef } from "@/lib/chaupal/types";

interface ChaupalEditorialCardProps {
  source: EditorialSourceRef;
  compact?: boolean;
}

/**
 * Minimal reference-based editorial repost preview.
 * Preserves attribution & clearly separates official editorial content from member commentary.
 */
export default function ChaupalEditorialCard({ source, compact = false }: ChaupalEditorialCardProps) {
  const isMagazine = source.sourceType === "magazine_issue";

  if (source.status === "unavailable" || !source.canonicalUrl) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-3 py-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>मूल {isMagazine ? "पत्रिका अंक" : "समाचार/लेख"} अब सार्वजनिक रूप से उपलब्ध नहीं है।</span>
      </div>
    );
  }

  return (
    <Link
      href={source.canonicalUrl}
      className="group block rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700 overflow-hidden transition-colors"
    >
      <div className={`flex ${compact ? "gap-3 p-2.5" : "gap-3 p-3"} items-center`}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#ea580c] dark:text-orange-400 mb-0.5">
            {isMagazine ? <BookOpen className="w-3 h-3 shrink-0" /> : <Newspaper className="w-3 h-3 shrink-0" />}
            <span>{isMagazine ? "युवाक्षर पत्रिका" : "युवाक्षर संपादकीय"}</span>
            {source.categoryName && (
              <span className="text-slate-400 truncate">· {source.categoryName}</span>
            )}
          </div>

          <h4 className="font-serif font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors line-clamp-2 leading-snug">
            {source.title}
          </h4>

          {!compact && source.excerpt && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {source.excerpt}
            </p>
          )}

          <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{source.authorName || "युवाक्षर डेस्क"}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-0.5 font-medium text-slate-700 dark:text-slate-300 group-hover:text-[#f97316] shrink-0">
              {isMagazine ? "मूल अंक पढ़ें" : "मूल समाचार पढ़ें"}
              <ExternalLink className="w-2.5 h-2.5" />
            </span>
          </div>
        </div>

        {source.coverImage && (
          <div
            className={`relative shrink-0 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-hidden ${
              compact ? "w-16 h-16" : "w-20 h-20 sm:w-24 sm:h-20"
            }`}
          >
            <Image
              src={source.coverImage}
              alt={source.title || "मूल सामग्री"}
              fill
              unoptimized
              sizes={compact ? "64px" : "96px"}
              className="object-cover"
            />
          </div>
        )}
      </div>
    </Link>
  );
}
