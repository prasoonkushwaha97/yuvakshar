"use client";

import React, { useState } from "react";
import { getRoomVisualIdentity, type RoomVisualIdentity } from "@/lib/chaupal/roomVisuals";

function EditorialMotif({ motif, className }: { motif: RoomVisualIdentity["motif"]; className?: string }) {
  const stroke = "currentColor";
  switch (motif) {
    case "pillars":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M26 24H134M34 32V68M62 32V68M98 32V68M126 32V68M22 72H138M44 24L80 10L116 24" stroke={stroke} strokeWidth="1.2" opacity="0.24" />
        </svg>
      );
    case "scale":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M80 18V72M46 32H114M58 72H102M46 32L36 52H56L46 32ZM114 32L104 52H124L114 32Z" stroke={stroke} strokeWidth="1.2" opacity="0.24" />
        </svg>
      );
    case "grid":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M24 68H136M34 68V52M54 68V44M74 68V36M94 68V48M114 68V28M134 68V20" stroke={stroke} strokeWidth="1.4" opacity="0.24" />
          <path d="M34 50L54 42L74 34L94 46L114 26L134 18" stroke={stroke} strokeWidth="1.1" opacity="0.18" />
        </svg>
      );
    case "book":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M80 24V70M80 24C68 18 46 20 34 26V66C46 60 68 60 80 70M80 24C92 18 114 20 126 26V66C114 60 92 60 80 70" stroke={stroke} strokeWidth="1.2" opacity="0.24" />
        </svg>
      );
    case "quill":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M40 70L106 18C118 14 126 22 122 34L70 68H40Z" stroke={stroke} strokeWidth="1.2" opacity="0.22" />
          <path d="M34 74H126" stroke={stroke} strokeWidth="1" opacity="0.18" />
        </svg>
      );
    case "orbit":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <ellipse cx="80" cy="45" rx="46" ry="16" stroke={stroke} strokeWidth="1.1" opacity="0.22" transform="rotate(-18 80 45)" />
          <ellipse cx="80" cy="45" rx="46" ry="16" stroke={stroke} strokeWidth="1.1" opacity="0.18" transform="rotate(18 80 45)" />
          <circle cx="80" cy="45" r="5" stroke={stroke} strokeWidth="1.2" opacity="0.28" />
        </svg>
      );
    case "leaf":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M48 66C52 34 86 20 116 22C112 52 84 68 48 66Z" stroke={stroke} strokeWidth="1.2" opacity="0.24" />
          <path d="M48 66L98 34" stroke={stroke} strokeWidth="1" opacity="0.2" />
        </svg>
      );
    case "globe":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <circle cx="80" cy="45" r="28" stroke={stroke} strokeWidth="1.2" opacity="0.22" />
          <ellipse cx="80" cy="45" rx="12" ry="28" stroke={stroke} strokeWidth="1.1" opacity="0.18" />
          <path d="M52 45H108M56 32H104M56 58H104" stroke={stroke} strokeWidth="1" opacity="0.18" />
        </svg>
      );
    case "arch":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M28 72V44C28 24 52 16 80 16C108 16 132 24 132 44V72M52 72V46C52 34 64 28 80 28C96 28 108 34 108 46V72" stroke={stroke} strokeWidth="1.2" opacity="0.22" />
        </svg>
      );
    case "scroll":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <rect x="42" y="20" width="76" height="50" rx="4" stroke={stroke} strokeWidth="1.2" opacity="0.22" />
          <path d="M56 34H104M56 45H104M56 56H88" stroke={stroke} strokeWidth="1.1" opacity="0.2" />
        </svg>
      );
    case "horizon":
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M20 62H140M36 62L62 40L82 54L104 34L128 62" stroke={stroke} strokeWidth="1.2" opacity="0.24" />
          <circle cx="114" cy="26" r="7" stroke={stroke} strokeWidth="1.1" opacity="0.18" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 160 90" fill="none" className={className} aria-hidden="true">
          <path d="M32 28H128M32 44H128M32 60H96" stroke={stroke} strokeWidth="1.2" opacity="0.22" />
        </svg>
      );
  }
}

export default function RoomCoverVisual({
  coverImageUrl,
  coverAlt,
  title,
  topicKey,
  slug,
  locale = "hi",
  className = "",
  priority = false,
}: {
  coverImageUrl?: string | null;
  coverAlt?: string | null;
  title: string;
  topicKey?: string | null;
  slug?: string | null;
  locale?: "hi" | "en";
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const visual = getRoomVisualIdentity(topicKey || slug);
  const showImage = Boolean(coverImageUrl && coverImageUrl.trim() && !failed);

  if (showImage) {
    return (
      <div className={`relative w-full aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-[#1C1E22] ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverImageUrl!}
          alt={coverAlt?.trim() || title}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden flex items-center justify-center border-b border-slate-200/70 dark:border-[#303238] ${visual.bgClass} ${visual.accentClass} ${className}`}
    >
      <EditorialMotif motif={visual.motif} className="absolute inset-0 h-full w-full" />
      <span className="relative z-10 font-serif text-lg sm:text-xl font-semibold tracking-tight opacity-85 select-none">
        {locale === "en" ? visual.labelEn : visual.monogramHi}
      </span>
    </div>
  );
}
