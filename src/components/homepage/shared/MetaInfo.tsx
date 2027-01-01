"use client";

import React from "react";
import BookmarkButton from "./BookmarkButton";
import ShareButton from "./ShareButton";
import { formatDisplayDate } from "@/utils/date";
import UserIdentity from "@/components/shared/UserIdentity";
import { useLanguage } from "@/store/LanguageContext";
import { Profile } from "@/store/types";

interface MetaInfoProps {
  articleId?: string;
  slug?: string;
  author: string;
  authorProfile?: Partial<Profile> | null;
  date: string;
  title?: string;
  showActions?: boolean;
  className?: string;
}

export default function MetaInfo({
  articleId,
  slug,
  author,
  authorProfile,
  date,
  title,
  showActions = false,
  className = "",
}: MetaInfoProps) {
  const { locale } = useLanguage();
  const cleanDate = formatDisplayDate(date, locale === "en" ? "en" : "hi");

  // Minimal fallback user for UserIdentity resolution
  const initialUser = authorProfile || { name: author };

  return (
    <div
      className={`flex items-center justify-between gap-2 text-xs text-stone-600 dark:text-[#A1A1AA] font-sans w-full min-w-0 ${className}`}
    >
      {/* Left: Author & Date Block */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <div className="min-w-0 truncate">
          <UserIdentity
            user={initialUser}
            variant="inline"
            showAvatar={true}
            showBadge={true}
            className="text-stone-800 dark:text-stone-200 font-medium"
          />
        </div>
        {cleanDate && (
          <>
            <span className="text-stone-400 dark:text-stone-600 shrink-0" aria-hidden="true">
              •
            </span>
            <time
              dateTime={date || undefined}
              className="text-stone-500 dark:text-[#A1A1AA] shrink-0 whitespace-nowrap"
            >
              {cleanDate}
            </time>
          </>
        )}
      </div>

      {/* Right: Actions */}
      {showActions && articleId && (
        <div className="flex items-center gap-1 border-l border-stone-200 dark:border-[#303238] pl-2 ml-auto shrink-0">
          <BookmarkButton articleId={articleId} />
          <ShareButton articleId={articleId} slug={slug} title={title || ""} />
        </div>
      )}
    </div>
  );
}
