"use client";

import React from "react";
import { useLanguage } from "@/store/LanguageContext";

interface CategoryBadgeProps {
  category: string;
  className?: string;
}

export default function CategoryBadge({ category, className = "" }: CategoryBadgeProps) {
  const { getCategoryLabel } = useLanguage();
  const displayCategory = getCategoryLabel(category);

  return (
    <span className={`inline-block bg-[#f97316]/10 text-[#C2410C] dark:text-[#FB923C] font-sans font-extrabold uppercase text-[10px] tracking-wider px-2 py-0.5 rounded-sm border border-[#f97316]/20 select-none ${className}`}>
      {displayCategory}
    </span>
  );
}
