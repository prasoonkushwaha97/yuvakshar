"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  type PublicationSortOption,
  type PublicationType,
  type UnifiedPublicationSummary,
} from "@/lib/publications/publicationsCore";
import { loadRecentReadingPositions } from "@/lib/magazine/storage";

interface PublicationsLibraryClientProps {
  items: UnifiedPublicationSummary[];
  total: number;
  totalAllPublished: number;
  categoryCounts: Record<string, number>;
  years: string[];
  subjects: string[];
  activeCategory: PublicationType | "all";
  activeYear: string;
  activeSubject: string;
  activeSort: PublicationSortOption;
  query: string;
  selectedSlug: string;
  page: number;
  pageSize: number;
  hasSourceError: boolean;
}

const FILTER_ORDER: PublicationType[] = [
  "magazine",
  "special_issue",
  "research_publication",
  "report",
  "booklet",
  "literary_collection",
  "special_story",
  "document",
];

// Subtle, high-contrast editorial accent tones per category (never overpowering)
const CATEGORY_ACCENT: Record<PublicationType, { text: string; matte: string }> = {
  magazine: {
    text: "text-[#b43d0b] dark:text-[#fb923c]",
    matte: "bg-[#F3ECE2] dark:bg-[#1C1814]",
  },
  special_issue: {
    text: "text-[#9f2d14] dark:text-[#fca5a5]",
    matte: "bg-[#F4EAE6] dark:bg-[#1E1615]",
  },
  research_publication: {
    text: "text-[#1e4e5f] dark:text-[#7dd3fc]",
    matte: "bg-[#E9EFF1] dark:bg-[#141A1D]",
  },
  report: {
    text: "text-[#3f4a3c] dark:text-[#a3e635]",
    matte: "bg-[#ECEFE9] dark:bg-[#161915]",
  },
  booklet: {
    text: "text-[#6b3e26] dark:text-[#fdba74]",
    matte: "bg-[#F2EBE4] dark:bg-[#1C1713]",
  },
  literary_collection: {
    text: "text-[#5b3256] dark:text-[#e9a8f2]",
    matte: "bg-[#F1EBF0] dark:bg-[#1B161A]",
  },
  special_story: {
    text: "text-[#7a4b12] dark:text-[#fcd34d]",
    matte: "bg-[#F4EFE4] dark:bg-[#1D1A13]",
  },
  document: {
    text: "text-[#334155] dark:text-[#cbd5e1]",
    matte: "bg-[#ECEDF0] dark:bg-[#16181C]",
  },
};

function formatHindiDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("hi-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function buildQueryUrl(params: {
  category?: string;
  year?: string;
  subject?: string;
  q?: string;
  sort?: string;
  selected?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.category && params.category !== "all") sp.set("category", params.category);
  if (params.year) sp.set("year", params.year);
  if (params.subject && params.subject !== "all") sp.set("subject", params.subject);
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.sort && params.sort !== "latest") sp.set("sort", params.sort);
  if (params.selected) sp.set("selected", params.selected);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/publications?${qs}` : "/publications";
}

function EditorialCover({
  item,
  priority = false,
  className = "",
}: {
  item: UnifiedPublicationSummary;
  priority?: boolean;
  className?: string;
}) {
  const accent = CATEGORY_ACCENT[item.publicationType] || CATEGORY_ACCENT.magazine;
  return (
    <div
      className={`relative aspect-[3/4] overflow-hidden rounded-[3px] border border-stone-300/70 dark:border-zinc-700/70 shadow-[0_14px_30px_-14px_rgba(28,25,23,0.32)] dark:shadow-[0_18px_36px_-14px_rgba(0,0,0,0.75)] transition-all duration-200 motion-reduce:transition-none group-hover:-translate-y-1 group-hover:shadow-[0_20px_38px_-14px_rgba(28,25,23,0.38)] dark:group-hover:shadow-[0_22px_42px_-14px_rgba(0,0,0,0.85)] ${accent.matte} ${className}`}
    >
      {item.coverUrl ? (
        <img
          src={item.coverUrl}
          alt={item.title}
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          className="h-full w-full object-contain"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-5 text-center">
          <span className={`font-serif text-[10px] font-bold tracking-[0.2em] mb-2.5 ${accent.text}`}>
            युवाक्षर
          </span>
          <BookOpen
            className="h-7 w-7 text-stone-400 dark:text-zinc-500 mb-2.5"
            strokeWidth={1.35}
            aria-hidden="true"
          />
          <span className="font-serif text-sm font-bold leading-snug text-stone-800 dark:text-zinc-100 line-clamp-4">
            {item.title}
          </span>
        </div>
      )}
    </div>
  );
}

function DetailContent({
  item,
  continuePage,
  onShare,
  onClose,
}: {
  item: UnifiedPublicationSummary;
  continuePage: number | null;
  onShare: (item: UnifiedPublicationSummary) => void;
  onClose: () => void;
}) {
  const accent = CATEGORY_ACCENT[item.publicationType] || CATEGORY_ACCENT.magazine;
  const readUrl = item.readHref || item.href;
  const continueUrl =
    continuePage && continuePage > 1 && item.readHref
      ? `${item.readHref}?page=${continuePage}`
      : null;
  const formattedDate = formatHindiDate(item.publishedAt);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-3">
        <span className={`text-xs font-sans font-semibold tracking-wide ${accent.text}`}>
          {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
          <span className="mx-1.5 text-stone-400">•</span>
          <span className="font-normal text-stone-500 dark:text-zinc-400">
            {PUBLICATION_FORMAT_LABELS[item.format].hi}
          </span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="विवरण बंद करें"
          className="rounded-full p-1.5 text-stone-600 dark:text-zinc-300 hover:bg-stone-200/70 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-5 items-start">
        <div className="mx-auto sm:mx-0 w-[140px] sm:w-[155px] shrink-0">
          <EditorialCover item={item} priority />
        </div>

        <div className="flex-1 min-w-0 w-full space-y-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-[#1E1C1A] dark:text-[#F4F1EC]">
              {item.title}
            </h2>
            {item.subtitle && (
              <p className="mt-1 font-serif text-sm text-stone-600 dark:text-zinc-400">
                {item.subtitle}
              </p>
            )}
          </div>

          <dl className="divide-y divide-stone-200/70 dark:divide-zinc-800 border-y border-stone-200/80 dark:border-zinc-800 text-xs font-sans">
            {item.creditName && (
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-stone-500 dark:text-zinc-400">प्रकाशक / श्रेय</dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100 text-right truncate">
                  {item.creditName}
                </dd>
              </div>
            )}
            {formattedDate && (
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-stone-500 dark:text-zinc-400 inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>प्रकाशन तिथि</span>
                </dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100 text-right">
                  {formattedDate}
                </dd>
              </div>
            )}
            {item.pageCount && item.pageCount > 0 && (
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-stone-500 dark:text-zinc-400 inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>पृष्ठ संख्या</span>
                </dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100 text-right">
                  {item.pageCount} पृष्ठ
                </dd>
              </div>
            )}
            {item.subject && (
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-stone-500 dark:text-zinc-400">विषय</dt>
                <dd className="font-medium text-stone-900 dark:text-zinc-100 text-right truncate">
                  {item.subject}
                </dd>
              </div>
            )}
          </dl>

          {item.summary && (
            <p className="font-serif text-[14px] leading-relaxed text-stone-700 dark:text-zinc-300">
              {item.summary}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-200/80 dark:border-zinc-800">
        <Link
          href={readUrl}
          className="inline-flex min-h-[44px] flex-1 sm:flex-none sm:min-w-[180px] items-center justify-center gap-2 rounded-lg bg-[#c2410c] px-5 py-2.5 text-sm font-sans font-semibold text-white transition-colors duration-150 hover:bg-[#9a3412]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>प्रकाशन पढ़ें</span>
        </Link>

        {continueUrl && (
          <Link
            href={continueUrl}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-sans font-semibold text-stone-800 dark:text-zinc-200 hover:border-[#c2410c]"
          >
            पृष्ठ {continuePage} से जारी रखें
          </Link>
        )}

        <button
          type="button"
          onClick={() => onShare(item)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-sans font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>साझा करें</span>
        </button>
      </div>
    </div>
  );
}

export default function PublicationsLibraryClient({
  items,
  total,
  totalAllPublished,
  categoryCounts,
  years,
  subjects,
  activeCategory,
  activeYear,
  activeSubject,
  activeSort,
  query,
  selectedSlug,
  page,
  pageSize,
  hasSourceError,
}: PublicationsLibraryClientProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(query);
  const [filterOpen, setFilterOpen] = useState(false);
  const [readingMap, setReadingMap] = useState<Record<string, number>>({});
  const [detailItem, setDetailItem] = useState<UnifiedPublicationSummary | null>(() => {
    if (!selectedSlug) return null;
    return items.find((i) => i.slug === selectedSlug || i.id === selectedSlug) || null;
  });

  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  // Sync contextual modal when navigating back/forward
  useEffect(() => {
    const syncFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const sel = sp.get("selected");
      if (!sel) {
        setDetailItem(null);
        return;
      }
      const match = items.find((i) => i.slug === sel || i.id === sel) || null;
      setDetailItem(match);
    };
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [items]);

  // Hydrate saved magazine reading positions cleanly on client
  useEffect(() => {
    try {
      const entries = loadRecentReadingPositions(20);
      const map: Record<string, number> = {};
      for (const e of entries) {
        if (e.issueId && e.page > 1) {
          map[e.issueId] = e.page;
          map[`mag:${e.issueId}`] = e.page;
        }
      }
      setReadingMap(map);
    } catch {
      // ignore storage errors
    }
  }, []);

  const openDetail = useCallback(
    (item: UnifiedPublicationSummary) => {
      setDetailItem(item);
      if (typeof window !== "undefined") {
        const nextUrl = buildQueryUrl({
          category: activeCategory,
          year: activeYear,
          subject: activeSubject,
          q: query,
          sort: activeSort,
          selected: item.slug,
          page,
        });
        window.history.pushState(null, "", nextUrl);
      }
    },
    [activeCategory, activeYear, activeSubject, query, activeSort, page]
  );

  const closeDetail = useCallback(() => {
    setDetailItem(null);
    if (typeof window !== "undefined") {
      const nextUrl = buildQueryUrl({
        category: activeCategory,
        year: activeYear,
        subject: activeSubject,
        q: query,
        sort: activeSort,
        page,
      });
      window.history.replaceState(null, "", nextUrl);
    }
  }, [activeCategory, activeYear, activeSubject, query, activeSort, page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (detailItem) closeDetail();
        if (filterOpen) setFilterOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailItem, filterOpen, closeDetail]);

  const navigateWithFilters = (overrides: {
    category?: string;
    year?: string;
    subject?: string;
    q?: string;
    sort?: string;
    page?: number;
  }) => {
    const url = buildQueryUrl({
      category: overrides.category !== undefined ? overrides.category : activeCategory,
      year: overrides.year !== undefined ? overrides.year : activeYear,
      subject: overrides.subject !== undefined ? overrides.subject : activeSubject,
      q: overrides.q !== undefined ? overrides.q : query,
      sort: overrides.sort !== undefined ? overrides.sort : activeSort,
      page: overrides.page ?? 1,
    });
    router.push(url);
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setFilterOpen(false);
    router.push("/publications");
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWithFilters({ q: searchInput.trim(), page: 1 });
  };

  const handleShare = async (item: UnifiedPublicationSummary) => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${item.href}`
        : `https://www.yuvakshar.tech${item.href}`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: item.title, url: shareUrl });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("लिंक कॉपी किया गया।");
      }
    } catch {
      // user cancelled share
    }
  };

  const hasActiveFilters =
    activeCategory !== "all" ||
    Boolean(activeYear) ||
    activeSubject !== "all" ||
    Boolean(query) ||
    activeSort !== "latest";

  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const filterCategories = FILTER_ORDER.filter((t) => PUBLICATION_TYPES.includes(t));

  return (
    <div className="w-full bg-[#FAF8F4] dark:bg-[#11100E] text-[#1E1C1A] dark:text-[#F4F1EC] transition-colors duration-200">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-6 pb-12 md:pt-9 md:pb-16">
        {/* Compact Editorial Introduction */}
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-2 pb-5 border-b border-stone-300/70 dark:border-zinc-800">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-serif text-3xl md:text-[38px] font-bold tracking-tight leading-none text-[#1E1C1A] dark:text-[#F4F1EC]">
              प्रकाशन
            </h1>
            <p className="font-serif text-sm md:text-[15px] text-stone-600 dark:text-zinc-400">
              विचारों की दुनिया।{" "}
              <span className="hidden sm:inline">
                पत्रिकाएँ, शोध, साहित्य और ज्ञान का संग्रह।
              </span>
            </p>
          </div>
          <p className="text-xs font-sans text-stone-500 dark:text-zinc-500 shrink-0">
            {activeCategory === "all"
              ? `कुल ${total} प्रकाशन`
              : `${PUBLICATION_TYPE_LABELS[activeCategory].hi} · ${total}`}
          </p>
        </header>

        {/* Source Error Notice */}
        {hasSourceError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            कुछ प्रकाशन अभी लोड नहीं हो सके। कृपया थोड़ी देर बाद पुनः प्रयास करें।
          </div>
        )}

        {/* Compact Horizontal Discovery Navigation (NO permanent sidebar!) */}
        <div className="mt-4 mb-7 md:mb-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <nav
            aria-label="प्रकाशन श्रेणियाँ"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none"
          >
            <button
              type="button"
              onClick={() => navigateWithFilters({ category: "all", page: 1 })}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-sans font-medium transition-colors duration-150 ${
                activeCategory === "all"
                  ? "bg-[#1E1C1A] text-[#FAF8F4] dark:bg-[#F4F1EC] dark:text-[#11100E]"
                  : "text-stone-600 dark:text-zinc-400 hover:bg-stone-200/70 dark:hover:bg-zinc-800/80"
              }`}
            >
              सभी
              {(categoryCounts.all || 0) > 0 && (
                <span className="ml-1.5 opacity-65">{categoryCounts.all}</span>
              )}
            </button>
            {filterCategories.map((cat) => {
              const active = activeCategory === cat;
              const count = categoryCounts[cat] || 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => navigateWithFilters({ category: cat, page: 1 })}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-sans font-medium transition-colors duration-150 ${
                    active
                      ? "bg-[#c2410c] text-white"
                      : "text-stone-600 dark:text-zinc-400 hover:bg-stone-200/70 dark:hover:bg-zinc-800/80"
                  }`}
                >
                  {PUBLICATION_TYPE_LABELS[cat].hi}
                  {count > 0 && <span className="ml-1.5 opacity-70">{count}</span>}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-[210px] lg:w-[220px]">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="खोजें..."
                aria-label="प्रकाशन खोजें"
                className="w-full rounded-full border border-stone-300/90 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-8 pr-3 py-1.5 text-xs text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/30 focus:border-[#c2410c]"
              />
            </form>

            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label="फ़िल्टर और क्रम खोलें"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-stone-300/90 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-sans font-medium text-stone-700 dark:text-zinc-200 hover:border-[#c2410c]/60 transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">फ़िल्टर</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                aria-label="फ़िल्टर हटाएँ"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-sans font-medium text-[#c2410c] dark:text-[#fb923c] hover:bg-[#c2410c]/10"
              >
                <X className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">हटाएँ</span>
              </button>
            )}
          </div>
        </div>

        {/* ADAPTIVE EDITORIAL EXHIBITION GALLERY */}
        {items.length === 0 ? (
          /* 0 Publications: Refined compact empty state */
          <div className="py-10 px-5 text-center border-y border-stone-200/80 dark:border-zinc-800">
            <p className="font-serif text-base text-stone-700 dark:text-zinc-300">
              {totalAllPublished === 0 && !hasActiveFilters && !hasSourceError
                ? "कोई प्रकाशित सामग्री उपलब्ध नहीं है।"
                : "चयनित फ़िल्टर या खोज के अनुसार कोई प्रकाशित सामग्री नहीं मिली।"}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#c2410c] px-5 py-2 text-xs font-sans font-semibold text-white hover:bg-[#9a3412] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>फ़िल्टर हटाएँ</span>
              </button>
            )}
          </div>
        ) : items.length === 1 ? (
          /* 1 Publication: Centered balanced editorial spread */
          (() => {
            const item = items[0];
            const accent = CATEGORY_ACCENT[item.publicationType] || CATEGORY_ACCENT.magazine;
            const dateLabel = formatHindiDate(item.publishedAt);
            const readUrl = item.readHref || item.href;
            return (
              <article className="mx-auto max-w-3xl">
                <div className={`grid grid-cols-1 md:grid-cols-[240px_1fr] gap-7 md:gap-10 items-center rounded-xl p-6 sm:p-8 border border-stone-200/80 dark:border-zinc-800/80 ${accent.matte}`}>
                  <button
                    type="button"
                    onClick={() => openDetail(item)}
                    className="group mx-auto w-[180px] sm:w-[210px] md:w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c]"
                  >
                    <EditorialCover item={item} priority />
                  </button>
                  <div className="space-y-3 text-center md:text-left">
                    <p className={`text-xs font-sans font-semibold tracking-wider ${accent.text}`}>
                      {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                      {item.pageCount ? ` · ${item.pageCount} पृष्ठ` : ""}
                    </p>
                    <h2 className="font-serif text-2xl md:text-3xl font-bold leading-snug text-[#1E1C1A] dark:text-[#F4F1EC]">
                      {item.title}
                    </h2>
                    {item.subtitle && (
                      <p className="font-serif text-sm text-stone-600 dark:text-zinc-400">
                        {item.subtitle}
                      </p>
                    )}
                    {dateLabel && (
                      <p className="text-xs font-sans text-stone-500 dark:text-zinc-400">
                        {dateLabel}
                      </p>
                    )}
                    {item.summary && (
                      <p className="font-serif text-[15px] leading-relaxed text-stone-700 dark:text-zinc-300 line-clamp-4">
                        {item.summary}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
                      <Link
                        href={readUrl}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#c2410c] px-5 py-2 text-sm font-sans font-semibold text-white hover:bg-[#9a3412] transition-colors"
                      >
                        <BookOpen className="h-4 w-4" />
                        <span>प्रकाशन पढ़ें</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-sans font-semibold text-stone-800 dark:text-zinc-200 hover:border-[#c2410c]"
                      >
                        विवरण देखें
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })()
        ) : items.length === 2 ? (
          /* 2 Publications (Live Production State): Two balanced editorial showcase spreads */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7 lg:gap-10">
            {items.map((item, idx) => {
              const accent = CATEGORY_ACCENT[item.publicationType] || CATEGORY_ACCENT.magazine;
              const dateLabel = formatHindiDate(item.publishedAt);
              const readUrl = item.readHref || item.href;
              return (
                <article
                  key={item.id}
                  className={`group grid grid-cols-[118px_1fr] sm:grid-cols-[164px_1fr] lg:grid-cols-[185px_1fr] gap-5 sm:gap-6 items-center rounded-xl p-4 sm:p-6 border border-stone-200/80 dark:border-zinc-800/80 transition-colors duration-200 motion-reduce:transition-none hover:border-stone-300 dark:hover:border-zinc-700 ${accent.matte}`}
                >
                  <button
                    type="button"
                    onClick={() => openDetail(item)}
                    aria-label={`${item.title} का विवरण देखें`}
                    className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c] rounded-[3px]"
                  >
                    <EditorialCover item={item} priority={idx < 2} />
                  </button>

                  <div className="min-w-0 flex flex-col space-y-2 sm:space-y-2.5">
                    <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-sans font-semibold ${accent.text}`}>
                      <span>{PUBLICATION_TYPE_LABELS[item.publicationType].hi}</span>
                      {item.pageCount && item.pageCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-stone-400">·</span>
                          <span className="font-normal text-stone-600 dark:text-zinc-400">
                            {item.pageCount} पृष्ठ
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-lg sm:text-2xl font-bold leading-snug text-[#1E1C1A] dark:text-[#F4F1EC]">
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="text-left hover:text-[#c2410c] dark:hover:text-[#fb923c] transition-colors"
                      >
                        {item.title}
                      </button>
                    </h2>

                    {item.subtitle && (
                      <p className="font-serif text-xs sm:text-sm text-stone-600 dark:text-zinc-400">
                        {item.subtitle}
                      </p>
                    )}

                    {dateLabel && (
                      <p className="text-[11px] sm:text-xs font-sans text-stone-500 dark:text-zinc-400">
                        {dateLabel}
                      </p>
                    )}

                    {item.summary && (
                      <p className="hidden sm:block font-serif text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300 line-clamp-3">
                        {item.summary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1.5">
                      <Link
                        href={readUrl}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#c2410c] px-4 py-1.5 text-xs sm:text-[13px] font-sans font-semibold text-white hover:bg-[#9a3412] transition-colors"
                      >
                        <span>पढ़ें</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="text-xs font-sans font-medium text-stone-700 dark:text-zinc-300 underline underline-offset-4 decoration-stone-400/70 hover:text-[#c2410c] dark:hover:text-[#fb923c]"
                      >
                        विवरण
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* 3–5 or 6+ Publications: Curated scalable editorial exhibition grid */
          <div
            className={
              items.length <= 5
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10"
                : "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 sm:gap-x-7 gap-y-9"
            }
          >
            {items.map((item, idx) => {
              const accent = CATEGORY_ACCENT[item.publicationType] || CATEGORY_ACCENT.magazine;
              const dateLabel = formatHindiDate(item.publishedAt);
              const readUrl = item.readHref || item.href;
              return (
                <article key={item.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => openDetail(item)}
                    className={`block w-full p-4 sm:p-5 rounded-lg border border-stone-200/70 dark:border-zinc-800/70 mb-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c] ${accent.matte}`}
                  >
                    <div className="mx-auto max-w-[190px]">
                      <EditorialCover item={item} priority={idx < 3} />
                    </div>
                  </button>

                  <div className="flex flex-1 flex-col space-y-1 px-0.5">
                    <p className={`text-[11px] font-sans font-semibold ${accent.text}`}>
                      {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                      {item.pageCount ? ` · ${item.pageCount} पृ.` : ""}
                    </p>
                    <h2 className="font-serif text-base sm:text-lg font-bold leading-snug text-[#1E1C1A] dark:text-[#F4F1EC] line-clamp-2">
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="text-left hover:text-[#c2410c] dark:hover:text-[#fb923c] transition-colors"
                      >
                        {item.title}
                      </button>
                    </h2>
                    {item.subtitle && (
                      <p className="font-serif text-xs text-stone-600 dark:text-zinc-400 truncate">
                        {item.subtitle}
                      </p>
                    )}
                    {dateLabel && (
                      <p className="text-[11px] font-sans text-stone-500 dark:text-zinc-500">
                        {dateLabel}
                      </p>
                    )}
                    <div className="mt-auto pt-2 flex items-center gap-4 text-xs font-sans">
                      <Link
                        href={readUrl}
                        className="inline-flex items-center gap-1 font-semibold text-[#c2410c] dark:text-[#fb923c] hover:underline"
                      >
                        <span>पढ़ें</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openDetail(item)}
                        className="text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200"
                      >
                        विवरण
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination (only for 6+ / multi-page collections) */}
        {totalPages > 1 && (
          <nav
            aria-label="पृष्ठ नेविगेशन"
            className="mt-10 pt-6 border-t border-stone-200 dark:border-zinc-800 flex items-center justify-center gap-3 text-xs font-sans"
          >
            {page > 1 && (
              <button
                type="button"
                onClick={() => navigateWithFilters({ page: page - 1 })}
                className="inline-flex items-center gap-1 rounded-full border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-1.5 hover:border-[#c2410c]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>पिछला</span>
              </button>
            )}
            <span className="text-stone-500 dark:text-zinc-400">
              पृष्ठ {page} / {totalPages}
            </span>
            {page < totalPages && (
              <button
                type="button"
                onClick={() => navigateWithFilters({ page: page + 1 })}
                className="inline-flex items-center gap-1 rounded-full border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-1.5 hover:border-[#c2410c]"
              >
                <span>अगला</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </nav>
        )}
      </div>

      {/* CONTEXTUAL PUBLICATION EXPLORER (Opaque Modal on Desktop / Opaque Bottom Sheet on Mobile) */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <div className="fixed inset-0 bg-black/60" onClick={closeDetail} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detailItem.title}
            className="relative z-10 w-full md:max-w-xl max-h-[88vh] overflow-y-auto rounded-t-2xl md:rounded-2xl border border-stone-200 dark:border-zinc-800 bg-[#FAF8F4] dark:bg-[#191714] px-5 pt-4 md:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl transition-all duration-200 motion-reduce:transition-none"
          >
            <div className="md:hidden mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300 dark:bg-zinc-700" />
            <DetailContent
              item={detailItem}
              continuePage={readingMap[detailItem.id] || null}
              onShare={handleShare}
              onClose={closeDetail}
            />
          </div>
        </div>
      )}

      {/* OPAQUE FILTER & SORT DRAWER / MODAL */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
          <div className="fixed inset-0 bg-black/60" onClick={() => setFilterOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="फ़िल्टर और क्रम"
            className="relative z-10 w-full md:max-w-sm rounded-t-2xl md:rounded-2xl border border-stone-200 dark:border-zinc-800 bg-[#FAF8F4] dark:bg-[#191714] px-5 pt-4 md:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-2.5">
              <h2 className="text-sm font-sans font-bold text-[#1E1C1A] dark:text-[#F4F1EC]">
                फ़िल्टर और क्रम
              </h2>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                aria-label="बंद करें"
                className="rounded-full p-1.5 hover:bg-stone-200/70 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {years.length > 0 && (
              <div>
                <label className="block text-xs font-sans font-semibold mb-1.5">वर्ष</label>
                <select
                  value={activeYear}
                  onChange={(e) => {
                    setFilterOpen(false);
                    navigateWithFilters({ year: e.target.value, page: 1 });
                  }}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                >
                  <option value="">सभी वर्ष</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-sans font-semibold mb-1.5">क्रमबद्ध करें</label>
              <select
                value={activeSort}
                onChange={(e) => {
                  setFilterOpen(false);
                  navigateWithFilters({ sort: e.target.value, page: 1 });
                }}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="latest">नवीनतम</option>
                <option value="oldest">सबसे पुराना</option>
                <option value="title">शीर्षक (अ–ज्ञ)</option>
              </select>
            </div>

            {subjects.length > 0 && (
              <div>
                <label className="block text-xs font-sans font-semibold mb-1.5">विषय</label>
                <select
                  value={activeSubject}
                  onChange={(e) => {
                    setFilterOpen(false);
                    navigateWithFilters({ subject: e.target.value, page: 1 });
                  }}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                >
                  <option value="all">सभी विषय</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="flex-1 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-sans font-semibold"
                >
                  फ़िल्टर हटाएँ
                </button>
              )}
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-sans font-semibold text-white"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
