"use client";

import React from "react";
import { useCms } from "@/store/CmsContext";
import SectionTitle from "../shared/SectionTitle";
import ArticleCardLarge from "../cards/ArticleCardLarge";
import ArticleCardMedium from "../cards/ArticleCardMedium";
import SectionContainer from "../layout/SectionContainer";
import { useLanguage } from "@/store/LanguageContext";

interface CategoryBlockProps {
  categoryName: string; // Hindi name matching category field, e.g. "शिक्षा", "साहित्य"
  englishName?: string;  // English fallback title
  limit?: number;
  excludeIds?: string[];
}

export default function CategoryBlock({ categoryName, englishName, limit = 4, excludeIds = [] }: CategoryBlockProps) {
  const { articles } = useCms();
  const { getCategoryLabel } = useLanguage();

  const categoryArticles = articles
    .filter((art: any) => art.status === "Published")
    .filter((art: any) => !excludeIds.includes(art.id))
    .filter(
      (art: any) => 
        art.category?.trim().toLowerCase() === categoryName.toLowerCase() ||
        (englishName && art.category?.trim().toLowerCase() === englishName.toLowerCase())
    );

  // If no articles match this category, hide the block entirely
  if (categoryArticles.length === 0) return null;

  const featured = categoryArticles[0];
  const secondary = categoryArticles.slice(1, limit);
  const displayTitle = getCategoryLabel({ name: categoryName, name_en: englishName });

  return (
    <SectionContainer bgClassName="bg-[#FAFAF9] dark:bg-[#101114]">
      <div className="w-full py-0.5">
      {/* Category Section Header */}
      <SectionTitle title={displayTitle} link={`/category/${encodeURIComponent(categoryName)}`} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Column: 1 Featured Story */}
        <div className="lg:col-span-5 flex">
          <ArticleCardLarge article={featured} />
        </div>

        {/* Right Column: 4 Secondary Stories (2x2 Grid) */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6 lg:gap-6">
          {secondary.map((art: any) => (
            <ArticleCardMedium key={art.id} article={art} showImage={true} />
          ))}
          {/* Fill empty grid blocks if count is low to keep newspaper density */}
          {secondary.length === 0 && (
            <div className="col-span-1 sm:col-span-2 py-8 text-center text-xs text-gray-400 dark:text-gray-600 font-serif">
              शीघ्र ही और लेख प्रकाशित किए जाएंगे।
            </div>
          )}
        </div>
      </div>
    </div>
    </SectionContainer>
  );
}
