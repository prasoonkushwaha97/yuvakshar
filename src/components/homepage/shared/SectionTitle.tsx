"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";

interface SectionTitleProps {
  title: string;
  titleEn?: string;
  link?: string;
  linkLabelHi?: string;
  linkLabelEn?: string;
  id?: string;
  className?: string;
}

export default function SectionTitle({
  title,
  titleEn,
  link,
  linkLabelHi = "सभी देखें",
  linkLabelEn = "View All",
  id,
  className = "",
}: SectionTitleProps) {
  const { locale } = useLanguage();
  const displayTitle = locale === "en" && titleEn ? titleEn : title;
  const displayLinkLabel = locale === "en" ? linkLabelEn : linkLabelHi;

  return (
    <div
      className={`flex items-center justify-between gap-3 mb-3.5 md:mb-4 pb-2.5 border-b border-stone-200 dark:border-[#303238] ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="w-1 h-5 rounded-full bg-[#F97316] shrink-0"
          aria-hidden="true"
        />
        <h2
          id={id}
          className="text-lg sm:text-xl font-serif font-bold tracking-tight text-stone-900 dark:text-[#F5F5F5] leading-[1.4] truncate"
        >
          {displayTitle}
        </h2>
      </div>

      {link && (
        <Link
          href={link}
          className="inline-flex items-center gap-0.5 text-xs font-sans font-semibold text-[#C2410C] dark:text-[#FB923C] hover:text-[#EA580C] dark:hover:text-[#FDBA74] transition-colors duration-150 group shrink-0 min-h-[36px] pl-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-md"
        >
          <span>{displayLinkLabel}</span>
          <ChevronRight
            className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      )}
    </div>
  );
}
