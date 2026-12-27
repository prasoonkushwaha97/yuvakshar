"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bookmark, BookOpen, RotateCcw, Search, X } from "lucide-react";
import {
  formatEditionMonthYear,
  getEditionReaderUrl,
  getMonthLabelHi,
  type MagazineBookmarkRow,
  type MagazinePublicEdition,
} from "@/lib/magazine/types";
import {
  clearAllReadingPositions,
  loadLocalBookmarks,
  loadRecentReadingPositions,
  toggleLocalBookmark,
  type RecentReadingEntry,
} from "@/lib/magazine/storage";
import {
  getMagazineBookmarksForUser,
  toggleMagazineBookmarkServer,
} from "@/lib/actions/magazineActions";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";

interface MagazineLibraryClientProps {
  prominent: MagazinePublicEdition | null;
  prominentKind: "featured" | "latest";
  previous: MagazinePublicEdition[];
}

function formatPublishedDateHi(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("hi-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function EditionCover({
  edition,
  priority = false,
  size = "grid",
}: {
  edition: MagazinePublicEdition;
  priority?: boolean;
  size?: "prominent" | "grid" | "compact";
}) {
  const label = formatEditionMonthYear(
    edition.month,
    edition.year,
    edition.title,
    edition.edition_label
  );

  const shadowClass =
    size === "prominent"
      ? "shadow-[0_18px_45px_-16px_rgba(28,25,23,0.34)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.75)]"
      : size === "compact"
      ? "shadow-[0_6px_16px_-8px_rgba(28,25,23,0.22)] dark:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.55)]"
      : "shadow-[0_10px_28px_-12px_rgba(28,25,23,0.24)] dark:shadow-[0_12px_32px_-12px_rgba(0,0,0,0.62)]";

  return (
    <div
      className={`relative w-full aspect-[3/4] overflow-hidden rounded-[3px] bg-[#EFE9DD] dark:bg-stone-900 border border-[#E5DEC9] dark:border-stone-800/90 ${shadowClass}`}
    >
      {edition.cover_image ? (
        <Image
          src={edition.cover_image}
          alt={`युवाक्षर पत्रिका ${label}`}
          fill
          priority={priority}
          sizes={
            size === "prominent"
              ? "(max-width: 768px) 78vw, 340px"
              : size === "compact"
              ? "88px"
              : "(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 230px"
          }
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#FAF5EA] to-[#EDE3CE] dark:from-stone-900 dark:to-stone-950">
          <span className="font-serif font-bold text-[#C2410C] text-[11px] tracking-[0.2em] mb-3">
            युवाक्षर
          </span>
          <BookOpen
            className="w-8 h-8 text-[#9A8F7C] dark:text-stone-600 mb-3"
            strokeWidth={1.5}
          />
          <span className="font-serif font-semibold text-stone-800 dark:text-stone-200 text-sm leading-snug">
            {label}
          </span>
        </div>
      )}
      {/* Subtle printed book spine sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/15 via-white/10 to-transparent"
      />
    </div>
  );
}

export default function MagazineLibraryClient({
  prominent,
  prominentKind,
  previous,
}: MagazineLibraryClientProps) {
  const { currentUser } = useCms();
  const [recentPositions, setRecentPositions] = useState<RecentReadingEntry[]>([]);
  const [serverBookmarks, setServerBookmarks] = useState<MagazineBookmarkRow[]>([]);
  const [guestBookmarkIds, setGuestBookmarkIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [savingBookmarkId, setSavingBookmarkId] = useState<string | null>(null);

  const allEditions = useMemo(() => {
    return prominent ? [prominent, ...previous] : previous;
  }, [prominent, previous]);

  const editionMap = useMemo(() => {
    const map = new Map<string, MagazinePublicEdition>();
    for (const e of allEditions) map.set(e.id, e);
    return map;
  }, [allEditions]);

  // Load device-local Continue Reading history & guest bookmarks after mount (hydration-safe)
  useEffect(() => {
    setRecentPositions(loadRecentReadingPositions(6));
    const local = loadLocalBookmarks();
    setGuestBookmarkIds(Array.from(new Set(local.map((b) => b.issueId))));
  }, []);

  // Load authenticated bookmarks cleanly on the client so /magazine stays ISR-cached
  useEffect(() => {
    if (!currentUser) {
      setServerBookmarks([]);
      return;
    }
    let cancelled = false;
    getMagazineBookmarksForUser()
      .then((rows) => {
        if (!cancelled) setServerBookmarks(rows || []);
      })
      .catch(() => {
        if (!cancelled) setServerBookmarks([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const bookmarkedIssueIds = useMemo(() => {
    if (currentUser) {
      return new Set(serverBookmarks.map((b) => b.issue_id));
    }
    return new Set(guestBookmarkIds);
  }, [currentUser, serverBookmarks, guestBookmarkIds]);

  const continueReadingItems = useMemo(() => {
    return recentPositions
      .map((entry) => {
        const edition = editionMap.get(entry.issueId);
        if (!edition) return null;
        const total = entry.totalPages || edition.page_count || null;
        const clampedPage = total ? Math.min(total, Math.max(1, entry.page)) : Math.max(1, entry.page);
        const pct = total ? Math.min(100, Math.round((clampedPage / total) * 100)) : null;
        return { edition, page: clampedPage, totalPages: total, pct };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && (x.page > 1 || x.totalPages === null));
  }, [recentPositions, editionMap]);

  const bookmarkedEditions = useMemo(() => {
    const items: Array<{ edition: MagazinePublicEdition; page: number | null }> = [];
    const seen = new Set<string>();

    if (currentUser) {
      for (const row of serverBookmarks) {
        if (seen.has(row.issue_id)) continue;
        const ed = editionMap.get(row.issue_id);
        if (!ed) continue;
        seen.add(row.issue_id);
        items.push({ edition: ed, page: row.page_number });
      }
    } else {
      for (const id of guestBookmarkIds) {
        if (seen.has(id)) continue;
        const ed = editionMap.get(id);
        if (!ed) continue;
        seen.add(id);
        items.push({ edition: ed, page: null });
      }
    }
    return items;
  }, [currentUser, serverBookmarks, guestBookmarkIds, editionMap]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const ed of allEditions) {
      if (ed.year && ed.year >= 2000) years.add(ed.year);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [allEditions]);

  const availableMonths = useMemo(() => {
    const months = new Set<number>();
    for (const ed of allEditions) {
      if (ed.month && ed.month >= 1 && ed.month <= 12) {
        if (selectedYear === "all" || String(ed.year) === selectedYear) {
          months.add(ed.month);
        }
      }
    }
    return Array.from(months).sort((a, b) => a - b);
  }, [allEditions, selectedYear]);

  const hasFiltersActive =
    searchQuery.trim().length > 0 || selectedYear !== "all" || selectedMonth !== "all";

  const filteredArchive = useMemo(() => {
    const source = hasFiltersActive ? allEditions : previous;
    const q = searchQuery.trim().toLowerCase();

    return source.filter((ed) => {
      if (selectedYear !== "all" && String(ed.year || "") !== selectedYear) return false;
      if (selectedMonth !== "all" && String(ed.month || "") !== selectedMonth) return false;
      if (!q) return true;
      const label = formatEditionMonthYear(ed.month, ed.year, ed.title, ed.edition_label).toLowerCase();
      const title = (ed.title || "").toLowerCase();
      const note = (ed.editorial_note || "").toLowerCase();
      return label.includes(q) || title.includes(q) || note.includes(q);
    });
  }, [allEditions, previous, hasFiltersActive, searchQuery, selectedYear, selectedMonth]);

  const prominentLabel = prominent
    ? formatEditionMonthYear(prominent.month, prominent.year, prominent.title, prominent.edition_label)
    : "";
  const prominentSavedPos = prominent
    ? recentPositions.find((r) => r.issueId === prominent.id && r.page > 1)
    : null;
  const prominentBookmarked = prominent ? bookmarkedIssueIds.has(prominent.id) : false;

  const handleToggleIssueBookmark = async (issueId: string) => {
    setSavingBookmarkId(issueId);
    try {
      if (currentUser) {
        const res = await toggleMagazineBookmarkServer(issueId, null);
        setServerBookmarks((prev) => {
          if (!res.saved) return prev.filter((b) => !(b.issue_id === issueId && b.page_number === null));
          return [
            { id: `tmp-${Date.now()}`, issue_id: issueId, page_number: null, created_at: new Date().toISOString() },
            ...prev,
          ];
        });
        toast.success(res.saved ? "अंक बुकमार्क में सहेजा गया।" : "अंक बुकमार्क से हटाया गया।");
      } else {
        const res = toggleLocalBookmark(issueId, null);
        setGuestBookmarkIds(Array.from(new Set(res.items.map((b) => b.issueId))));
        toast.success(res.saved ? "इस डिवाइस पर सहेजा गया।" : "बुकमार्क हटाया गया।");
      }
    } catch {
      toast.error("बुकमार्क सहेजने में समस्या आई।");
    } finally {
      setSavingBookmarkId(null);
    }
  };

  const handleClearHistory = () => {
    clearAllReadingPositions();
    setRecentPositions([]);
    toast.success("पठन इतिहास हटा दिया गया।");
  };

  const showFilterBar = allEditions.length > 2 || hasFiltersActive;

  return (
    <main className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] text-[#1C1917] dark:text-stone-100 pt-20 sm:pt-24 pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Quiet Editorial Header */}
        <header className="mb-10 sm:mb-12 pb-5 border-b border-[#E7E0D2] dark:border-stone-800/80 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#C2410C] mb-1.5">
              डिजिटल संस्करण
            </p>
            <h1 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#1C1917] dark:text-stone-50">
              पत्रिका
            </h1>
            <p className="mt-1.5 text-sm text-[#57534E] dark:text-stone-400">
              युवाक्षर की मासिक डिजिटल साहित्यिक पत्रिका — निःशुल्क ऑनलाइन पढ़ें।
            </p>
          </div>
          {allEditions.length > 0 && (
            <p className="text-xs text-[#78716C] dark:text-stone-400 tabular-nums shrink-0">
              {allEditions.length} प्रकाशित अंक
            </p>
          )}
        </header>

        {!prominent ? (
          <div className="py-24 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-[#B5A996] dark:text-stone-600 mb-3" strokeWidth={1.5} />
            <p className="font-serif text-base text-stone-600 dark:text-stone-400">
              अभी कोई प्रकाशित पत्रिका अंक उपलब्ध नहीं है।
            </p>
          </div>
        ) : (
          <div className="space-y-14 sm:space-y-16">
            {/* Section 1: Featured / Latest Issue Hero */}
            {!hasFiltersActive && (
              <section
                aria-labelledby="prominent-edition-heading"
                className="grid grid-cols-1 md:grid-cols-[290px_1fr] lg:grid-cols-[320px_1fr] gap-8 lg:gap-12 items-center"
              >
                <Link
                  href={getEditionReaderUrl(prominent.slug || prominent.id)}
                  className="group block max-w-[280px] sm:max-w-[320px] mx-auto md:mx-0 w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-[3px]"
                  aria-label={`युवाक्षर पत्रिका ${prominentLabel} पढ़ें`}
                >
                  <EditionCover edition={prominent} priority size="prominent" />
                </Link>

                <div className="max-w-xl mx-auto md:mx-0 text-center md:text-left">
                  <p
                    id="prominent-edition-heading"
                    className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#C2410C] mb-3"
                  >
                    {prominentKind === "featured" ? "विशेष अंक" : "नवीनतम अंक"}
                  </p>

                  <h2 className="font-serif font-bold text-2xl sm:text-3xl leading-snug text-[#1C1917] dark:text-stone-50">
                    {prominentLabel}
                  </h2>

                  {prominent.title && prominent.title.trim() !== prominentLabel && (
                    <p className="mt-1.5 font-serif text-base text-[#44403C] dark:text-stone-300">
                      {prominent.title}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-xs text-[#78716C] dark:text-stone-400">
                    {prominent.published_at && (
                      <span>{formatPublishedDateHi(prominent.published_at)}</span>
                    )}
                    {prominent.page_count && prominent.page_count > 0 && (
                      <span className="tabular-nums">{prominent.page_count} पृष्ठ</span>
                    )}
                  </div>

                  {prominent.editorial_note && prominent.editorial_note.trim() && (
                    <p className="mt-5 font-serif text-[15px] leading-relaxed text-[#44403C] dark:text-stone-300 line-clamp-4">
                      {prominent.editorial_note.trim()}
                    </p>
                  )}

                  <div className="mt-7 flex flex-wrap items-center justify-center md:justify-start gap-3">
                    <Link
                      href={getEditionReaderUrl(
                        prominent.slug || prominent.id,
                        prominentSavedPos ? prominentSavedPos.page : undefined
                      )}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#1C1917] hover:bg-[#C2410C] dark:bg-stone-100 dark:text-[#0B0F17] dark:hover:bg-[#EA580C] dark:hover:text-white text-[#FAF7F2] text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] dark:focus-visible:ring-offset-[#0B0F17]"
                    >
                      <BookOpen className="w-4 h-4" strokeWidth={1.8} />
                      <span>
                        {prominentSavedPos
                          ? `जारी रखें (पृष्ठ ${prominentSavedPos.page})`
                          : "पत्रिका पढ़ें"}
                      </span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleIssueBookmark(prominent.id)}
                      disabled={savingBookmarkId === prominent.id}
                      aria-pressed={prominentBookmarked}
                      aria-label={prominentBookmarked ? "बुकमार्क हटाएं" : "बुकमार्क करें"}
                      className="inline-flex items-center justify-center p-3 rounded-full border border-[#DDD4C4] dark:border-stone-700 text-[#57534E] dark:text-stone-300 hover:border-[#C2410C] hover:text-[#C2410C] transition-colors cursor-pointer disabled:opacity-50"
                      title={prominentBookmarked ? "बुकमार्क हटाएं" : "अंक सहेजें"}
                    >
                      <Bookmark
                        className="w-4 h-4"
                        strokeWidth={1.8}
                        fill={prominentBookmarked ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Section 2: Continue Reading (Only shown when local history exists) */}
            {!hasFiltersActive && continueReadingItems.length > 0 && (
              <section aria-labelledby="continue-reading-heading">
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E7E0D2] dark:border-stone-800">
                  <h2
                    id="continue-reading-heading"
                    className="text-xs font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-stone-400"
                  >
                    पढ़ना जारी रखें
                  </h2>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-1 text-[11px] text-[#78716C] hover:text-[#C2410C] dark:text-stone-400 dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    इतिहास हटाएं
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {continueReadingItems.slice(0, 3).map(({ edition, page, totalPages, pct }) => {
                    const label = formatEditionMonthYear(
                      edition.month,
                      edition.year,
                      edition.title,
                      edition.edition_label
                    );
                    return (
                      <Link
                        key={edition.id}
                        href={getEditionReaderUrl(edition.slug || edition.id, page)}
                        className="group flex items-center gap-4 p-3 rounded-lg border border-[#E7E0D2] dark:border-stone-800 bg-white/70 dark:bg-stone-900/50 hover:border-[#C2410C]/45 transition-colors"
                      >
                        <div className="w-14 shrink-0">
                          <EditionCover edition={edition} size="compact" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-serif font-semibold text-sm text-[#1C1917] dark:text-stone-100 truncate group-hover:text-[#C2410C] transition-colors">
                            {label}
                          </p>
                          <p className="mt-0.5 text-xs text-[#78716C] dark:text-stone-400 tabular-nums">
                            पृष्ठ {page}
                            {totalPages ? ` / ${totalPages}` : ""}
                          </p>
                          {pct !== null && (
                            <div className="mt-2 h-1 w-full rounded-full bg-[#E7E0D2] dark:bg-stone-800 overflow-hidden">
                              <div
                                className="h-full bg-[#C2410C] rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 3: Bookmarked Issues (Authenticated / Local) */}
            {!hasFiltersActive && bookmarkedEditions.length > 0 && (
              <section aria-labelledby="bookmarked-editions-heading">
                <h2
                  id="bookmarked-editions-heading"
                  className="text-xs font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-stone-400 mb-4 pb-2 border-b border-[#E7E0D2] dark:border-stone-800"
                >
                  सहेजे गए अंक
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6">
                  {bookmarkedEditions.slice(0, 4).map(({ edition, page }) => {
                    const label = formatEditionMonthYear(
                      edition.month,
                      edition.year,
                      edition.title,
                      edition.edition_label
                    );
                    return (
                      <Link
                        key={`bm-${edition.id}`}
                        href={getEditionReaderUrl(edition.slug || edition.id, page || undefined)}
                        className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-[3px]"
                      >
                        <EditionCover edition={edition} size="grid" />
                        <p className="mt-2.5 font-serif font-medium text-sm text-[#1C1917] dark:text-stone-100 group-hover:text-[#C2410C] transition-colors leading-snug">
                          {label}
                        </p>
                        {page && page > 1 && (
                          <p className="mt-0.5 text-[11px] text-[#78716C] dark:text-stone-400 tabular-nums">
                            पृष्ठ {page}
                          </p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Section 4: Archive / Search & Filter */}
            {(previous.length > 0 || showFilterBar) && (
              <section aria-labelledby="previous-editions-heading">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-3 border-b border-[#E7E0D2] dark:border-stone-800">
                  <h2
                    id="previous-editions-heading"
                    className="text-xs font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-stone-400"
                  >
                    {hasFiltersActive ? "खोज परिणाम" : "पिछले अंक"}
                  </h2>

                  {showFilterBar && (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 sm:flex-none">
                        <Search
                          className="w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.8}
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="अंक खोजें..."
                          aria-label="पत्रिका अंक खोजें"
                          className="w-full sm:w-48 pl-8 pr-7 py-1.5 rounded-full border border-[#DDD4C4] dark:border-stone-700 bg-white/80 dark:bg-stone-900 text-xs text-[#1C1917] dark:text-stone-100 placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="खोज साफ़ करें"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] dark:hover:text-stone-100 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {availableYears.length > 1 && (
                        <select
                          value={selectedYear}
                          onChange={(e) => {
                            setSelectedYear(e.target.value);
                            setSelectedMonth("all");
                          }}
                          aria-label="वर्ष चुनें"
                          className="px-3 py-1.5 rounded-full border border-[#DDD4C4] dark:border-stone-700 bg-white/80 dark:bg-stone-900 text-xs text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                        >
                          <option value="all">सभी वर्ष</option>
                          {availableYears.map((yr) => (
                            <option key={yr} value={String(yr)}>
                              {yr}
                            </option>
                          ))}
                        </select>
                      )}

                      {availableMonths.length > 1 && (
                        <select
                          value={selectedMonth}
                          onChange={(e) => setSelectedMonth(e.target.value)}
                          aria-label="माह चुनें"
                          className="px-3 py-1.5 rounded-full border border-[#DDD4C4] dark:border-stone-700 bg-white/80 dark:bg-stone-900 text-xs text-[#1C1917] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                        >
                          <option value="all">सभी माह</option>
                          {availableMonths.map((mo) => (
                            <option key={mo} value={String(mo)}>
                              {getMonthLabelHi(mo)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                {filteredArchive.length === 0 ? (
                  <div className="py-14 text-center">
                    <p className="text-sm text-[#78716C] dark:text-stone-400">
                      आपकी खोज से मेल खाने वाला कोई अंक नहीं मिला।
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedYear("all");
                        setSelectedMonth("all");
                      }}
                      className="mt-3 text-xs font-medium text-[#C2410C] hover:underline cursor-pointer"
                    >
                      फ़िल्टर हटाएं
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
                    {filteredArchive.map((edition) => {
                      const label = formatEditionMonthYear(
                        edition.month,
                        edition.year,
                        edition.title,
                        edition.edition_label
                      );
                      return (
                        <Link
                          key={edition.id}
                          href={getEditionReaderUrl(edition.slug || edition.id)}
                          className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-[3px]"
                          aria-label={`युवाक्षर पत्रिका ${label} पढ़ें`}
                        >
                          <EditionCover edition={edition} size="grid" />
                          <p className="mt-2.5 font-serif font-medium text-sm sm:text-[15px] text-[#1C1917] dark:text-stone-100 group-hover:text-[#C2410C] transition-colors leading-snug">
                            {label}
                          </p>
                          {edition.page_count && edition.page_count > 0 && (
                            <p className="mt-0.5 text-[11px] text-[#78716C] dark:text-stone-400 tabular-nums">
                              {edition.page_count} पृष्ठ
                            </p>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
