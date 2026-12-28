import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, BookOpen, Search, X } from "lucide-react";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";
import { getPublicPublicationsHub } from "@/lib/actions/publicationActions";
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  normalizePublicationCategoryParam,
  type PublicationType,
  type UnifiedPublicationSummary,
} from "@/lib/publications/publicationsCore";

export const revalidate = 60;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; type?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const activeCategory = normalizePublicationCategoryParam(sp.category || sp.type);
  const categoryLabel =
    activeCategory !== "all" ? PUBLICATION_TYPE_LABELS[activeCategory].hi : null;
  return buildSocialMetadata({
    title: categoryLabel ? `${categoryLabel} — युवाक्षर प्रकाशन` : "प्रकाशन — युवाक्षर प्रकाशन",
    description:
      "युवाक्षर प्रकाशन — पत्रिकाएँ, विशेषांक, शोध प्रकाशन, प्रतिवेदन, पुस्तकें, साहित्यिक संग्रह एवं सार्वजनिक दस्तावेज।",
    canonicalPath:
      activeCategory === "all"
        ? "/publications"
        : `/publications?category=${encodeURIComponent(activeCategory)}`,
    imageAlt: categoryLabel ? `युवाक्षर प्रकाशन — ${categoryLabel}` : "युवाक्षर प्रकाशन",
    type: "website",
  });
}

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

