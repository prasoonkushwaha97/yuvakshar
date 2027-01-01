import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Award, ChevronRight } from "lucide-react";
import {
  getCachedEditorialPicks,
  getCachedHomepageCategoryArticles,
  getCachedHomepageSections,
  getCachedPublishedArticles,
  getCachedPublishedMagazines,
} from "@/lib/queries/publicContent";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl } from "@/utils/routes";
import HomepagePublicationsSection from "@/components/homepage/blocks/HomepagePublicationsSection";
import { getArticleImage } from "@/utils/imageHelper";
import { formatDisplayDate } from "@/utils/date";
import HeroSliderClient from "@/components/homepage/blocks/HeroSliderClient";
import InfiniteArticleFeed from "@/components/homepage/blocks/InfiniteArticleFeed";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import { getPublicEligibleAdVariants } from "@/lib/actions/adCenterActions";
import { buildHomepagePlan, type HomepagePlanSection } from "@/lib/cms/homepagePlan";

export const revalidate = 60;

function EditorialPicksSection({ section, picks }: { section: HomepagePlanSection; picks: any[] }) {
  return (
    <section className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-5 pb-4 lg:pt-7 lg:pb-5">
          <div className="flex items-center justify-between mb-6 border-b border-stone-200 dark:border-[#303238] pb-3">
            <div className="flex items-center space-x-2">
              <Award className="w-5 h-5 text-stone-800 dark:text-stone-300" aria-hidden="true" />
              <h2 className="font-serif font-semibold text-lg md:text-xl text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                {section.title || "संपादकीय चयन"}
              </h2>
            </div>
          </div>

          {section.subtitle && (
            <p className="-mt-4 mb-5 text-sm font-serif text-stone-600 dark:text-[#A1A1AA]">{section.subtitle}</p>
          )}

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
  );
}

