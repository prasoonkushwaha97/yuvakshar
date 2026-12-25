"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, ExternalLink, Newspaper, AlertCircle } from "lucide-react";
import type { EditorialSourceRef } from "@/lib/chaupal/types";

interface ChaupalEditorialCardProps {
  source: EditorialSourceRef;
  compact?: boolean;
}

/**
 * Reference-based editorial source card displayed inside Chaupal reposts.
 * Clearly distinguishes official Yuvakshar editorial content from member commentary.
 * If the source becomes unpublished/restricted/deleted, displays a safe unavailable state.
 */
export default function ChaupalEditorialCard({ source, compact = false }: ChaupalEditorialCardProps) {
  const isMagazine = source.sourceType === "magazine_issue";

  if (source.status === "unavailable" || !source.canonicalUrl) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>मूल {isMagazine ? "पत्रिका अंक" : "समाचार/लेख"} अब सार्वजनिक रूप से उपलब्ध नहीं है।</span>
      </div>
    );
  }

  return (
    <Link
      href={source.canonicalUrl}
      className="group block rounded-xl border border-slate-200 dark:border-slate-700/80 bg-[#FDFCF7] dark:bg-slate-900/70 hover:border-orange-300 dark:hover:border-orange-700 overflow-hidden transition-colors"
    >
      <div className={`flex ${compact ? "gap-3 p-3" : "flex-col sm:flex-row"}`}>
        {source.coverImage && (
          <div
            className={`relative shrink-0 bg-slate-100 dark:bg-slate-800 overflow-hidden ${
              compact ? "w-20 h-16 rounded-lg" : "w-full sm:w-44 aspect-[16/10] sm:aspect-auto sm:min-h-[120px]"
            }`}
          >
            <Image
              src={source.coverImage}
              alt={source.title || "मूल सामग्री"}
              fill
              unoptimized
              sizes={compact ? "80px" : "(max-width: 640px) 100vw, 176px"}
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        )}

        <div className={`${compact ? "py-0.5" : "p-3.5 sm:p-4"} flex-1 min-w-0`}>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#f97316] uppercase tracking-wide mb-1">
            {isMagazine ? <BookOpen className="w-3.5 h-3.5" /> : <Newspaper className="w-3.5 h-3.5" />}
            <span>{isMagazine ? "युवाक्षर ई-पत्रिका" : "युवाक्षर संपादकीय"}</span>
            {source.categoryName && (
              <span className="text-slate-400 font-semibold normal-case">· {source.categoryName}</span>
            )}
          </div>

          <h4 className={`font-serif font-bold text-slate-900 dark:text-white group-hover:text-[#f97316] transition-colors line-clamp-2 ${compact ? "text-sm" : "text-base leading-snug"}`}>
            {source.title}
          </h4>

          {!compact && source.excerpt && (
            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
              {source.excerpt}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>लेखक/स्रोत: {source.authorName || "युवाक्षर डेस्क"}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#f97316]">
              {isMagazine ? "मूल अंक पढ़ें" : "मूल समाचार पढ़ें"}
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
