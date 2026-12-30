"use client";

import React, { useState } from "react";
import { getRoomPhotoCover, getRoomVisualIdentity } from "@/lib/chaupal/roomVisuals";

export default function RoomCoverVisual({
  coverImageUrl,
  coverAlt,
  title,
  topicKey,
  slug,
  roomId,
  locale = "hi",
  className = "",
  sizes = "(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 270px",
  priority = false,
}: {
  coverImageUrl?: string | null;
  coverAlt?: string | null;
  title: string;
  topicKey?: string | null;
  slug?: string | null;
  roomId?: string | null;
  locale?: "hi" | "en";
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const visual = getRoomVisualIdentity(topicKey || slug);
  const localPhoto = getRoomPhotoCover(topicKey || slug || roomId);

  const explicitUrl = coverImageUrl?.trim() || "";
  const isLocalBundledUrl = explicitUrl.startsWith("/images/chaupal-rooms/");
  const resolvedSrc = explicitUrl || localPhoto?.src || "";
  const resolvedSrcSet = (!explicitUrl || isLocalBundledUrl) && localPhoto ? localPhoto.srcSet : undefined;
  const resolvedAlt =
    coverAlt?.trim() ||
    (localPhoto ? (locale === "en" ? localPhoto.altEn : localPhoto.altHi) : title);

  const showImage = Boolean(resolvedSrc && !failed);

  if (showImage) {
    return (
      <div className={`relative w-full aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-[#1C1E22] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedSrc}
          srcSet={resolvedSrcSet}
          sizes={resolvedSrcSet ? sizes : undefined}
          alt={resolvedAlt}
          width={640}
          height={360}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-[220ms] ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
    );
  }

  // Exceptional failure fallback only — not used as a normal cover for active rooms
  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden flex items-center justify-center border-b border-slate-200/70 dark:border-[#303238] ${visual.bgClass} ${visual.accentClass} ${className}`}
    >
      <span className="font-serif text-base sm:text-lg font-semibold tracking-tight opacity-75 select-none">
        {locale === "en" ? visual.labelEn : visual.monogramHi}
      </span>
    </div>
  );
}
