"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, BookOpen, Newspaper } from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";
import type { EditorialSourceRef } from "@/lib/chaupal/types";

interface ChaupalEditorialCardProps {
  source: EditorialSourceRef;
  compact?: boolean;
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

/**
 * Compact, fully clickable reference-based editorial preview card shared across
 * Main Chaupal feed, Discussion Rooms, Thread detail, Profile reposts, Bookmarks,
 * and Composer previews.
 *
 * Shows ONLY:
 * 1. Publication identity (+ category when present)
 * 2. Article headline
 * 3. Short article excerpt (when not compact)
 * 4. Right-aligned cover image (expands text cleanly when absent)
 *
 * Original author attribution and full editorial metadata remain intact on the
 * canonical article page and in the database.
 */
export default function ChaupalEditorialCard({ source, compact = false }: ChaupalEditorialCardProps) {
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const isMagazine =
    source.sourceType === "magazine_issue" || source.sourceType === "magazine_article";

  if (source.status === "unavailable" || !source.canonicalUrl) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#303238] bg-slate-50/70 dark:bg-[#1C1E22]/50 px-3 py-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-[#A1A1AA]">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {isEn
            ? isMagazine
              ? "The original magazine issue is no longer publicly available."
              : "The original article is no longer publicly available."
            : isMagazine
              ? "मूल पत्रिका अंक अब सार्वजनिक रूप से उपलब्ध नहीं है।"
              : "मूल समाचार/लेख अब सार्वजनिक रूप से उपलब्ध नहीं है।"}
        </span>
      </div>
    );
  }

  const publicationLabel = isEn
    ? isMagazine
      ? "Yuvakshar Magazine"
      : "Yuvakshar Editorial"
    : isMagazine
      ? "युवाक्षर पत्रिका"
      : "युवाक्षर संपादकीय";

  const cardClasses =
    "group block cursor-pointer rounded-xl border border-[#E5E0D7] dark:border-[#303238] bg-[#FAF8F4]/80 dark:bg-[#181A1F] hover:bg-white dark:hover:bg-[#1C1E22] hover:border-[#F97316]/50 overflow-hidden transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#101114] motion-reduce:transition-none";

  const innerContent = (
    <div className={`flex items-center ${compact ? "gap-3 p-2.5" : "gap-3 sm:gap-4 p-3 sm:p-3.5"}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#C2410C] dark:text-[#FB923C] mb-1 min-w-0">
          {isMagazine ? (
            <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
          ) : (
            <Newspaper className="w-3 h-3 shrink-0" aria-hidden="true" />
          )}
          <span className="shrink-0">{publicationLabel}</span>
          {source.categoryName && (
            <span className="text-slate-500 dark:text-[#A1A1AA] truncate">
              · {source.categoryName}
            </span>
          )}
        </div>

        <h4 className="font-serif font-semibold text-[14px] sm:text-[15.5px] text-slate-900 dark:text-[#F5F5F5] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-200 line-clamp-2 leading-snug motion-reduce:transition-none">
          {source.title}
        </h4>

        {!compact && source.excerpt && (
          <p className="mt-1 text-[12px] sm:text-[12.5px] leading-relaxed text-slate-600 dark:text-[#A1A1AA] line-clamp-2">
            {source.excerpt}
          </p>
        )}
      </div>

      {source.coverImage && (
        <div
          className={`relative shrink-0 rounded-lg overflow-hidden bg-slate-200/70 dark:bg-[#23252A] ${
            compact
              ? "w-16 h-16"
              : "w-[76px] h-[64px] sm:w-[104px] sm:h-[78px]"
          }`}
        >
          <Image
            src={source.coverImage}
            alt={source.title || publicationLabel}
            fill
            unoptimized
            sizes={compact ? "64px" : "(max-width: 639px) 76px, 104px"}
            className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </div>
      )}
    </div>
  );

  if (isExternalUrl(source.canonicalUrl)) {
    return (
      <a
        href={source.canonicalUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={source.title || publicationLabel}
        className={cardClasses}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <Link
      href={source.canonicalUrl}
      aria-label={source.title || publicationLabel}
      className={cardClasses}
    >
      {innerContent}
    </Link>
  );
}
