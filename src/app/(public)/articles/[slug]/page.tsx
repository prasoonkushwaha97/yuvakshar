import React, { cache } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArticleBySlug, getArticleById, getRelatedArticlesForInfiniteScroll } from "@/lib/actions/articleActions";
import { getPublishedArticleBySlugCached } from "@/lib/queries/publicContent";
import { stripMarkdown } from "@/lib/markdown";
import ArticleContent from "@/components/articles/ArticleContent";
import RelatedArticles from "@/components/articles/RelatedArticles";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import { getPublicEligibleAdVariants } from "@/lib/actions/adCenterActions";
import { getArticleImage } from "@/utils/imageHelper";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";

export const revalidate = 60;

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

const resolveArticle = cache(async (rawSlug: string) => {
  const cleanSlug = decodeURIComponent(rawSlug || "").normalize("NFC");
  // Fast cookieless cached lookup for Published articles (deduplicated per request via React.cache)
  let article = await getPublishedArticleBySlugCached(cleanSlug);
  if (article) return article;

  // Authenticated/RLS fallback so legitimate authors/editors can preview their own drafts
  article = await getArticleBySlug(cleanSlug);
  if (!article) {
    article = await getArticleById(cleanSlug);
  }
  return article;
});

import { buildSocialMetadata } from "@/lib/seo/socialMetadata";

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  try {
    const resolvedParams = await params;
    const article = await resolveArticle(resolvedParams?.slug || "");

    if (!article) {
      return buildSocialMetadata({
        title: "लेख उपलब्ध नहीं है",
        description: "यह लेख मौजूद नहीं है या हटा दिया गया है।",
        canonicalPath: `/articles/${encodeURIComponent(resolvedParams?.slug || "")}`,
        type: "article",
        noIndex: true,
      });
    }

    const titleStr = stripMarkdown(article.meta_title || article.title_hi || article.title_en || "युवाक्षर लेख");
    const summaryStr = stripMarkdown(article.meta_description || article.summary_hi || article.summary_en || "युवाक्षर का एक विचारणीय आलेख।");
    const ogImg = getArticleImage(article);
    const isPublished = article.status === "Published";

    return buildSocialMetadata({
      title: titleStr,
      description: summaryStr,
      canonicalPath: `/articles/${encodeURIComponent(article.slug || article.id)}`,
      imageUrl: ogImg,
      imageAlt: titleStr,
      type: "article",
      publishedTime: article.published_at || article.created_at,
      modifiedTime: article.updated_at || article.published_at || article.created_at,
      authors: [article.profiles?.name || "युवाक्षर लेखक"],
      keywords: article.meta_keywords || undefined,
      noIndex: !isPublished,
    });
  } catch (err) {
    console.error("Metadata generation error:", err instanceof Error ? err.message : "unknown");
    return buildSocialMetadata({
      title: "युवाक्षर",
      description: "युवाक्षर पर पढ़ें प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
      canonicalPath: "/",
    });
  }
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const resolvedParams = await params;
  const article = await resolveArticle(resolvedParams?.slug || "");

  if (!article) {
    notFound();
  }

  const title = stripMarkdown(article?.title_hi || article?.title_en || "");
  const summary = stripMarkdown(article?.summary_hi || article?.summary_en || "");
  const ogImg = getArticleImage(article);
  const canonicalUrl = `${CANONICAL_SITE_URL}/articles/${encodeURIComponent(article.slug || article.id)}`;
  const authorName = article.profiles?.name || "युवाक्षर डेस्क";
  const authorHandle = article.profiles?.username || article.profiles?.slug;

  const newsArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    headline: title,
    description: summary.slice(0, 200),
    image: [ogImg],
    datePublished: article.published_at || article.created_at,
    dateModified: article.updated_at || article.published_at || article.created_at,
    inLanguage: "hi-IN",
    author: {
      "@type": "Person",
      name: authorName,
      ...(authorHandle ? { url: `${CANONICAL_SITE_URL}/u/${encodeURIComponent(authorHandle)}` } : {}),
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      name: "युवाक्षर",
      logo: {
        "@type": "ImageObject",
        url: `${CANONICAL_SITE_URL}/favicon-512x512.png`,
      },
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "मुख्य पृष्ठ",
        item: CANONICAL_SITE_URL,
      },
      ...(article.categories?.slug
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: article.categories.name_hi || "समाचार",
              item: `${CANONICAL_SITE_URL}/category/${encodeURIComponent(article.categories.slug)}`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: title,
              item: canonicalUrl,
            },
          ]
        : [
            {
              "@type": "ListItem",
              position: 2,
              name: title,
              item: canonicalUrl,
            },
          ]),
    ],
  };

  const relatedArticles = article.status === "Published"
    ? await (await import("@/lib/queries/publicContent")).getCachedRelatedArticles(
        article.id,
        article.categories?.id,
        8
      )
    : await getRelatedArticlesForInfiniteScroll(
        [article.id],
        article.categories?.id,
        8
      );

  const wordCount = String((article as { content?: string }).content || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const articleAds =
    article.status === "Published"
      ? await getPublicEligibleAdVariants("article", {
          categorySlug: (article.categories as { slug?: string } | null)?.slug || null,
          wordCount,
        })
      : [];
  const inlineAd = articleAds.find((a) => a.slotId === "AD05") || null;
  const endAd = articleAds.find((a) => a.slotId === "AD06") || null;
  const rightRailAd = articleAds.find((a) => a.slotId === "AD09") || null;
  const leftRailAd = articleAds.find((a) => a.slotId === "AD10") || null;

  return (
    <div className="relative w-full min-h-screen bg-[#FDFCF7] dark:bg-[#0B0F19] text-[#111111] dark:text-[#E2E8F0] font-sans transition-colors duration-300">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(newsArticleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      {leftRailAd && (
        <aside className="hidden 2xl:block fixed left-4 top-28 w-[160px] z-10">
          <PublicAdSlot variant={leftRailAd} className="!my-0" />
        </aside>
      )}
      {rightRailAd && (
        <aside className="hidden min-[1440px]:block fixed right-4 top-28 w-[300px] z-10">
          <PublicAdSlot variant={rightRailAd} className="!my-0" />
        </aside>
      )}
      <ArticleContent article={article as any} inlineAd={inlineAd} />
      <PublicAdSlot variant={endAd} className="max-w-3xl mx-auto px-4" />
      <RelatedArticles articles={relatedArticles as any} />
    </div>
  );
}
