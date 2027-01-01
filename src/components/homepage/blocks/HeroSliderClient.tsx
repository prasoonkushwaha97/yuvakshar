"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl } from "@/utils/routes";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import Avatar from "@/components/shared/Avatar";
import AuthorLink from "@/components/shared/AuthorLink";
import { useLanguage } from "@/store/LanguageContext";

interface HeroSliderClientProps {
  slides: any[];
  editorialStack: { title: string; article: any }[];
}

/**
 * Interactive Hero block that renders slide 0 immediately in SSR HTML with a semantic <h1>,
 * eliminating client-side loading skeletons, framer-motion LCP delay, and auth blocking.
 */
export default function HeroSliderClient({ slides, editorialStack }: HeroSliderClientProps) {
  const { locale, getCategoryLabel } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  useEffect(() => {
    if (slides.length <= 1) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev >= slides.length - 1 ? 0 : prev + 1));
    }, 7000);
    return () => clearInterval(interval);
  }, [slides.length]);

  const currentArticle = slides[currentIndex] || slides[0];
  if (!currentArticle) return null;

  const authorProfile = currentArticle.profiles || currentArticle.authorProfile || null;
  const authorName = authorProfile?.name || currentArticle.author || "युवाक्षर";
  const headline = stripMarkdown(currentArticle.title || currentArticle.title_hi || "");
  const rawSummary = stripMarkdown(currentArticle.summary || currentArticle.summary_hi || "");
  const summary = rawSummary.length > 160 ? `${rawSummary.substring(0, 160)}...` : rawSummary;
  const pubDate = currentArticle.published_at || currentArticle.created_at;
  const formattedDate = pubDate
    ? new Date(pubDate).toLocaleDateString(locale === "en" ? "en-IN" : "hi-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const HeadingTag = currentIndex === 0 ? "h1" : "h2";

  return (
    <section className="w-full max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8 pt-2 lg:pt-4 pb-0">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 lg:gap-5 h-full font-sans">
        {/* LEFT COLUMN: HERO SLIDER (70% width -> 8 cols) */}
        <div className="lg:col-span-8 relative h-[400px] sm:h-[420px] md:h-[480px] rounded-2xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.06)] dark:shadow-none group bg-stone-100 dark:bg-[#1C1E22] border border-stone-200 dark:border-[#303238]">
          {/* Category Badge */}
          <div className="absolute top-5 left-5 md:top-6 md:left-6 lg:top-8 lg:left-8 z-30">
            <span className="bg-[#c2410c] text-white text-[11px] md:text-xs font-sans font-bold uppercase tracking-widest px-4 py-1.5 md:py-2 rounded-lg shadow-md">
              {getCategoryLabel(currentArticle.category || "मुख्य समाचार")}
            </span>
          </div>

          {/* Dedicated Top-Right Slider Controls (never overlaps titles or author metadata) */}
          {slides.length > 1 && (
            <div className="absolute top-5 right-5 md:top-6 md:right-6 lg:top-8 lg:right-8 z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={prevSlide}
                className="flex w-9 h-9 md:w-10 md:h-10 rounded-full bg-black/55 border border-white/25 items-center justify-center text-white hover:bg-[#F97316] hover:border-[#F97316] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] transition-colors duration-150 cursor-pointer"
                aria-label="पिछला लेख"
              >
                <ChevronLeft className="w-4 h-4 md:w-5 md:h-5" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                className="flex w-9 h-9 md:w-10 md:h-10 rounded-full bg-black/55 border border-white/25 items-center justify-center text-white hover:bg-[#F97316] hover:border-[#F97316] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] transition-colors duration-150 cursor-pointer"
                aria-label="अगला लेख"
              >
                <ChevronRight className="w-4 h-4 md:w-5 md:h-5" />
              </button>
            </div>
          )}

          {/* Lead Image — immediately present in SSR HTML with high fetchPriority */}
          <div className="absolute inset-0 w-full h-full">
            <Image
              src={getArticleImage(currentArticle)}
              alt={headline}
              onError={handleImageError}
              className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
              priority={currentIndex === 0}
              fetchPriority={currentIndex === 0 ? "high" : "auto"}
              loading="eager"
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 66vw"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 via-45% to-transparent" />
          </div>

          {/* Full Card Click Overlay */}
          <Link
            href={getArticleUrl(currentArticle)}
            className="absolute inset-0 z-10"
            aria-label={headline}
          />

          {/* Bottom Left Content Area */}
          <div className="absolute bottom-0 left-0 z-20 p-6 pb-10 md:p-8 md:pb-11 lg:p-10 lg:pb-12 pr-6 md:pr-24 text-white w-full pointer-events-none flex flex-col justify-end">
            <HeadingTag className="text-[26px] sm:text-[30px] md:text-[36px] lg:text-[42px] font-serif font-bold leading-[1.38] drop-shadow-md mb-4 md:mb-4 line-clamp-3 md:line-clamp-none w-full max-w-[96%] md:max-w-[90%] pointer-events-auto">
              <Link href={getArticleUrl(currentArticle)} className="hover:text-orange-200 transition-colors">
                {headline}
              </Link>
            </HeadingTag>

            {/* Author Block */}
            <div className="flex flex-wrap items-center gap-3 text-sm md:text-base font-sans text-stone-200 pointer-events-auto">
              <AuthorLink
                author={authorProfile || { name: authorName }}
                className="hover:text-orange-300 transition-colors font-bold cursor-pointer rounded flex items-center gap-2"
              >
                <Avatar
                  url={authorProfile?.avatar_url}
                  alt={authorName}
                  className="h-9 w-9 md:h-10 md:w-10 flex-shrink-0"
                  name={authorName}
                />
                <span className="text-[15px] md:text-base">{authorName}</span>
                {authorProfile?.verified && (
                  <svg className="w-4 h-4 text-blue-400 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-label="सत्यापित लेखक">
                    <path
                      fillRule="evenodd"
                      d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </AuthorLink>
              {formattedDate && (
                <>
                  <span className="text-stone-400" aria-hidden="true">•</span>
                  <time dateTime={pubDate} className="text-stone-200">{formattedDate}</time>
                </>
              )}
            </div>

            {summary && (
              <p className="hidden md:block text-stone-200 text-sm lg:text-base leading-relaxed line-clamp-2 max-w-[85%] md:max-w-[78%] font-serif font-normal mt-3">
                {summary}
              </p>
            )}
          </div>

          {/* Slide Pagination Dots */}
          {slides.length > 1 && (
            <div className="absolute bottom-5 right-5 md:bottom-7 md:right-7 z-30 flex space-x-1.5" role="tablist" aria-label="मुख्य समाचार स्लाइड">
              {slides.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === currentIndex}
                  onClick={() => setCurrentIndex(idx)}
                  className="min-h-[24px] min-w-[24px] flex items-center justify-center cursor-pointer"
                  aria-label={`स्लाइड ${idx + 1}`}
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-200 ${
                      idx === currentIndex ? "bg-[#F97316] w-6" : "bg-white/60 w-2"
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: EDITORIAL STACK (30% width -> 4 cols) */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-3.5 h-full">
          {editorialStack.map(({ title: sectionTitle, article }) => {
            const title = stripMarkdown(article.title || article.title_hi || "");
            const imageUrl = getArticleImage(article);

            return (
              <article
                key={article.id}
                className="group/card flex items-center gap-3.5 bg-white dark:bg-[#1C1E22] p-3 sm:p-3.5 rounded-2xl border border-stone-200/80 dark:border-[#303238] hover:shadow-sm dark:hover:bg-[#23252A] active:scale-[0.99] hover:border-[#F97316]/40 transition-all duration-200 flex-1 min-h-[108px]"
              >
                <Link
                  href={getArticleUrl(article)}
                  className="block relative w-20 h-20 shrink-0 overflow-hidden bg-stone-100 dark:bg-[#23252A] rounded-xl border border-stone-200/60 dark:border-[#303238]"
                >
                  <Image
                    src={imageUrl}
                    alt={title}
                    onError={handleImageError}
                    className="w-full h-full object-cover group-hover/card:scale-[1.03] transition-transform duration-300"
                    loading="eager"
                    fill
                    unoptimized
                    sizes="80px"
                  />
                </Link>

                <div className="flex-grow min-w-0">
                  <div className="flex items-center space-x-1.5 text-[11px] tracking-wider font-sans font-bold text-[#C2410C] dark:text-[#FB923C] mb-1 truncate">
                    <span className="uppercase truncate">{getCategoryLabel(sectionTitle)}</span>
                  </div>
                  <Link href={getArticleUrl(article)} className="block">
                    <h2 className="font-serif font-semibold text-[15px] lg:text-base leading-[1.48] text-stone-900 dark:text-[#F5F5F5] line-clamp-2 group-hover/card:text-[#C2410C] dark:group-hover/card:text-[#FB923C] transition-colors">
                      {title}
                    </h2>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
