"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  List,
  PanelRightClose,
  PanelRightOpen,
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
  getAdaptiveShelfMode,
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

function formatHindiDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("hi-IN", {
    year: "numeric",
    month: "short",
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

function BookCover({
  item,
  priority = false,
  compact = false,
  sizeClass = "w-[126px] sm:w-[138px]",
}: {
  item: UnifiedPublicationSummary;
  priority?: boolean;
  compact?: boolean;
  sizeClass?: string;
}) {
  return (
    <div
      className={`relative aspect-[3/4] overflow-hidden rounded-r-[4px] rounded-l-[2px] bg-[#EFE9DD] dark:bg-zinc-900 border border-stone-300/80 dark:border-zinc-700/80 shadow-[2px_4px_10px_-3px_rgba(28,25,23,0.22)] dark:shadow-[2px_5px_14px_-4px_rgba(0,0,0,0.65)] ${sizeClass}`}
    >
      {item.coverUrl ? (
        <img
          src={item.coverUrl}
          alt={item.title}
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          className="h-full w-full object-contain bg-stone-50 dark:bg-zinc-950"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-2.5 text-center bg-gradient-to-b from-[#FAF5EA] to-[#EDE3CE] dark:from-zinc-800 dark:to-zinc-900">
          {!compact && (
            <span className="font-serif text-[9px] font-bold tracking-[0.18em] text-[#c2410c] dark:text-[#fb923c] mb-1.5">
              युवाक्षर
            </span>
          )}
          <BookOpen
            className={`${compact ? "h-4 w-4" : "h-5 w-5"} text-stone-400 dark:text-zinc-500 mb-1`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          {!compact && (
            <span className="font-serif text-[11px] font-semibold leading-snug text-stone-800 dark:text-zinc-200 line-clamp-3">
              {item.title}
            </span>
          )}
        </div>
      )}
      {/* Subtle book-spine depth (no heavy 3D, no wood texture) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-[6px] bg-gradient-to-r from-black/20 via-white/15 to-transparent"
      />
    </div>
  );
}

function ExplorerContent({
  item,
  continuePage,
  onShare,
  onClose,
}: {
  item: UnifiedPublicationSummary;
  continuePage: number | null;
  onShare: (item: UnifiedPublicationSummary) => void;
  onClose?: () => void;
}) {
  const readUrl = item.readHref || item.href;
  const continueUrl =
    continuePage && continuePage > 1 && item.readHref
      ? `${item.readHref}?page=${continuePage}`
      : null;
  const formattedDate = formatHindiDate(item.publishedAt);
  const typeLabel = PUBLICATION_TYPE_LABELS[item.publicationType].hi;
  const formatLabel = PUBLICATION_FORMAT_LABELS[item.format].hi;

  return (
    <div className="space-y-4">
      {onClose && (
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-2.5">
          <span className="text-xs font-sans font-semibold text-stone-500 dark:text-zinc-400">
            प्रकाशन विवरण
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="rounded-lg p-1.5 text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex gap-4 items-start">
        <BookCover item={item} priority sizeClass="w-[104px] sm:w-[116px] shrink-0" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-sans">
            <span className="font-semibold text-[#c2410c] dark:text-[#fb923c]">
              {typeLabel}
            </span>
            <span aria-hidden="true" className="text-stone-400">
              •
            </span>
            <span className="text-stone-500 dark:text-zinc-400">{formatLabel}</span>
          </div>

          <h2 className="font-serif text-lg font-bold leading-snug text-stone-900 dark:text-zinc-100">
            {item.title}
          </h2>

          {item.subtitle && (
            <p className="font-serif text-xs text-stone-600 dark:text-zinc-400">
              {item.subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Real available metadata only (never invent missing fields) */}
      <dl className="divide-y divide-stone-100 dark:divide-zinc-800 border-y border-stone-200/80 dark:border-zinc-800 text-xs font-sans">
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
        <p className="font-serif text-[13px] leading-relaxed text-stone-700 dark:text-zinc-300">
          {item.summary}
        </p>
      )}

      {/* Primary reading actions */}
      <div className="flex flex-col gap-2 pt-1">
        <Link
          href={readUrl}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#c2410c] px-4 py-2 text-sm font-sans font-semibold text-white transition-colors duration-150 hover:bg-[#9a3412]"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>प्रकाशन पढ़ें</span>
        </Link>

        <div className="flex items-center gap-2">
          {continueUrl && (
            <Link
              href={continueUrl}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800/80 px-3 py-1.5 text-xs font-sans font-semibold text-stone-800 dark:text-zinc-200 hover:border-[#c2410c]/50"
            >
              पृष्ठ {continuePage} से जारी रखें
            </Link>
          )}
          <button
            type="button"
            onClick={() => onShare(item)}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-sans font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>साझा करें</span>
          </button>
        </div>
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
  const [viewMode, setViewMode] = useState<"shelf" | "list">("shelf");
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [readingMap, setReadingMap] = useState<Record<string, number>>({});

  // Sync search box when URL query resets or changes via navigation
  useEffect(() => {
    setSearchInput(query);
  }, [query]);

  // Hydrate Continue Reading positions safely on client (zero SSR mismatch)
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
      // ignore storage access errors
    }
  }, []);

  const initialSelectedId = useMemo(() => {
    if (selectedSlug) {
      const match = items.find((i) => i.slug === selectedSlug || i.id === selectedSlug);
      if (match) return match.id;
    }
    return items[0]?.id || "";
  }, [items, selectedSlug]);

  const [selectedId, setSelectedId] = useState<string>(initialSelectedId);

  useEffect(() => {
    setSelectedId(initialSelectedId);
  }, [initialSelectedId]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) || items[0] || null,
    [items, selectedId]
  );

  const selectPublication = useCallback(
    (item: UnifiedPublicationSummary, openMobile = false) => {
      setSelectedId(item.id);
      if (openMobile) setMobileSheetOpen(true);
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
        window.history.replaceState(null, "", nextUrl);
      }
    },
    [activeCategory, activeYear, activeSubject, query, activeSort, page]
  );

  // Close mobile overlays on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSheetOpen(false);
        setMobileFilterOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleBookKeyDown = (e: React.KeyboardEvent, idx: number, item: UnifiedPublicationSummary) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
      selectPublication(item, isMobile);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = items[Math.min(idx + 1, items.length - 1)];
      if (next) selectPublication(next, false);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const prev = items[Math.max(idx - 1, 0)];
      if (prev) selectPublication(prev, false);
    }
  };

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
    setMobileFilterOpen(false);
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
      // ignore user cancel
    }
  };

  const hasActiveFilters =
    activeCategory !== "all" ||
    Boolean(activeYear) ||
    activeSubject !== "all" ||
    Boolean(query) ||
    activeSort !== "latest";

  const shelfMode = getAdaptiveShelfMode(items.length);
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  const filterCategories = FILTER_ORDER.filter((t) => PUBLICATION_TYPES.includes(t));

  // Chunk items into shelves of 4 on desktop for multi-shelf balance
  const desktopShelves = useMemo(() => {
    const chunks: UnifiedPublicationSummary[][] = [];
    const size = explorerOpen ? 4 : 5;
    for (let i = 0; i < items.length; i += size) {
      chunks.push(items.slice(i, i + size));
    }
    return chunks;
  }, [items, explorerOpen]);

  return (
    <div className="w-full min-h-[70vh] bg-[#FAF8F4] dark:bg-[#141210] text-stone-900 dark:text-zinc-100 transition-colors duration-200">
      <h1 className="sr-only">प्रकाशन</h1>

      <div className="mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 pt-3 pb-10 md:pt-5">
        {/* Source Error Notice */}
        {hasSourceError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            कुछ प्रकाशन अभी लोड नहीं हो सके। कृपया थोड़ी देर बाद पुनः प्रयास करें।
          </div>
        )}

        {/* MOBILE / TABLET (< lg): Compact Category Strip */}
        <nav
          aria-label="प्रकाशन श्रेणियाँ"
          className="lg:hidden mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none"
        >
          <button
            type="button"
            onClick={() => navigateWithFilters({ category: "all", page: 1 })}
            className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-sans font-medium border transition-colors duration-150 ${
              activeCategory === "all"
                ? "bg-[#c2410c] border-[#c2410c] text-white"
                : "bg-white dark:bg-zinc-900 border-stone-300/80 dark:border-zinc-700 text-stone-700 dark:text-zinc-300"
            }`}
          >
            सभी
          </button>
          {filterCategories.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => navigateWithFilters({ category: cat, page: 1 })}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-sans font-medium border transition-colors duration-150 ${
                  active
                    ? "bg-[#c2410c] border-[#c2410c] text-white"
                    : "bg-white dark:bg-zinc-900 border-stone-300/80 dark:border-zinc-700 text-stone-700 dark:text-zinc-300"
                }`}
              >
                {PUBLICATION_TYPE_LABELS[cat].hi}
              </button>
            );
          })}
        </nav>

        {/* ADAPTIVE SINGLE-ITEM MODE: Centered, balanced two-part Bookshelf + Explorer */}
        {shelfMode === "single" && selectedItem && !hasActiveFilters ? (
          <div className="mx-auto max-w-3xl py-6">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 md:p-6">
              <div className="flex flex-col items-center">
                <BookCover item={selectedItem} priority sizeClass="w-[146px]" />
                <div className="mt-2 h-1.5 w-32 rounded-full bg-stone-200/80 dark:bg-zinc-800" />
              </div>
              <ExplorerContent
                item={selectedItem}
                continuePage={readingMap[selectedItem.id] || null}
                onShare={handleShare}
              />
            </div>
          </div>
        ) : (
          /* STANDARD HYBRID THREE-COLUMN DESKTOP / 2-COLUMN MOBILE */
          <div className="flex flex-col lg:flex-row lg:items-start gap-5 lg:gap-7">
            {/* LEFT: Desktop Category Navigation (196px) */}
            <aside
              aria-label="प्रकाशन श्रेणियाँ एवं वर्ष"
              className="hidden lg:block w-[196px] shrink-0 sticky top-20 space-y-5 border-r border-stone-200/80 dark:border-zinc-800 pr-4"
            >
              <div>
                <h2 className="mb-2 text-[11px] font-sans font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                  श्रेणियाँ
                </h2>
                <ul className="space-y-0.5 text-[13px] font-sans">
                  <li>
                    <button
                      type="button"
                      onClick={() => navigateWithFilters({ category: "all", page: 1 })}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors duration-150 ${
                        activeCategory === "all"
                          ? "bg-[#c2410c]/10 font-semibold text-[#c2410c] dark:bg-[#fb923c]/15 dark:text-[#fb923c]"
                          : "text-stone-700 dark:text-zinc-300 hover:bg-stone-200/60 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <span>सभी</span>
                      <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                        {categoryCounts.all || 0}
                      </span>
                    </button>
                  </li>
                  {filterCategories.map((cat) => {
                    const count = categoryCounts[cat] || 0;
                    const active = activeCategory === cat;
                    return (
                      <li key={cat}>
                        <button
                          type="button"
                          onClick={() => navigateWithFilters({ category: cat, page: 1 })}
                          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors duration-150 ${
                            active
                              ? "bg-[#c2410c]/10 font-semibold text-[#c2410c] dark:bg-[#fb923c]/15 dark:text-[#fb923c]"
                              : "text-stone-700 dark:text-zinc-300 hover:bg-stone-200/60 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className="truncate">{PUBLICATION_TYPE_LABELS[cat].hi}</span>
                          {count > 0 && (
                            <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                              {count}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {years.length > 0 && (
                <div>
                  <h2 className="mb-2 text-[11px] font-sans font-bold uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                    वर्ष संग्रह
                  </h2>
                  <ul className="space-y-0.5 text-[13px] font-sans">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigateWithFilters({ year: "", page: 1 })}
                        className={`w-full rounded-md px-2.5 py-1 text-left transition-colors ${
                          !activeYear
                            ? "font-semibold text-[#c2410c] dark:text-[#fb923c]"
                            : "text-stone-600 dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-zinc-800"
                        }`}
                      >
                        सभी वर्ष
                      </button>
                    </li>
                    {years.map((y) => (
                      <li key={y}>
                        <button
                          type="button"
                          onClick={() => navigateWithFilters({ year: y, page: 1 })}
                          className={`w-full rounded-md px-2.5 py-1 text-left transition-colors ${
                            activeYear === y
                              ? "bg-[#c2410c]/10 font-semibold text-[#c2410c] dark:bg-[#fb923c]/15 dark:text-[#fb923c]"
                              : "text-stone-600 dark:text-zinc-400 hover:bg-stone-200/60 dark:hover:bg-zinc-800"
                          }`}
                        >
                          {y}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-sans font-medium text-[#c2410c] dark:text-[#fb923c] hover:underline"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>फ़िल्टर हटाएँ</span>
                </button>
              )}
            </aside>

            {/* CENTER: Discovery Toolbar + Interactive Bookshelf */}
            <section className="flex-1 min-w-0 space-y-4">
              {/* Compact Discovery Toolbar */}
              <div className="flex flex-wrap items-center gap-2 border-b border-stone-200/80 dark:border-zinc-800 pb-3">
                <form
                  onSubmit={handleSearchSubmit}
                  className="relative flex-1 min-w-[180px]"
                >
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="शीर्षक, लेखक या विषय खोजें..."
                    aria-label="प्रकाशन खोजें"
                    className="w-full rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-8 pr-3 py-1.5 text-xs text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/30 focus:border-[#c2410c]"
                  />
                </form>

                {/* Mobile Filter Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(true)}
                  aria-label="फ़िल्टर खोलें"
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-sans font-medium text-stone-700 dark:text-zinc-200"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>फ़िल्टर</span>
                </button>

                {/* Desktop Sort & View Switch */}
                <select
                  value={activeSort}
                  onChange={(e) => navigateWithFilters({ sort: e.target.value, page: 1 })}
                  aria-label="क्रमबद्ध करें"
                  className="hidden sm:block rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-stone-800 dark:text-zinc-200"
                >
                  <option value="latest">नवीनतम</option>
                  <option value="oldest">सबसे पुराना</option>
                  <option value="title">शीर्षक (अ–ज्ञ)</option>
                </select>

                <div
                  role="group"
                  aria-label="दृश्य बदलें"
                  className="hidden sm:inline-flex rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("shelf")}
                    aria-label="बुकशेल्फ दृश्य"
                    aria-pressed={viewMode === "shelf"}
                    className={`rounded p-1 transition-colors ${
                      viewMode === "shelf"
                        ? "bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    aria-label="सूची दृश्य"
                    aria-pressed={viewMode === "list"}
                    className={`rounded p-1 transition-colors ${
                      viewMode === "list"
                        ? "bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-stone-500 hover:text-stone-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>

                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExplorerOpen((v) => !v)}
                    aria-label={explorerOpen ? "विवरण पैनल छिपाएँ" : "विवरण पैनल दिखाएँ"}
                    className="hidden lg:inline-flex items-center gap-1 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
                  >
                    {explorerOpen ? (
                      <PanelRightClose className="h-3.5 w-3.5" />
                    ) : (
                      <PanelRightOpen className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>

              {/* Result count & active clear chip */}
              <div className="flex items-center justify-between text-xs font-sans text-stone-500 dark:text-zinc-400">
                <span>
                  {activeCategory === "all"
                    ? `कुल ${total} प्रकाशित सामग्री`
                    : `${PUBLICATION_TYPE_LABELS[activeCategory].hi}: ${total} परिणाम`}
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1 font-medium text-[#c2410c] dark:text-[#fb923c] hover:underline"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>फ़िल्टर हटाएँ</span>
                  </button>
                )}
              </div>

              {/* Empty State */}
              {items.length === 0 ? (
                <div className="rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 px-4 py-8 text-center">
                  <p className="font-serif text-sm font-medium text-stone-700 dark:text-zinc-300">
                    {totalAllPublished === 0 && !hasActiveFilters && !hasSourceError
                      ? "कोई प्रकाशित सामग्री उपलब्ध नहीं है।"
                      : "चयनित फ़िल्टर या खोज के अनुसार कोई प्रकाशित सामग्री नहीं मिली।"}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#c2410c] px-4 py-1.5 text-xs font-sans font-semibold text-white hover:bg-[#9a3412]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>फ़िल्टर हटाएँ</span>
                    </button>
                  )}
                </div>
              ) : viewMode === "list" ? (
                /* Compact List View */
                <div className="divide-y divide-stone-200/80 dark:divide-zinc-800 border-y border-stone-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 rounded-lg">
                  {items.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectPublication(item, typeof window !== "undefined" && window.innerWidth < 1024)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectPublication(item, typeof window !== "undefined" && window.innerWidth < 1024);
                          }
                        }}
                        className={`flex items-center gap-3 p-3 cursor-pointer transition-colors duration-150 ${
                          isSelected
                            ? "bg-[#c2410c]/5 dark:bg-[#fb923c]/10"
                            : "hover:bg-stone-50 dark:hover:bg-zinc-800/60"
                        }`}
                      >
                        <BookCover item={item} compact sizeClass="w-[42px] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-sans text-[#c2410c] dark:text-[#fb923c] font-semibold">
                            {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                          </div>
                          <div className="font-serif text-sm font-bold text-stone-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-sans text-stone-500 dark:text-zinc-400">
                            {[formatHindiDate(item.publishedAt), item.pageCount ? `${item.pageCount} पृष्ठ` : null]
                              .filter(Boolean)
                              .join(" • ")}
                          </div>
                        </div>
                        <Link
                          href={item.readHref || item.href}
                          onClick={(e) => e.stopPropagation()}
                          className="shrink-0 rounded-md border border-stone-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-sans font-semibold text-stone-800 dark:text-zinc-200 hover:border-[#c2410c]"
                        >
                          पढ़ें
                        </Link>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Interactive Digital Bookshelf View */
                <div className="space-y-6">
                  {/* Mobile 2-column bookshelf */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:hidden">
                    {items.map((item, idx) => {
                      const isSelected = selectedItem?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectPublication(item, true)}
                          onKeyDown={(e) => handleBookKeyDown(e, idx, item)}
                          aria-pressed={isSelected}
                          className="group flex flex-col items-center text-center focus:outline-none"
                        >
                          <div
                            className={`transition-transform duration-150 motion-reduce:transition-none group-hover:-translate-y-1 ${
                              isSelected ? "ring-2 ring-[#c2410c] ring-offset-2 ring-offset-[#FAF8F4] dark:ring-offset-[#141210] rounded-[4px]" : ""
                            }`}
                          >
                            <BookCover item={item} priority={idx < 2} sizeClass="w-[132px] xs:w-[144px]" />
                          </div>
                          <div className="mt-1.5 h-[3px] w-full max-w-[152px] rounded-full bg-stone-300/70 dark:bg-zinc-700/70" />
                          <span className="mt-2 font-serif text-[13px] font-bold leading-snug text-stone-900 dark:text-zinc-100 line-clamp-2">
                            {item.title}
                          </span>
                          <span className="mt-0.5 text-[11px] font-sans text-stone-500 dark:text-zinc-400">
                            {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                            {item.publishedAt ? ` • ${new Date(item.publishedAt).getFullYear()}` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Desktop Bookshelves with minimal shelf ledges */}
                  <div className="hidden lg:block space-y-8">
                    {desktopShelves.map((shelf, sIdx) => (
                      <div key={`shelf-${sIdx}`} className="relative">
                        <div className="flex flex-wrap items-end gap-x-7 gap-y-5 px-2 pb-3">
                          {shelf.map((item, idx) => {
                            const globalIdx = sIdx * (explorerOpen ? 4 : 5) + idx;
                            const isSelected = selectedItem?.id === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => selectPublication(item, false)}
                                onKeyDown={(e) => handleBookKeyDown(e, globalIdx, item)}
                                aria-pressed={isSelected}
                                className="group flex w-[138px] flex-col items-center text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2410c] rounded-md"
                              >
                                <div
                                  className={`transition-all duration-150 motion-reduce:transition-none group-hover:-translate-y-1.5 ${
                                    isSelected
                                      ? "-translate-y-1 ring-2 ring-[#c2410c] ring-offset-2 ring-offset-[#FAF8F4] dark:ring-offset-[#141210] rounded-[4px]"
                                      : ""
                                  }`}
                                >
                                  <BookCover
                                    item={item}
                                    priority={globalIdx < 4}
                                    sizeClass="w-[132px]"
                                  />
                                </div>
                                <span className="mt-2.5 font-serif text-[13px] font-bold leading-snug text-stone-900 dark:text-zinc-100 line-clamp-2 group-hover:text-[#c2410c] dark:group-hover:text-[#fb923c] transition-colors">
                                  {item.title}
                                </span>
                                <span className="mt-0.5 text-[11px] font-sans text-stone-500 dark:text-zinc-400">
                                  {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                                  {item.pageCount ? ` • ${item.pageCount} पृ.` : ""}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {/* Minimal neutral shelf ledge (no fake wood texture) */}
                        <div
                          aria-hidden="true"
                          className="h-[6px] w-full rounded-sm bg-gradient-to-b from-stone-200 to-stone-300/60 dark:from-zinc-800 dark:to-zinc-900 border-t border-stone-300/70 dark:border-zinc-700/70"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <nav
                  aria-label="पृष्ठ नेविगेशन"
                  className="pt-4 flex items-center justify-center gap-3 text-xs font-sans"
                >
                  {page > 1 && (
                    <button
                      type="button"
                      onClick={() => navigateWithFilters({ page: page - 1 })}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 hover:bg-stone-100 dark:hover:bg-zinc-800"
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
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      <span>अगला</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </nav>
              )}
            </section>

            {/* RIGHT: Desktop Collapsible Publication Explorer (340px) */}
            {explorerOpen && selectedItem && (
              <aside
                aria-label="चयनित प्रकाशन विवरण"
                className="hidden lg:block w-[340px] shrink-0 sticky top-20 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 transition-opacity duration-200 motion-reduce:transition-none"
              >
                <ExplorerContent
                  key={selectedItem.id}
                  item={selectedItem}
                  continuePage={readingMap[selectedItem.id] || null}
                  onShare={handleShare}
                />
              </aside>
            )}
          </div>
        )}
      </div>

      {/* MOBILE: Opaque Bottom-Sheet Publication Explorer */}
      {mobileSheetOpen && selectedItem && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedItem.title}
            className="relative z-10 w-full max-h-[85vh] overflow-y-auto rounded-t-2xl border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl transition-transform duration-200 motion-reduce:transition-none"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-300 dark:bg-zinc-700" />
            <ExplorerContent
              key={`mob-${selectedItem.id}`}
              item={selectedItem}
              continuePage={readingMap[selectedItem.id] || null}
              onShare={handleShare}
              onClose={() => setMobileSheetOpen(false)}
            />
          </div>
        </div>
      )}

      {/* MOBILE: Opaque Filter Drawer */}
      {mobileFilterOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end">
          <div
            className="fixed inset-0 bg-black/55"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="प्रकाशन फ़िल्टर"
            className="relative z-10 w-full max-h-[75vh] overflow-y-auto rounded-t-2xl border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-zinc-800 pb-2.5">
              <h2 className="text-sm font-sans font-bold text-stone-900 dark:text-zinc-100">
                फ़िल्टर और क्रम
              </h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="बंद करें"
                className="rounded-lg p-1.5 hover:bg-stone-100 dark:hover:bg-zinc-800"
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
                    setMobileFilterOpen(false);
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
                  setMobileFilterOpen(false);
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
                    setMobileFilterOpen(false);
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
                  className="flex-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-4 py-2 text-xs font-sans font-semibold"
                >
                  फ़िल्टर हटाएँ
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 rounded-lg bg-[#c2410c] px-4 py-2 text-xs font-sans font-semibold text-white"
              >
                लागू करें
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