function ArticleGridSection({
  section,
  articles,
  fallbackTitle,
}: {
  section: HomepagePlanSection;
  articles: any[];
  fallbackTitle: string;
}) {
  return (
    <section className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-4 pb-8 lg:pt-6 lg:pb-10">
          <div className="flex items-center justify-between mb-6 border-b border-stone-200 dark:border-[#303238] pb-3">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-[#c2410c]" aria-hidden="true" />
              <h2 className="font-serif font-semibold text-lg md:text-xl text-stone-900 dark:text-stone-100 uppercase tracking-wider">
                {section.title || fallbackTitle}
              </h2>
            </div>
            {section.type === "latest_articles" && !section.categoryId && (
            <Link
              href="/current-affairs"
              className="text-xs font-sans font-bold uppercase tracking-wider text-stone-600 dark:text-[#A1A1AA] hover:text-[#c2410c] flex items-center gap-1"
            >
              <span>सभी देखें</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            )}
          </div>

          {section.subtitle && (
            <p className="-mt-4 mb-5 text-sm font-serif text-stone-600 dark:text-[#A1A1AA]">{section.subtitle}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {articles.map((art: any) => {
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
  );
}

export default async function HomePage() {
  // Fetch all public homepage content in parallel from cookieless unstable_cache
  const [publishedArticles, editorialPicks, magazines, homepageAds, sectionRows] = await Promise.all([
    getCachedPublishedArticles(60),
    getCachedEditorialPicks(8),
    getCachedPublishedMagazines(),
    getPublicEligibleAdVariants("homepage"),
    getCachedHomepageSections(),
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

  // Order, visibility, titles and sources come from Website Management (homepage_sections)
  const plan = buildHomepagePlan(sectionRows);
  const has = (type: HomepagePlanSection["type"]) => plan.some((s) => s.type === type);

  const heroSlides = has("hero") ? publishedArticles.slice(0, 5) : [];
  const editorialStackArticles = heroSlides.length
    ? publishedArticles.filter((a: any) => a.id !== heroSlides[0]?.id).slice(0, 3)
    : [];
  const editorialStack = editorialStackArticles.map((art: any) => ({
    title: art.category || "विशेष लेख",
    article: art,
  }));

  const picks = has("editorial_picks") ? editorialPicks.slice(0, 8) : [];
  const shown = new Set<string>([
    ...heroSlides.slice(0, 3).map((a: any) => a.id),
    ...editorialStackArticles.map((a: any) => a.id),
    ...picks.map((a: any) => a.id),
  ]);

  // Category-sourced sections read their own category; the rest take the next unused articles.
  const categoryArticles = new Map<string, any[]>(
    await Promise.all(
      plan
        .filter((s) => s.categoryId && ["latest_articles", "featured_grid", "category_strip"].includes(s.type))
        .map(async (s) => [s.id, await getCachedHomepageCategoryArticles(s.categoryId!, s.articleCount)] as [string, any[]])
    )
  );

  const grids = new Map<string, any[]>();
  for (const section of plan) {
    let articles: any[] = [];
    if (section.type === "latest_articles" || section.type === "featured_grid" || section.type === "category_strip") {
      if (section.categoryId) {
        articles = categoryArticles.get(section.id) || [];
      } else if (section.type !== "category_strip") {
        articles = publishedArticles
          .filter((a: any) => !shown.has(a.id) && (section.type !== "featured_grid" || a.featured))
          .slice(0, section.articleCount);
      }
      articles.forEach((a: any) => shown.add(a.id));
      grids.set(section.id, articles);
    }
  }

  // Each ad slot renders exactly once, anchored to its usual neighbour when that section is visible.
  const ad01 = <PublicAdSlot variant={adBySlot.get("AD01")} priority className="max-w-[1400px] mx-auto px-4 md:px-8" />;
  const ad03 = <PublicAdSlot variant={adBySlot.get("AD03")} className="max-w-[1400px] mx-auto px-4 md:px-8" />;
  const ad03Anchor =
    plan.find((s) => s.type === "editorial_picks") ?? plan.find((s) => s.type === "latest_articles");

  const renderSection = (section: HomepagePlanSection) => {
    switch (section.type) {
      case "hero":
        return <HeroSliderClient slides={heroSlides} editorialStack={editorialStack} />;
      case "editorial_picks":
        return picks.length > 0 ? <EditorialPicksSection section={section} picks={picks} /> : null;
      case "magazine_spotlight":
        return (
          <HomepagePublicationsSection
            publications={magazines as any}
            title={section.title}
            subtitle={section.subtitle}
          />
        );
      default: {
        const articles = grids.get(section.id) || [];
        return articles.length > 0 ? (
          <ArticleGridSection
            section={section}
            articles={articles}
            fallbackTitle={section.type === "latest_articles" ? "हाल ही में प्रकाशित" : "प्रमुख लेख"}
          />
        ) : null;
      }
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#FAFAF9] dark:bg-[#101114] text-[#292524] dark:text-[#F5F5F5] pb-6 font-sans overflow-x-hidden transition-colors duration-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />

      {!has("hero") && ad01}
      {plan.map((section) => (
        <React.Fragment key={section.id}>
          {renderSection(section)}
          {section.type === "hero" && ad01}
          {section.id === ad03Anchor?.id && ad03}
        </React.Fragment>
      ))}
      {!ad03Anchor && ad03}

      {/* 5. INFINITE ARTICLE FEED */}
      <PublicAdSlot variant={adBySlot.get("AD02")} className="max-w-[1400px] mx-auto px-4 md:px-8" />
      <InfiniteArticleFeed allArticles={publishedArticles} excludeIds={Array.from(shown)} />
      {adBySlot.get("AD11") && (
        <div className="hidden lg:flex justify-center max-w-[1400px] mx-auto px-4 md:px-8">
          <PublicAdSlot variant={adBySlot.get("AD11")} className="!my-4" />
        </div>
      )}
      <PublicAdSlot variant={adBySlot.get("AD04")} className="max-w-[1400px] mx-auto px-4 md:px-8" />
    </div>
  );
}
