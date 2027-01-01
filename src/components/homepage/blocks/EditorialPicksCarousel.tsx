"use client";

import React, { useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl } from "@/utils/routes";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import { formatDisplayDate } from "@/utils/date";
import { useLanguage } from "@/store/LanguageContext";
import SectionTitle from "@/components/homepage/shared/SectionTitle";

interface EditorialPicksCarouselProps {
  picks: any[];
}

/**
 * Responsive Editorial Picks carousel:
 * - Mobile: clean 16px (12px <360px) left/right margins with native scroll-snap,
 *   84vw cards revealing a controlled preview of the next card, and natural
 *   content-driven heights so author metadata never floats away from descriptions.
 * - Tablet/Desktop: balanced 2-column / 4-column grid with aligned bottom metadata.
 * - Keyboard accessible with ArrowLeft/ArrowRight horizontal scroll support.
 * - Zero autoplay.
 */
export default function EditorialPicksCarousel({ picks }: EditorialPicksCarouselProps) {
  const { locale, getCategoryLabel } = useLanguage();
  const trackRef = useRef<HTMLDivElement>(null);

  if (!picks || picks.length === 0) return null;

  const isSingle = picks.length === 1;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || isSingle) return;
    if (el.scrollWidth <= el.clientWidth) return;

    const scrollAmount = Math.round(el.clientWidth * 0.85);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      el.scrollBy({ left: scrollAmount, behavior: "smooth" });
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      el.scrollBy({ left: -scrollAmount, behavior: "smooth" });
    }
  };

  return (
    <section
      aria-labelledby="homepage-editorial-picks-heading"
      className="w-full max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8 py-6 lg:py-8"
    >
      <SectionTitle
        id="homepage-editorial-picks-heading"
        title="संपादकीय चयन"
        titleEn="Editorial Picks"
      />

      <div
        ref={trackRef}
        tabIndex={isSingle ? -1 : 0}
        onKeyDown={handleKeyDown}
        role={isSingle ? undefined : "region"}
        aria-roledescription={isSingle ? undefined : "carousel"}
        aria-label={locale === "en" ? "Editorial Picks" : "संपादकीय चयन"}
        className={
          isSingle
            ? "grid grid-cols-1 max-w-md"
            : "flex items-start sm:items-stretch sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory scroll-px-4 max-[359px]:scroll-px-3 scrollbar-none -mx-4 px-4 max-[359px]:-mx-3 max-[359px]:px-3 sm:mx-0 sm:px-0 pb-1 sm:pb-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-xl"
        }
      >
        {picks.map((art: any) => {
          const title = stripMarkdown(art.title || art.title_hi || "");
          const summary = stripMarkdown(art.summary || art.summary_hi || "");
          const imageUrl = getArticleImage(art);
          const authorName = art.profiles?.name || art.author || "युवाक्षर";
          const categoryLabel = getCategoryLabel(art.category || "संपादकीय");
          const dateRaw = art.published_at || art.created_at || "";
          const formattedDate = formatDisplayDate(
            dateRaw,
            locale === "en" ? "en" : "hi"
          );

          return (
            <article
              key={art.id}
              className={`group flex flex-col bg-white dark:bg-[#1C1E22] rounded-2xl p-3 border border-stone-200/80 dark:border-[#303238] hover:border-[#F97316]/40 dark:hover:border-[#F97316]/40 hover:shadow-sm active:scale-[0.99] transition-all duration-200 ${
                isSingle
                  ? "w-full"
                  : "w-[84vw] max-w-[330px] sm:w-auto sm:max-w-none shrink-0 sm:shrink sm:h-full snap-start"
              }`}
            >
              <Link
                href={getArticleUrl(art)}
                className="block relative aspect-[16/10] w-full overflow-hidden bg-stone-100 dark:bg-[#151619] mb-2.5 rounded-xl shrink-0"
              >
                <Image
                  src={imageUrl}
                  alt={title}
                  onError={handleImageError}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ease-out"
                  loading="lazy"
                  fill
                  unoptimized
                  sizes="(max-width: 639px) 84vw, (max-width: 1023px) 50vw, 25vw"
                />
              </Link>

              <div className="flex flex-1 flex-col min-w-0 px-0.5">
                <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-[#C2410C] dark:text-[#FB923C] mb-1 truncate">
                  {categoryLabel}
                </span>

                <Link href={getArticleUrl(art)} className="block">
                  <h3 className="text-[15px] sm:text-base font-serif font-bold leading-[1.48] text-stone-900 dark:text-[#F5F5F5] line-clamp-2 group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-150">
                    {title}
                  </h3>
                </Link>

                {summary && (
                  <p className="mt-1.5 text-stone-600 dark:text-[#A1A1AA] text-[13px] leading-relaxed font-serif line-clamp-2">
                    {summary}
                  </p>
                )}

                <div className="mt-3 sm:mt-auto pt-2.5 border-t border-stone-100 dark:border-[#303238]/80 text-xs text-stone-500 dark:text-[#A1A1AA] flex items-center gap-1.5 min-w-0">
                  <span className="font-medium text-stone-700 dark:text-stone-300 truncate">
                    {authorName}
                  </span>
                  {formattedDate && (
                    <>
                      <span aria-hidden="true" className="shrink-0">
                        •
                      </span>
                      <time dateTime={dateRaw} className="shrink-0 whitespace-nowrap">
                        {formattedDate}
                      </time>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
