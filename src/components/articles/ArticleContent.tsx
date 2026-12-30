"use client";

import React from "react";
import Image from "next/image";
import { stripMarkdown } from "@/lib/markdown";
import { ContentRenderer } from "@/components/content/ContentRenderer";
import MetaInfo from "@/components/homepage/shared/MetaInfo";
import dynamic from "next/dynamic";
import ArticleActions from "@/components/articles/ArticleActions";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import { splitArticleMarkdownForInlineAd, type PublicAdSlotVariant } from "@/lib/ads/adEngine";
import { Article } from "@/types/content";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";

const RelatedChaupalDiscussions = dynamic(
  () => import("@/components/chaupal/v2/RelatedChaupalDiscussions"),
  { ssr: false }
);

interface ArticleContentProps {
  article: Article;
  isPreview?: boolean;
  inlineAd?: PublicAdSlotVariant | null;
}

export default function ArticleContent({ article, isPreview = false, inlineAd = null }: ArticleContentProps) {
  const title = stripMarkdown(article?.title_hi || "");
  const coverImage = getArticleImage(article);
  const canShowInlineAd = Boolean(!isPreview && article?.status === "Published" && inlineAd);
  const splitContent = canShowInlineAd
    ? splitArticleMarkdownForInlineAd(article?.content || "", 4)
    : null;

  return (
    <div className="article-reading-surface w-full mx-auto pt-8 md:pt-12 px-4 md:px-0">
      {/* Editorial Column */}
      <article className="w-full">
        {/* Category Tag */}
        {article?.categories && (
          <div className="mb-4 md:mb-5">
            <span className="text-[#f97316] font-sans font-black uppercase tracking-wider text-[11px] md:text-xs">
              {article.categories.name_hi || ""}
            </span>
          </div>
        )}

        {/* Article Main Headline */}
        <h1 className="font-serif font-black text-[32px] md:text-[46px] leading-[1.4] md:leading-[1.35] text-gray-900 dark:text-white mb-4 md:mb-6 tracking-tight">
          {title}
        </h1>

        {/* Article Short Summary */}
        {article?.summary_hi && (
          <p className="text-[18px] md:text-[22px] text-gray-600 dark:text-[#A1A1AA] font-serif leading-[1.6] md:leading-[1.7] mb-6 md:mb-8">
            {stripMarkdown(article.summary_hi)}
          </p>
        )}

        {/* Unified Editorial Metadata */}
        <div className="border-y border-gray-200 dark:border-[#303238] py-3 md:py-4 mb-8 md:mb-10">
          <MetaInfo
            articleId={article.id}
            slug={article.slug}
            author={article.profiles?.name || "युवाक्षर"}
            authorProfile={article.profiles}
            date={article.published_at || article.created_at || ""}
            showActions={false}
          />
        </div>

        {/* Cover Image — Full bleed relative to text container */}
        <figure className="mb-10 md:mb-12 -mx-4 md:mx-0">
          <div className="relative overflow-hidden aspect-[16/9] bg-gray-100 dark:bg-[#1C1E22]">
            <Image
              src={coverImage}
              alt={article?.cover_alt?.trim() || title}
              onError={handleImageError}
              fill
              priority
              unoptimized
              className="object-cover"
            />
          </div>
          {(article?.cover_caption || article?.cover_credit || article?.cover_source) && (
            <figcaption className="mt-2 px-4 md:px-0 text-xs font-sans leading-relaxed text-gray-500 dark:text-[#A1A1AA]">
              {article?.cover_caption && <p>{article.cover_caption}</p>}
              {(article?.cover_credit || article?.cover_source) && (
                <p className={article?.cover_caption ? "mt-0.5" : undefined}>
                  {article?.cover_credit && <span>चित्र श्रेय: {article.cover_credit}</span>}
                  {article?.cover_credit && article?.cover_source && <span> · </span>}
                  {article?.cover_source && <span>स्रोत: {article.cover_source}</span>}
                </p>
              )}
            </figcaption>
          )}
        </figure>

        {/* Main Content Body (AD05 renders only inside eligible published long-form articles) */}
        <div className="font-serif leading-[1.7] md:leading-[1.8] text-[18px] md:text-[20px] text-gray-800 dark:text-gray-200">
          {splitContent && inlineAd ? (
            <>
              <ContentRenderer content={splitContent[0]} />
              <PublicAdSlot variant={inlineAd} className="my-8" />
              <ContentRenderer content={splitContent[1]} />
            </>
          ) : (
            <ContentRenderer content={article?.content || ""} />
          )}
        </div>

        {/* Public Sources & References */}
        {article?.public_references?.trim() && (
          <section
            aria-label="स्रोत एवं संदर्भ"
            className="mt-10 pt-6 border-t border-gray-200 dark:border-[#303238]"
          >
            <h2 className="mb-2 font-serif text-sm font-semibold text-gray-900 dark:text-[#F5F5F5]">
              स्रोत एवं संदर्भ
            </h2>
            <p className="whitespace-pre-line font-sans text-sm leading-relaxed text-gray-600 dark:text-[#A1A1AA]">
              {article.public_references}
            </p>
          </section>
        )}

        {/* Bottom metadata and actions */}
        <div className="mt-12 md:mt-16 pt-6 border-t border-gray-200 dark:border-[#303238] flex items-center justify-between text-xs font-sans">
          <div className="flex flex-wrap gap-2">
            {article?.tags?.slice(0, 3)?.map((tag: string) => (
              <span key={tag} className="uppercase tracking-wider font-semibold text-gray-500 dark:text-[#A1A1AA]">
                #{tag}
              </span>
            ))}
          </div>

          {!isPreview && <ArticleActions articleId={article.id} slug={article.slug} title={title} />}
        </div>

        {/* Centralized Chaupal Discussion Integration */}
        {!isPreview && article.status === "Published" && (
          <RelatedChaupalDiscussions
            sourceType="article"
            sourceId={article.id}
            sourceSlug={article.slug}
            title={title}
          />
        )}
      </article>
    </div>
  );
}
