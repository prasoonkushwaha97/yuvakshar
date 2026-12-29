"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, BookOpen, MessageSquare, Newspaper } from "lucide-react";
import type { EditorialSourceRef } from "@/lib/chaupal/types";

interface ChaupalMinimalSourceCardProps {
  source: EditorialSourceRef;
  /** Called synchronously before navigating so unsaved commentary is preserved. */
  onBeforeNavigate?: () => void;
}

/**
 * Minimal, fully clickable source preview card for repost & discussion composers.
 * Shows only: category + title (left) and compact thumbnail (right).
 */
export default function ChaupalMinimalSourceCard({
  source,
  onBeforeNavigate,
}: ChaupalMinimalSourceCardProps) {
  const isMagazine = source.sourceType === "magazine_issue" || source.sourceType === "magazine_article";
  const isChaupal = source.sourceType === "chaupal_post";

  if (source.status === "unavailable" || !source.canonicalUrl) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>यह मूल सामग्री अब उपलब्ध नहीं है।</span>
      </div>
    );
  }

  return (
    <Link
      href={source.canonicalUrl}
      onClick={() => onBeforeNavigate?.()}
      aria-label={source.title || "मूल सामग्री"}
      className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-[#f97316]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F172A] p-3 transition-colors"
    >
      <div className="flex-1 min-w-0">
        {source.categoryName && (
          <p className="text-[11px] font-semibold text-[#ea580c] dark:text-orange-400 truncate mb-0.5">
            {source.categoryName}
          </p>
        )}
        <p className="font-serif text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white group-hover:text-[#ea580c] dark:group-hover:text-orange-400 line-clamp-2 leading-snug transition-colors">
          {source.title}
        </p>
      </div>

      {source.coverImage ? (
        <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800">
          <Image
            src={source.coverImage}
            alt={source.title || ""}
            fill
            unoptimized
            sizes="72px"
            className="object-cover"
          />
        </div>
      ) : (
        <div
          className="w-12 h-12 shrink-0 rounded-lg bg-slate-200/70 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400"
          aria-hidden="true"
        >
          {isMagazine ? (
            <BookOpen className="w-5 h-5" />
          ) : isChaupal ? (
            <MessageSquare className="w-5 h-5" />
          ) : (
            <Newspaper className="w-5 h-5" />
          )}
        </div>
      )}
    </Link>
  );
}
