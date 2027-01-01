"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { stripMarkdown } from "@/lib/markdown";
import MetaInfo from "../shared/MetaInfo";
import { getArticleUrl } from "@/utils/routes";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import { useLanguage } from "@/store/LanguageContext";

interface ArticleCardMediumProps {
  article: any;
  showImage?: boolean;
  showSummary?: boolean;
}

export default function ArticleCardMedium({
  article,
  showImage = true,
  showSummary = false,
}: ArticleCardMediumProps) {
  const { getCategoryLabel } = useLanguage();
  if (!article) return null;

  const title = stripMarkdown(article.title || article.title_hi || "");
  const summary = showSummary
    ? stripMarkdown(article.summary || article.summary_hi || "")
    : "";
  const imageUrl = getArticleImage(article);
  const categoryLabel = getCategoryLabel(article.category || "समाचार");
  const dateValue = article.published_at || article.created_at || article.date || "";

  return (
    <article className="group flex flex-col h-full bg-white dark:bg-[#1C1E22] rounded-2xl p-3 border border-stone-200/80 dark:border-[#303238] hover:border-[#F97316]/40 dark:hover:border-[#F97316]/40 hover:shadow-sm active:scale-[0.99] transition-all duration-200">
      {showImage && (
        <Link
          href={getArticleUrl(article)}
          className="block relative w-full aspect-[16/10] mb-2.5 shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#151619]"
        >
          <Image
            src={imageUrl}
            alt={title}
            onError={handleImageError}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300 ease-out"
            loading="lazy"
            fill
            unoptimized
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 25vw"
          />
        </Link>
      )}

      {/* Content Wrapper */}
      <div className="flex-1 flex flex-col min-h-0 px-0.5">
        <span className="text-[11px] uppercase tracking-wider font-sans font-bold text-[#C2410C] dark:text-[#FB923C] mb-1 truncate">
          {categoryLabel}
        </span>

        <Link href={getArticleUrl(article)} className="block">
          <h3 className="font-bold font-serif text-[15px] sm:text-base leading-[1.48] text-stone-900 dark:text-[#F5F5F5] line-clamp-3 group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-150">
            {title}
          </h3>
        </Link>

        {summary && (
          <p className="mt-1.5 text-stone-600 dark:text-[#A1A1AA] text-[13px] leading-relaxed font-serif line-clamp-2">
            {summary}
          </p>
        )}

        {/* Bottom Metadata Row */}
        <div className="mt-3 sm:mt-auto pt-2.5 border-t border-stone-100 dark:border-[#303238]/80">
          <MetaInfo
            articleId={article.id}
            slug={article.slug}
            author={article.profiles?.name || article.author || "युवाक्षर"}
            authorProfile={article.profiles || article.authorProfile}
            date={dateValue}
            showActions={false}
          />
        </div>
      </div>
    </article>
  );
}