function buildPublicationsHref(params: {
  category?: string;
  year?: string;
  subject?: string;
  q?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.category && params.category !== "all") sp.set("category", params.category);
  if (params.year) sp.set("year", params.year);
  if (params.subject && params.subject !== "all") sp.set("subject", params.subject);
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/publications?${qs}` : "/publications";
}

function PublicationCard({
  item,
  priority = false,
}: {
  item: UnifiedPublicationSummary;
  priority?: boolean;
}) {
  const targetHref = item.source === "magazine" && item.readHref ? item.readHref : item.href;
  const formattedDate = formatHindiDate(item.publishedAt);
  const typeLabel = PUBLICATION_TYPE_LABELS[item.publicationType].hi;

  return (
    <article className="group flex flex-col h-full bg-white dark:bg-zinc-900/50 rounded-2xl p-3 sm:p-3.5 border border-stone-200/80 dark:border-zinc-800/70 hover:border-[#f97316]/40 hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
      <Link
        href={targetHref}
        className="relative block w-full aspect-[3/4] mb-3.5 shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200/60 dark:border-zinc-800/60"
      >
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt={item.title}
            fill
            unoptimized
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-contain bg-stone-50 dark:bg-zinc-950/60 group-hover:scale-[1.02] transition-transform duration-500"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#FAF5EA] to-[#EDE3CE] dark:from-stone-900 dark:to-stone-950">
            <span className="font-serif font-bold text-[#c2410c] dark:text-[#fb923c] text-[11px] tracking-[0.2em] mb-2.5">
              युवाक्षर
            </span>
            <BookOpen
              className="w-7 h-7 text-stone-400 dark:text-stone-600 mb-2.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="text-sm font-serif font-bold leading-snug text-stone-800 dark:text-stone-200 line-clamp-3">
              {item.title}
            </span>
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 z-10 bg-white/95 dark:bg-black/85 text-[#c2410c] dark:text-[#fb923c] text-[11px] font-sans font-semibold px-2.5 py-0.5 rounded-full shadow-sm">
          {typeLabel}
        </span>
      </Link>

      <div className="flex-1 flex flex-col px-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-sans text-stone-500 dark:text-stone-400 mb-1.5">
          <span>{PUBLICATION_FORMAT_LABELS[item.format].hi}</span>
          {item.subtitle && (
            <>
              <span aria-hidden="true">•</span>
              <span className="truncate">{item.subtitle}</span>
            </>
          )}
        </div>

        <h2 className="text-base sm:text-[17px] font-serif font-bold leading-[1.45] text-stone-900 dark:text-zinc-100 line-clamp-2 mb-1.5">
          <Link
            href={targetHref}
            className="hover:text-[#c2410c] dark:hover:text-[#fb923c] transition-colors"
          >
            {item.title}
          </Link>
        </h2>

        {item.summary && (
          <p className="text-sm font-serif text-stone-600 dark:text-stone-400 leading-relaxed line-clamp-2 mb-3">
            {item.summary}
          </p>
        )}

        <div className="mt-auto pt-2.5 border-t border-stone-100 dark:border-zinc-800/70 flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
          <span className="font-medium truncate">{item.creditName || "युवाक्षर"}</span>
          {formattedDate && (
            <time dateTime={item.publishedAt || undefined} className="shrink-0">
              {formattedDate}
            </time>
          )}
        </div>
      </div>
    </article>
  );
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

export default async function PublicationsHubPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    type?: string;
    subject?: string;
    year?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const activeCategory = normalizePublicationCategoryParam(sp.category || sp.type);
  const activeYear = sp.year && /^\d{4}$/.test(sp.year) ? sp.year : "";
  const activeSubject = sp.subject || "all";
  const q = (sp.q || "").trim();
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const hub = await getPublicPublicationsHub({
    type: activeCategory,
    year: activeYear || undefined,
    subject: activeSubject,
    q: q || undefined,
    page,
    pageSize: 12,
  });

  const totalPages = Math.max(Math.ceil(hub.total / hub.pageSize), 1);
  const hasActiveFilters =
    activeCategory !== "all" || Boolean(activeYear) || activeSubject !== "all" || Boolean(q);
  const hasSourceError = hub.sourceErrors.magazines || hub.sourceErrors.publications;

  // Show all standard filter categories so users can always browse, ensuring every
  // active/populated type is reachable.
  const filterTypes = FILTER_ORDER.filter((t) => PUBLICATION_TYPES.includes(t));

  return (
    <div className="w-full min-h-[70vh] bg-[#FAFAF9] dark:bg-[#1C1917] text-[#292524] dark:text-[#E7E5E4] transition-colors duration-300">
      <main className="mx-auto max-w-[1400px] px-4 md:px-8 pt-4 pb-8 md:pt-7 md:pb-10">
        {/* Compact Header */}
        <header className="border-b border-stone-200 dark:border-stone-800 pb-3 mb-3.5">
          <h1 className="text-2xl md:text-3xl font-serif font-bold tracking-tight text-stone-900 dark:text-stone-100 leading-tight">
            प्रकाशन
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] md:text-sm font-serif text-stone-600 dark:text-stone-400 leading-snug">
            पत्रिकाएँ, विशेषांक, शोध रिपोर्ट, पुस्तकें और सार्वजनिक दस्तावेज।
          </p>
        </header>

        {/* Source Error Notice */}
        {hasSourceError && (
          <div
            role="alert"
            className="mb-3.5 flex items-start gap-2.5 rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-sm text-amber-900 dark:text-amber-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[13px]">कुछ प्रकाशन अभी लोड नहीं हो सके।</p>
              <p className="text-xs opacity-90">
                कृपया थोड़ी देर बाद पृष्ठ को पुनः लोड करें।
              </p>
            </div>
          </div>
        )}

        {/* Category Filter Pills (Mobile scrollable) */}
        <nav
          aria-label="प्रकाशन श्रेणियाँ"
          className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-none"
        >
          <Link
            href={buildPublicationsHref({ year: activeYear, subject: activeSubject, q })}
            className={`shrink-0 rounded-full px-3.5 py-1 text-[13px] font-sans font-medium transition-colors border ${
              activeCategory === "all"
                ? "bg-[#c2410c] border-[#c2410c] text-white"
                : "bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-stone-300 hover:border-[#c2410c]/50"
            }`}
          >
            सभी
          </Link>
          {filterTypes.map((typeKey) => {
            const isActive = activeCategory === typeKey;
            const label =
              typeKey === "booklet" ? "पुस्तकें / पुस्तिकाएँ" : PUBLICATION_TYPE_LABELS[typeKey].hi;
            return (
              <Link
                key={typeKey}
                href={buildPublicationsHref({
                  category: typeKey,
                  year: activeYear,
                  subject: activeSubject,
                  q,
                })}
                className={`shrink-0 rounded-full px-3.5 py-1 text-[13px] font-sans font-medium transition-colors border ${
                  isActive
                    ? "bg-[#c2410c] border-[#c2410c] text-white"
                    : "bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-stone-300 hover:border-[#c2410c]/50"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Compact Search & Secondary Filters */}
        <form
          method="GET"
          action="/publications"
          className="mb-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 pb-3 border-b border-stone-200 dark:border-stone-800"
        >
          {activeCategory !== "all" && (
            <input type="hidden" name="category" value={activeCategory} />
          )}
          <div className="relative flex-1 min-w-[200px] sm:max-w-md">
            <Search
              className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              placeholder="शीर्षक, विषय या लेखक खोजें..."
              aria-label="प्रकाशन खोजें"
              className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-9 pr-3 py-1.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#c2410c]/30 focus:border-[#c2410c]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hub.years.length > 0 && (
              <select
                key={activeYear}
                name="year"
                defaultValue={activeYear}
                aria-label="वर्ष"
                className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-sm text-stone-900 dark:text-stone-100"
              >
                <option value="">सभी वर्ष</option>
                {hub.years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
            {hub.subjects.length > 0 && (
              <select
                key={activeSubject}
                name="subject"
                defaultValue={activeSubject}
                aria-label="विषय"
                className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-sm text-stone-900 dark:text-stone-100"
              >
                <option value="all">सभी विषय</option>
                {hub.subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className="rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 px-3.5 py-1.5 text-sm font-sans font-semibold hover:opacity-90 transition-opacity"
            >
              खोजें
            </button>
            {hasActiveFilters && (
              <Link
                href="/publications"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-sans font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>फ़िल्टर हटाएँ</span>
              </Link>
            )}
          </div>
        </form>

        {/* Featured (when viewing All with no search/filter) */}
        {!hasActiveFilters && page === 1 && hub.featured.length > 0 && (
          <section className="mb-7" aria-label="प्रमुख प्रकाशन">
            <h2 className="text-lg md:text-xl font-serif font-semibold text-stone-900 dark:text-stone-100 mb-3">
              प्रमुख प्रकाशन
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {hub.featured.map((item) => (
                <PublicationCard key={`featured:${item.id}`} item={item} priority />
              ))}
            </div>
          </section>
        )}

        {/* Result Count */}
        {hub.items.length > 0 && (
          <div className="mb-2.5 flex items-center justify-between text-xs font-sans text-stone-500 dark:text-stone-400">
            <span>
              {activeCategory === "all"
                ? `कुल ${hub.total} प्रकाशित सामग्री`
                : `${PUBLICATION_TYPE_LABELS[activeCategory].hi}: ${hub.total} परिणाम`}
            </span>
          </div>
        )}

        {/* Listing Grid or Compact Empty State */}
        {hub.items.length === 0 ? (
          <div className="py-7 px-4 text-center rounded-xl border border-stone-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40">
            {hub.totalAllPublished === 0 && !hasActiveFilters && !hasSourceError ? (
              <p className="text-sm font-serif font-medium text-stone-700 dark:text-stone-300">
                कोई प्रकाशित सामग्री उपलब्ध नहीं है।
              </p>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <p className="text-sm font-serif font-medium text-stone-700 dark:text-stone-300">
                  {hasSourceError && hub.totalAllPublished === 0
                    ? "प्रकाशन सूची अभी लोड नहीं हो सकी।"
                    : "चयनित फ़िल्टर या खोज के अनुसार कोई प्रकाशित सामग्री नहीं मिली।"}
                </p>
                {hasActiveFilters && (
                  <Link
                    href="/publications"
                    className="inline-flex items-center gap-1 rounded-full bg-[#c2410c] text-white px-4 py-1.5 text-xs font-sans font-semibold hover:opacity-90 transition-opacity"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>फ़िल्टर हटाएँ</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {hub.items.map((item, idx) => (
              <PublicationCard key={item.id} item={item} priority={idx < 2 && page === 1} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <nav
            aria-label="पृष्ठ नेविगेशन"
            className="mt-10 flex items-center justify-center gap-3 text-sm font-sans"
          >
            {page > 1 && (
              <Link
                href={buildPublicationsHref({
                  category: activeCategory,
                  year: activeYear,
                  subject: activeSubject,
                  q,
                  page: page - 1,
                })}
                className="rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                पिछला पृष्ठ
              </Link>
            )}
            <span className="text-stone-500 dark:text-stone-400">
              पृष्ठ {page} / {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={buildPublicationsHref({
                  category: activeCategory,
                  year: activeYear,
                  subject: activeSubject,
                  q,
                  page: page + 1,
                })}
                className="rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-2 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                अगला पृष्ठ
              </Link>
            )}
          </nav>
        )}
      </main>
    </div>
  );
}
