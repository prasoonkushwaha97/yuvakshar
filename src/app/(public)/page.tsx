import React from "react";
import {
  getCachedEditorialPicks,
  getCachedPublishedArticles,
  getCachedPublishedMagazines,
} from "@/lib/queries/publicContent";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";
import HomepagePublicationsSection from "@/components/homepage/blocks/HomepagePublicationsSection";
import EditorialPicksCarousel from "@/components/homepage/blocks/EditorialPicksCarousel";
import HeroSliderClient from "@/components/homepage/blocks/HeroSliderClient";
import InfiniteArticleFeed from "@/components/homepage/blocks/InfiniteArticleFeed";
import ArticleCardMedium from "@/components/homepage/cards/ArticleCardMedium";
import SectionTitle from "@/components/homepage/shared/SectionTitle";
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
      <div className="w-full min-h-[60vh] bg-[#FAFAF9] dark:bg-[#101114] px-4 max-[359px]:px-3 md:px-8 py-24 text-center">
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
    <div className="w-full min-h-screen bg-[#FAFAF9] dark:bg-[#101114] text-[#292524] dark:text-[#F5F5F5] pb-6 font-sans overflow-x-clip transition-colors duration-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />

      {/* 1. HERO (Immediate SSR with semantic <h1> and high-priority LCP image) */}
      <HeroSliderClient slides={heroSlides} editorialStack={editorialStack} />
      <PublicAdSlot
        variant={adBySlot.get("AD01")}
        priority
        className="max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8"
      />

      {/* 2. EDITORIAL PICKS */}
      <EditorialPicksCarousel picks={picks} />

      <PublicAdSlot
        variant={adBySlot.get("AD03")}
        className="max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8"
      />

      {/* 3. LATEST NEWS */}
      {latestNews.length > 0 && (
        <section
          aria-labelledby="homepage-latest-news-heading"
          className="w-full max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8 py-6 lg:py-8"
        >
          <SectionTitle
            id="homepage-latest-news-heading"
            title="हाल ही में प्रकाशित"
            titleEn="Recently Published"
            link="/current-affairs"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 lg:gap-5">
            {latestNews.map((art: any) => (
              <ArticleCardMedium key={art.id} article={art} />
            ))}
          </div>
        </section>
      )}

      {/* 4. PUBLICATIONS SHOWCASE (Adaptive horizontal editorial cards) */}
      <HomepagePublicationsSection publications={magazines as any} />

      {/* 5. INFINITE ARTICLE FEED */}
      <PublicAdSlot
        variant={adBySlot.get("AD02")}
        className="max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8"
      />
      <InfiniteArticleFeed allArticles={publishedArticles} excludeIds={excludeIdsForFeed} />
      {adBySlot.get("AD11") && (
        <div className="hidden lg:flex justify-center max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8">
          <PublicAdSlot variant={adBySlot.get("AD11")} className="!my-4" />
        </div>
      )}
      <PublicAdSlot
        variant={adBySlot.get("AD04")}
        className="max-w-[1400px] mx-auto px-4 max-[359px]:px-3 md:px-8"
      />
    </div>
  );
}
