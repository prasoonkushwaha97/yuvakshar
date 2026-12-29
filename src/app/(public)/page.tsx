import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Award, ChevronRight } from "lucide-react";
import {
  getCachedEditorialPicks,
  getCachedPublishedArticles,
  getCachedPublishedMagazines,
} from "@/lib/queries/publicContent";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl, getMagazineUrl } from "@/utils/routes";
import { getArticleImage } from "@/utils/imageHelper";
import { formatDisplayDate } from "@/utils/date";
import HeroSliderClient from "@/components/homepage/blocks/HeroSliderClient";
import InfiniteArticleFeed from "@/components/homepage/blocks/InfiniteArticleFeed";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import { getPublicEligibleAdVariants } from "@/lib/actions/adCenterActions";

export const revalidate = 60;

export default async function HomePage() {
  // Fetch all public homepage content in parallel from cookieless unstable_cache
  const [publishedArticles, editorialPicks, magazines, homepageAds] = await Promise.all([
    getCachedPublishedArticles(60),
    getCachedEditorialPicks(8),
    getCachedPublishedMagazines(),
    getPublicEligibleAdVariants("homepage"),
  ]);
  const adBySlot = new Map(homepageAds.map((a) => [a.slotId, a]));

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: CANONICAL_SITE_URL,
    name: "युवाक्षर",
    alternateName: ["Yuvakshar", "Yuvakshar Tech"],
    inLanguage: "hi-IN",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${CANONICAL_SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  if (publishedArticles.length === 0) {
    return (
      <div className="w-full min-h-[60vh] bg-[#FAFAF9] dark:bg-[#101114] px-4 md:px-8 py-24 text-center">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
        />
        <div className="max-w-lg mx-auto border border-stone-200 dark:border-[#303238] rounded-2xl p-10 bg-white dark:bg-[#1C1E22]">
          <h1 className="text-2xl font-serif font-black mb-2 text-stone-900 dark:text-stone-100">
            लेख शीघ्र प्रकाशित किए जाएंगे
          </h1>
          <p className="text-sm text-stone-600 dark:text-[#A1A1AA]">
            युवाक्षर संपादकीय कक्ष में विमर्श जारी है। जल्द ही ताज़ा खबरें और बौद्धिक विचार यहाँ उपलब्ध होंगे।
          </p>
        </div>
      </div>
    );
  }

  // Deduplicated homepage sections (mirrors existing visual layout order: Hero → Editorial Picks → Latest News → Magazine → Feed)
  const heroSlides = publishedArticles.slice(0, 5);
  const heroSlideIds = new Set(heroSlides.map((a: any) => a.id));

  const editorialStackArticles = publishedArticles
    .filter((a: any) => a.id !== heroSlides[0]?.id)
    .slice(0, 3);
  const editorialStack = editorialStackArticles.map((art: any) => ({
    title: art.category || "विशेष लेख",
    article: art,
  }));

  const usedAboveFold = new Set([
    ...heroSlides.slice(0, 3).map((a: any) => a.id),
    ...editorialStackArticles.map((a: any) => a.id),
  ]);

  const picks = editorialPicks.length > 0 ? editorialPicks.slice(0, 8) : [];
  const pickIds = new Set(picks.map((a: any) => a.id));

  const latestNews = publishedArticles
    .filter((a: any) => !usedAboveFold.has(a.id) && !pickIds.has(a.id))
    .slice(0, 8);

  const excludeIdsForFeed = Array.from(
    new Set([...usedAboveFold, ...pickIds, ...latestNews.map((a: any) => a.id)])
  );

  // Keep unused heroSlideIds clean
  void heroSlideIds;

  return (
    <div className="w-full min-h-screen bg-[#FAFAF9] dark:bg-[#101114] text-[#292524] dark:text-[#F5F5F5] pb-6 font-sans overflow-x-hidden transition-colors duration-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />

      {/* 1. HERO (Immediate SSR with semantic <h1> and high-priority LCP image) */}
      <HeroSliderClient slides={heroSlides} editorialStack={editorialStack} />
      <PublicAdSlot variant={adBySlot.get("AD01")} className="max-w-[1400px] mx-auto px-4 md:px-8" />

      {/* 2. EDITORIAL PICKS */}
      {picks.length > 0 && (
        <section className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-5 pb-4 lg:pt-7 lg:pb-5">
          <div className="flex items-center justify-between mb-6 border-b border-stone-200 dark:border-[#303238] pb-3">
            <div className="flex items-center space-x-2">
              <Award className="w-5 h-5 text-stone-800 dark:text-stone-300" aria-hidden="true" />
              <h2 className="font-serif font-semibold text-lg md:text-xl text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                संपादकीय चयन
              </h2>
            </div>
          </div>

          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-6 overflow-x-auto sm:overflow-x-visible pb-4 sm:pb-0 snap-x snap-mandatory scrollbar-none -mx-4 px-4 md:mx-0 md:px-0">
            {picks.map((art: any) => {
              const title = stripMarkdown(art.title || art.title_hi || "");
              const summary = stripMarkdown(art.summary || art.summary_hi || "");
              const imageUrl = getArticleImage(art);
              const authorName = art.profiles?.name || art.author || "युवाक्षर";
              return (
                <article
                  key={art.id}
                  className="group flex flex-col w-[80vw] sm:w-auto shrink-0 sm:shrink bg-transparent border-b sm:border-r sm:border-b-0 border-stone-200 dark:border-[#303238] last:border-0 sm:pr-4 last:pr-0 hover:-translate-y-0.5 transition-transform duration-300 snap-start"
                >
                  <Link
                    href={getArticleUrl(art)}
                    className="block relative aspect-[16/10] w-full overflow-hidden bg-stone-100 dark:bg-[#1C1E22] mb-3 rounded-lg shrink-0"
                  >
                    <Image
                      src={imageUrl}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                      loading="lazy"
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 80vw, (max-width: 1024px) 50vw, 25vw"
                    />
                    <span className="absolute top-2.5 left-2.5 z-10 bg-white/95 dark:bg-black/90 text-stone-900 dark:text-stone-200 text-[11px] font-sans font-semibold uppercase tracking-wider px-2 py-0.5 rounded-sm">
                      {art.category || "संपादकीय"}
                    </span>
                  </Link>

                  <div className="flex-1 flex flex-col px-0.5">
                    <Link href={getArticleUrl(art)} className="block mb-2">
                      <h3 className="text-base md:text-lg font-serif font-semibold leading-[1.5] text-stone-900 dark:text-stone-100 line-clamp-2 group-hover:text-[#c2410c] transition-colors">
                        {title}
                      </h3>
                    </Link>
                    {summary && (
                      <p className="text-stone-600 dark:text-[#A1A1AA] text-sm leading-relaxed mb-3 font-serif line-clamp-2">
                        {summary}
                      </p>
                    )}
                    <div className="mt-auto pt-2.5 border-t border-stone-200/70 dark:border-[#303238]/80 text-xs text-stone-600 dark:text-[#A1A1AA] flex items-center gap-2">
                      <span className="font-medium truncate">{authorName}</span>
                      <span aria-hidden="true">•</span>
                      <time dateTime={art.created_at} className="shrink-0">
                        {formatDisplayDate(art.created_at)}
                      </time>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <PublicAdSlot variant={adBySlot.get("AD03")} className="max-w-[1400px] mx-auto px-4 md:px-8" />

      {/* 3. LATEST NEWS */}
      {latestNews.length > 0 && (
        <section className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-4 pb-8 lg:pt-6 lg:pb-10">
          <div className="flex items-center justify-between mb-6 border-b border-stone-200 dark:border-[#303238] pb-3">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-[#c2410c]" aria-hidden="true" />
              <h2 className="font-serif font-semibold text-lg md:text-xl text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                हाल ही में प्रकाशित
              </h2>
            </div>
            <Link
              href="/current-affairs"
              className="text-xs font-sans font-bold uppercase tracking-wider text-stone-600 dark:text-[#A1A1AA] hover:text-[#c2410c] flex items-center gap-1"
            >
              <span>सभी देखें</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {latestNews.map((art: any) => {
              const title = stripMarkdown(art.title || art.title_hi || "");
              const imageUrl = getArticleImage(art);
              const authorName = art.profiles?.name || art.author || "युवाक्षर";
              return (
                <article
                  key={art.id}
                  className="group flex flex-col h-full bg-white dark:bg-[#1C1E22]/40 rounded-2xl p-3 border border-slate-200/70 dark:border-[#303238]/60 hover:border-[#f97316]/30 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300"
                >
                  <Link
                    href={getArticleUrl(art)}
                    className="block relative w-full aspect-[16/10] mb-3 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-[#1C1E22]"
                  >
                    <Image
                      src={imageUrl}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      loading="lazy"
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    />
                  </Link>
                  <div className="flex-1 flex flex-col px-0.5">
                    <span className="text-[11px] uppercase tracking-wider font-bold text-[#c2410c] mb-1.5 truncate">
                      {art.category || "समाचार"}
                    </span>
                    <Link href={getArticleUrl(art)} className="block mb-2.5">
                      <h3 className="font-bold font-serif text-base sm:text-[17px] leading-[1.5] text-slate-900 dark:text-zinc-100 line-clamp-3 group-hover:text-[#c2410c] transition-colors">
                        {title}
                      </h3>
                    </Link>
                    <div className="mt-auto pt-2.5 border-t border-slate-100 dark:border-[#303238]/60 text-xs text-slate-600 dark:text-[#A1A1AA] flex items-center gap-2">
                      <span className="font-medium truncate">{authorName}</span>
                      <span aria-hidden="true">•</span>
                      <time dateTime={art.created_at} className="shrink-0">
                        {formatDisplayDate(art.created_at)}
                      </time>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. MAGAZINE SHOWCASE (Preserved, deferred module) */}
      {magazines.length > 0 && (
        <section className="w-full py-12 lg:py-16 bg-[#F5F4EF] dark:bg-[#1A1814] border-t border-stone-200/60 dark:border-[#303238]/40">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
              <div className="space-y-1.5">
                <span className="text-[11px] font-sans font-bold uppercase tracking-[0.25em] text-[#c2410c]">
                  पत्रिका विशेष
                </span>
                <h2 className="text-3xl md:text-4xl font-serif font-black text-stone-900 dark:text-stone-100">
                  पत्रिका
                </h2>
                <p className="text-sm md:text-base font-serif text-stone-600 dark:text-[#A1A1AA]">
                  युवाक्षर के नवीनतम अंक पढ़ें
                </p>
              </div>
              <Link
                href="/publications?category=magazine"
                className="inline-flex items-center gap-1.5 text-xs font-sans font-bold uppercase tracking-widest text-stone-700 dark:text-stone-300 hover:text-[#c2410c]"
              >
                <span>सभी अंक देखें</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {magazines.slice(0, 4).map((mag: any) => (
                <Link
                  key={mag.id}
                  href={getMagazineUrl(mag)}
                  className="group bg-white dark:bg-[#1C1E22] rounded-2xl overflow-hidden border border-stone-200 dark:border-[#303238] hover:shadow-lg transition-all p-4 flex flex-col gap-3"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-800">
                    {mag.cover_image ? (
                      <Image
                        src={mag.cover_image}
                        alt={mag.title || "युवाक्षर पत्रिका"}
                        fill
                        unoptimized
                        loading="lazy"
                        className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        sizes="(max-width: 640px) 100vw, 25vw"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-400 font-serif text-lg">
                        युवाक्षर
                      </div>
                    )}
                  </div>
                  <h3 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100 group-hover:text-[#c2410c] transition-colors">
                    {mag.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. INFINITE ARTICLE FEED */}
      <PublicAdSlot variant={adBySlot.get("AD02")} className="max-w-[1400px] mx-auto px-4 md:px-8" />
      <InfiniteArticleFeed allArticles={publishedArticles} excludeIds={excludeIdsForFeed} />
      {adBySlot.get("AD11") && (
        <div className="hidden lg:flex justify-center max-w-[1400px] mx-auto px-4 md:px-8">
          <PublicAdSlot variant={adBySlot.get("AD11")} className="!my-4" />
        </div>
      )}
      <PublicAdSlot variant={adBySlot.get("AD04")} className="max-w-[1400px] mx-auto px-4 md:px-8" />
    </div>
  );
}
