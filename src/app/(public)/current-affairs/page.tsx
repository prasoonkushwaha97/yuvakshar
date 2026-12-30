"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Loader2 } from "lucide-react";
import { useCms } from "@/store/CmsContext";
import { useLanguage } from "@/store/LanguageContext";
import UserIdentity from "@/components/shared/UserIdentity";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl } from "@/utils/routes";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import { formatDisplayDate } from "@/utils/date";
import type { Article } from "@/store/types";

const ALL_CATEGORY = "All";
const INITIAL_GRID_COUNT = 12;
const LOAD_MORE_STEP = 12;

function EditorialBookmarkButton({
  articleId,
  isBookmarked,
  isEn,
  onToggle,
}: {
  articleId: string;
  isBookmarked: boolean;
  isEn: boolean;
  onToggle: (id: string) => void;
}) {
  const label = isEn
    ? isBookmarked
      ? "Remove bookmark"
      : "Bookmark article"
    : isBookmarked
      ? "बुकमार्क हटाएँ"
      : "लेख बुकमार्क करें";

  return (
    <button
      type="button"
      onClick={() => onToggle(articleId)}
      aria-label={label}
      aria-pressed={isBookmarked}
      title={label}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] motion-reduce:transition-none ${
        isBookmarked
          ? "bg-orange-50 text-[#C2410C] dark:bg-orange-950/40 dark:text-[#FB923C]"
          : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-[#23252A] dark:hover:text-zinc-200"
      }`}
    >
      <Bookmark
        className={`h-4 w-4 transition-transform duration-150 ${
          isBookmarked ? "fill-current" : ""
        }`}
        strokeWidth={1.8}
        aria-hidden="true"
      />
    </button>
  );
}

function FeaturedEditorialCard({
  article,
  categoryLabel,
  isBookmarked,
  locale,
  onToggleBookmark,
}: {
  article: Article;
  categoryLabel: string;
  isBookmarked: boolean;
  locale: "hi" | "en";
  onToggleBookmark: (id: string) => void;
}) {
  const isEn = locale === "en";
  const url = getArticleUrl(article);
  const title = stripMarkdown(article.title || "");
  const summary = stripMarkdown(article.summary || "");
  const authorObj = article.profiles || article.authorProfile || {
    name: article.author || (isEn ? "Yuvakshar" : "युवाक्षर"),
  };

  return (
    <article className="group overflow-hidden rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F] transition-colors duration-200 hover:border-[#F97316]/45 motion-reduce:transition-none">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <Link
          href={url}
          aria-label={title}
          className="relative block aspect-[16/9] lg:aspect-auto lg:min-h-[300px] lg:col-span-7 overflow-hidden bg-zinc-100 dark:bg-[#23252A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F97316]"
        >
          <Image
            src={getArticleImage(article)}
            alt={title}
            onError={handleImageError}
            fill
            unoptimized
            priority
            sizes="(max-width: 1023px) 100vw, 58vw"
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.025] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </Link>

        <div className="flex flex-col justify-between p-5 sm:p-6 lg:p-7 lg:col-span-5">
          <div className="space-y-2.5">
            {categoryLabel && (
              <p className="text-[12px] font-semibold tracking-wide text-[#C2410C] dark:text-[#FB923C]">
                {categoryLabel}
              </p>
            )}

            <Link
              href={url}
              className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
            >
              <h2 className="font-serif text-[22px] sm:text-[26px] lg:text-[28px] font-bold leading-[1.28] text-zinc-900 dark:text-[#F5F5F5] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-200 line-clamp-3 motion-reduce:transition-none">
                {title}
              </h2>
            </Link>

            {summary && (
              <p className="text-[14px] sm:text-[14.5px] leading-[1.65] text-zinc-600 dark:text-[#A1A1AA] line-clamp-3">
                {summary}
              </p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#ECE7DD] dark:border-[#272A31] flex items-center justify-between gap-3 text-xs text-zinc-500 dark:text-[#A1A1AA]">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <UserIdentity
                user={authorObj}
                variant="inline"
                showAvatar
                showBadge
                className="text-zinc-800 dark:text-zinc-200 font-medium"
              />
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                ·
              </span>
              <time dateTime={article.date} className="whitespace-nowrap">
                {formatDisplayDate(article.date, locale)}
              </time>
            </div>

            <EditorialBookmarkButton
              articleId={article.id}
              isBookmarked={isBookmarked}
              isEn={isEn}
              onToggle={onToggleBookmark}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function EditorialArticleCard({
  article,
  categoryLabel,
  isBookmarked,
  locale,
  onToggleBookmark,
}: {
  article: Article;
  categoryLabel: string;
  isBookmarked: boolean;
  locale: "hi" | "en";
  onToggleBookmark: (id: string) => void;
}) {
  const isEn = locale === "en";
  const url = getArticleUrl(article);
  const title = stripMarkdown(article.title || "");
  const summary = stripMarkdown(article.summary || "");
  const authorObj = article.profiles || article.authorProfile || {
    name: article.author || (isEn ? "Yuvakshar" : "युवाक्षर"),
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F] transition-colors duration-200 hover:border-[#F97316]/45 motion-reduce:transition-none">
      <Link
        href={url}
        aria-label={title}
        className="relative block aspect-[16/9] w-full overflow-hidden bg-zinc-100 dark:bg-[#23252A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F97316]"
      >
        <Image
          src={getArticleImage(article)}
          alt={title}
          onError={handleImageError}
          fill
          unoptimized
          loading="lazy"
          sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="space-y-2">
          {categoryLabel && (
            <p className="text-[11.5px] font-semibold tracking-wide text-[#C2410C] dark:text-[#FB923C]">
              {categoryLabel}
            </p>
          )}

          <Link
            href={url}
            className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]"
          >
            <h3 className="font-serif text-[17px] sm:text-[18px] font-bold leading-[1.35] text-zinc-900 dark:text-[#F5F5F5] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-200 line-clamp-2 motion-reduce:transition-none">
              {title}
            </h3>
          </Link>

          {summary && (
            <p className="text-[13px] leading-[1.58] text-zinc-600 dark:text-[#A1A1AA] line-clamp-2">
              {summary}
            </p>
          )}
        </div>

        <div className="mt-auto pt-3.5 border-t border-[#ECE7DD]/90 dark:border-[#272A31] flex items-center justify-between gap-2 text-[11.5px] text-zinc-500 dark:text-[#A1A1AA]">
          <div className="flex items-center gap-1.5 min-w-0">
            <UserIdentity
              user={authorObj}
              variant="inline"
              showAvatar={false}
              showBadge={false}
              className="truncate text-zinc-700 dark:text-zinc-300 font-medium"
            />
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600 shrink-0">
              ·
            </span>
            <time dateTime={article.date} className="whitespace-nowrap shrink-0">
              {formatDisplayDate(article.date, locale)}
            </time>
          </div>

          <EditorialBookmarkButton
            articleId={article.id}
            isBookmarked={isBookmarked}
            isEn={isEn}
            onToggle={onToggleBookmark}
          />
        </div>
      </div>
    </article>
  );
}

function CurrentAffairsSkeleton() {
  return (
    <div className="bg-[#F7F5F0] dark:bg-[#111214] min-h-[70vh]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 lg:pt-6 pb-8 space-y-5">
        <div className="flex gap-2 overflow-hidden pb-2 border-b border-[#E4DFD5] dark:border-[#272A31]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 w-20 shrink-0 rounded-full bg-zinc-200/70 dark:bg-[#23252A] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-2xl border border-[#E4DFD5] dark:border-[#272A31] bg-white dark:bg-[#191B1F]"
            >
              <div className="aspect-[16/9] bg-zinc-200/70 dark:bg-[#23252A] animate-pulse" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-16 rounded bg-zinc-200/70 dark:bg-[#23252A] animate-pulse" />
                <div className="h-5 w-4/5 rounded bg-zinc-200/70 dark:bg-[#23252A] animate-pulse" />
                <div className="h-4 w-full rounded bg-zinc-200/70 dark:bg-[#23252A] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CurrentAffairsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, getCategoryLabel } = useLanguage();
  const isEn = locale === "en";

  const {
    articles,
    categories: cmsCategories,
    currentUser,
    toggleBookmark,
    openAuthModal,
  } = useCms();

  const categoryParam = searchParams?.get("category") || ALL_CATEGORY;
  const [selectedCategory, setSelectedCategory] = useState<string>(categoryParam);
  const [visibleGridCount, setVisibleGridCount] = useState<number>(INITIAL_GRID_COUNT);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  useEffect(() => {
    setSelectedCategory(categoryParam || ALL_CATEGORY);
    setVisibleGridCount(INITIAL_GRID_COUNT);
  }, [categoryParam]);

  const categories = useMemo(() => {
    const names = (cmsCategories || [])
      .map((c) => c.name)
      .filter((name): name is string => Boolean(name && name.trim()));
    return [ALL_CATEGORY, ...Array.from(new Set(names))];
  }, [cmsCategories]);

  const bookmarkedIds = useMemo(
    () => new Set<string>(currentUser?.bookmarks || []),
    [currentUser?.bookmarks]
  );

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setVisibleGridCount(INITIAL_GRID_COUNT);
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (cat === ALL_CATEGORY) {
      params.delete("category");
    } else {
      params.set("category", cat);
    }
    const qs = params.toString();
    router.replace(qs ? `/current-affairs?${qs}` : "/current-affairs", { scroll: false });
  };

  const handleBookmark = (articleId: string) => {
    if (!currentUser) {
      openAuthModal(
        undefined,
        isEn
          ? "Please sign in to bookmark articles."
          : "लेख बुकमार्क करने के लिए कृपया पहले लॉगिन करें।"
      );
      return;
    }
    void toggleBookmark(articleId);
  };

  // Strictly published & latest-ordered real CMS articles (never invents trending/popular metrics)
  const sortedArticles = useMemo(() => {
    return (articles || [])
      .filter((art) => {
        if (art.status && String(art.status).toLowerCase() !== "published") {
          return false;
        }
        return selectedCategory === ALL_CATEGORY || art.category === selectedCategory;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [articles, selectedCategory]);

  // Adaptive lead editorial story when genuine content volume supports it (>= 4 articles)
  const showLeadStory = sortedArticles.length >= 4;
  const leadArticle = showLeadStory ? sortedArticles[0] : null;
  const gridSource = showLeadStory ? sortedArticles.slice(1) : sortedArticles;
  const displayedGrid = gridSource.slice(0, visibleGridCount);
  const remainingCount = Math.max(0, gridSource.length - displayedGrid.length);

  const handleLoadMore = () => {
    setLoadingMore(true);
    window.setTimeout(() => {
      setVisibleGridCount((c) => c + LOAD_MORE_STEP);
      setLoadingMore(false);
    }, 120);
  };

  return (
    <div className="min-h-[70vh] bg-[#F7F5F0] dark:bg-[#111214] text-zinc-900 dark:text-[#F5F5F5] transition-colors duration-200 motion-reduce:transition-none">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 lg:pt-6 pb-8 space-y-5">
        <h1 className="sr-only">
          {isEn ? "Current Affairs" : "समसामयिकी"}
        </h1>

        {/* Clean Horizontal Category Navigation */}
        <nav
          aria-label={isEn ? "Article categories" : "लेख श्रेणियाँ"}
          className="flex items-center gap-2 overflow-x-auto pb-2.5 border-b border-[#E4DFD5] dark:border-[#272A31] scrollbar-none"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            const displayLabel = getCategoryLabel(cat);
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 sm:px-4 py-1.5 text-[12.5px] sm:text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] motion-reduce:transition-none ${
                  active
                    ? "bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#111214]"
                    : "border border-[#E4DFD5] dark:border-[#2A2D34] bg-white/80 dark:bg-[#191B1F] text-zinc-600 dark:text-[#A1A1AA] hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                {displayLabel}
              </button>
            );
          })}
        </nav>

        {/* Content Area */}
        {sortedArticles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8D1C5] dark:border-[#303238] bg-white/70 dark:bg-[#191B1F]/70 py-14 px-4 text-center space-y-2.5">
            <p className="font-serif text-base font-semibold text-zinc-800 dark:text-zinc-200">
              {isEn
                ? "No published articles found in this category."
                : "इस श्रेणी में अभी कोई प्रकाशित लेख उपलब्ध नहीं है।"}
            </p>
            {selectedCategory !== ALL_CATEGORY && (
              <button
                type="button"
                onClick={() => handleSelectCategory(ALL_CATEGORY)}
                className="text-xs font-semibold text-[#C2410C] dark:text-[#FB923C] hover:underline cursor-pointer"
              >
                {isEn ? "Show all articles" : "सभी लेख देखें"}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6 lg:space-y-7">
            {/* Lead Editorial Story (only when real ordering/volume supports it) */}
            {leadArticle && (
              <FeaturedEditorialCard
                article={leadArticle}
                categoryLabel={getCategoryLabel(leadArticle.category)}
                isBookmarked={bookmarkedIds.has(leadArticle.id)}
                locale={locale}
                onToggleBookmark={handleBookmark}
              />
            )}

            {/* Balanced Responsive Editorial Grid (1 / 2 / 3 columns) */}
            {displayedGrid.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch">
                {displayedGrid.map((art) => (
                  <EditorialArticleCard
                    key={art.id}
                    article={art}
                    categoryLabel={getCategoryLabel(art.category)}
                    isBookmarked={bookmarkedIds.has(art.id)}
                    locale={locale}
                    onToggleBookmark={handleBookmark}
                  />
                ))}
              </div>
            )}

            {/* Compact Load More Pagination */}
            {remainingCount > 0 && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border border-[#E4DFD5] dark:border-[#2A2D34] bg-white dark:bg-[#191B1F] hover:border-[#F97316] hover:text-[#C2410C] dark:hover:text-[#FB923C] px-6 py-2 text-[13.5px] font-semibold text-zinc-800 dark:text-zinc-200 transition-colors duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] motion-reduce:transition-none"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {isEn
                      ? `Load More (${remainingCount})`
                      : `और लेख लोड करें (${remainingCount})`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CurrentAffairsPage() {
  return (
    <Suspense fallback={<CurrentAffairsSkeleton />}>
      <CurrentAffairsPageContent />
    </Suspense>
  );
}
