"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Bookmark, BookmarkCheck, ArrowRight, ArrowLeft } from "lucide-react";
import MetaInfo from "@/components/homepage/shared/MetaInfo";
import GlassCard from "@/components/yuvakshar/GlassCard";
import { stripMarkdown } from "@/lib/markdown";
import { getArticleUrl } from "@/utils/routes";
import { getArticleImage, handleImageError } from "@/utils/imageHelper";
import { useLanguage } from "@/store/LanguageContext";
import type { Article } from "@/store/types";

interface CategoryDetailClientProps {
  slug: string;
  categoryName: string;
  categoryDescription?: string;
  sub?: string | null;
  initialArticles: Article[];
}

const SUB_LABELS: Record<string, string> = {
  poetry: "कविता",
  story: "कहानी",
  memoir: "संस्मरण",
  review: "समीक्षा",
};

export default function CategoryDetailClient({
  slug,
  categoryName,
  categoryDescription,
  sub: subProp,
  initialArticles,
}: CategoryDetailClientProps) {
  const { getCategoryLabel } = useLanguage();
  const localizedCategoryName = getCategoryLabel({ slug, name: categoryName }, categoryName);
  const [clientSub, setClientSub] = useState<string | null>(subProp ?? null);
  useEffect(() => {
    if (subProp !== undefined) {
      setClientSub(subProp);
      return;
    }
    const param = new URLSearchParams(window.location.search).get("sub");
    setClientSub(param);
  }, [subProp]);
  const sub = clientSub;
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"latest" | "alphabetical">("latest");
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredArticles = initialArticles.filter((art) => {
    if (sub) {
      const targetTag = SUB_LABELS[sub.toLowerCase()] || sub;
      const tags = (art as any).tags || [];
      const matchesSub = tags.some(
        (t: string) => t.toLowerCase() === targetTag.toLowerCase() || t.toLowerCase() === sub.toLowerCase()
      );
      if (!matchesSub) return false;
    }
    if (!normalizedQuery) return true;
    return (
      (art.title || "").toLowerCase().includes(normalizedQuery) ||
      (art.summary || "").toLowerCase().includes(normalizedQuery) ||
      ((art as any).tags || []).some((t: string) => t.toLowerCase().includes(normalizedQuery))
    );
  });

  const sortedArticles = [...filteredArticles].sort((a, b) => {
    if (sortBy === "alphabetical") {
      return (a.title || "").localeCompare(b.title || "", "hi");
    }
    return new Date((b as any).date || (b as any).created_at || 0).getTime() -
      new Date((a as any).date || (a as any).created_at || 0).getTime();
  });

  const subLabel = sub ? SUB_LABELS[sub.toLowerCase()] || sub : null;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 min-h-screen space-y-6 text-[#0F172A] dark:text-slate-200">
      {/* Breadcrumb & Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-serif text-slate-500 border-b border-border pb-3">
        <div className="flex items-center space-x-1.5 font-medium">
          <Link href="/" className="hover:text-primary transition-colors">मुख्य पृष्ठ</Link>
          <span className="text-slate-400">/</span>
          {subLabel ? (
            <>
              <Link href={`/category/${encodeURIComponent(slug)}`} className="hover:text-primary transition-colors">
                {localizedCategoryName}
              </Link>
              <span className="text-slate-400">/</span>
              <span className="text-foreground dark:text-slate-200 font-semibold">{subLabel}</span>
            </>
          ) : (
            <span className="text-foreground dark:text-slate-200 font-semibold">{localizedCategoryName}</span>
          )}
        </div>
        <Link href="/" className="inline-flex items-center space-x-1 hover:text-primary transition-colors font-medium">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>मुख्य पृष्ठ पर वापस जाएं</span>
        </Link>
      </div>

      <header className="space-y-1">
        <h1 className="font-serif text-2xl md:text-3xl font-bold text-foreground font-hindi">
          {subLabel ? `${localizedCategoryName} — ${subLabel}` : localizedCategoryName}
        </h1>
        {categoryDescription && (
          <p className="text-sm text-slate-600 dark:text-[#A1A1AA] font-hindi">{categoryDescription}</p>
        )}
      </header>

      {/* Filter & Sort Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-50 dark:bg-[#1C1E22]/35 p-4 rounded-2xl border border-border">
        <div className="relative w-full md:max-w-md">
          <label htmlFor="category-search" className="sr-only">इस श्रेणी में खोजें</label>
          <input
            id="category-search"
            type="text"
            placeholder="इस श्रेणी में खोजें..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-background border border-border hover:border-primary/45 rounded-full px-4 py-2.5 text-xs text-foreground pl-9 focus:outline-none focus:border-primary transition-all"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" aria-hidden="true" />
        </div>

        <div className="flex space-x-3 w-full md:w-auto shrink-0 justify-end">
          <div className="flex items-center space-x-2 text-xs">
            <label htmlFor="category-sort" className="text-slate-500">Sort By:</label>
            <select
              id="category-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "latest" | "alphabetical")}
              className="bg-background border border-border hover:border-primary rounded-lg px-3 py-1.5 text-xs text-foreground focus:outline-none transition-all cursor-pointer"
            >
              <option value="latest">Latest Updates</option>
              <option value="alphabetical">Alphabetical (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Article Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sortedArticles.length > 0 ? (
          sortedArticles.map((art, index) => (
            <GlassCard key={art.id} glow="none" className="p-0">
              <div className="flex flex-col h-full justify-between">
                <div>
                  <Link href={getArticleUrl(art)} className="block relative h-[220px] w-full overflow-hidden">
                    <Image
                      src={getArticleImage(art)}
                      alt={stripMarkdown(art.title)}
                      onError={handleImageError}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      priority={index < 3}
                      className="object-cover hover:scale-105 transition-transform duration-500 brightness-95"
                    />
                    <div className="absolute top-3 left-3 bg-background border border-border px-2.5 py-0.5 rounded text-[9px] text-primary font-bold tracking-wider uppercase">
                      {localizedCategoryName}
                    </div>
                  </Link>

                  <div className="p-6 space-y-3">
                    <div className="pt-2 border-t border-slate-200 dark:border-[#303238]/80">
                      <MetaInfo
                        articleId={art.id}
                        slug={art.slug}
                        author={art.profiles?.name || (art as any).author || "युवाक्षर"}
                        authorProfile={art.profiles || (art as any).authorProfile}
                        date={(art as any).date || (art as any).created_at}
                        showActions={false}
                      />
                    </div>

                    <Link href={getArticleUrl(art)} className="block group">
                      <h2 className="font-serif text-lg font-bold text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2 font-hindi">
                        {stripMarkdown(art.title)}
                      </h2>
                    </Link>
                    <p className="text-xs text-slate-600 dark:text-[#A1A1AA] font-light leading-relaxed line-clamp-3">
                      {stripMarkdown(art.summary)}
                    </p>
                  </div>
                </div>

                <div className="p-6 pt-0 border-t border-border mt-auto flex items-center justify-between">
                  <div className="flex space-x-1 overflow-hidden max-w-[70%]">
                    {((art as any).tags || []).slice(0, 2).map((t: string, idx: number) => (
                      <span
                        key={idx}
                        className="text-[9px] text-slate-500 font-mono bg-slate-50 dark:bg-[#1C1E22]/50 px-2 py-0.5 rounded border border-border shrink-0"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div className="flex space-x-2">
                    <button
                      type="button"
                      onClick={() => toggleBookmark(art.id)}
                      aria-label={bookmarks.includes(art.id) ? "बुकमार्क हटाएँ" : "लेख बुकमार्क करें"}
                      className="p-2 rounded bg-background border border-border hover:border-primary text-slate-500 hover:text-primary transition-all cursor-pointer"
                    >
                      {bookmarks.includes(art.id) ? (
                        <BookmarkCheck className="w-3.5 h-3.5 text-primary" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <Link
                      href={getArticleUrl(art)}
                      aria-label={`${stripMarkdown(art.title)} पढ़ें`}
                      className="p-2 rounded bg-primary text-white hover:bg-primary/90 transition-all flex items-center justify-center cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))
        ) : (
          <div className="col-span-full py-20 text-center text-slate-500 font-hindi">
            इस श्रेणी में कोई लेख नहीं मिला।
          </div>
        )}
      </div>
    </div>
  );
}
