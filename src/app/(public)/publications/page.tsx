import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";
import { getPublicPublicationsHub } from "@/lib/actions/publicationActions";
import {
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_TYPES,
  PUBLICATION_TYPE_LABELS,
  type PublicationType,
} from "@/lib/publications/publicationsCore";

export const revalidate = 60;

export function generateMetadata(): Metadata {
  return buildSocialMetadata({
    title: "प्रकाशन — युवाक्षर प्रकाशन",
    description:
      "युवाक्षर प्रकाशन — पत्रिकाएँ, विशेषांक, विशेष स्टोरी, शोध प्रकाशन, प्रतिवेदन, दस्तावेज, साहित्यिक संग्रह एवं पुस्तिकाएँ।",
    canonicalPath: "/publications",
    imageAlt: "युवाक्षर प्रकाशन",
    type: "website",
  });
}

function formatHindiDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("hi-IN", { year: "numeric", month: "long", day: "numeric" });
}

export default async function PublicationsHubPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; subject?: string; year?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const activeType = sp.type && PUBLICATION_TYPES.includes(sp.type as PublicationType) ? sp.type : "all";
  const activeYear = sp.year && /^\d{4}$/.test(sp.year) ? sp.year : "";
  const activeSubject = sp.subject || "all";
  const q = sp.q || "";
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const hub = await getPublicPublicationsHub({
    type: activeType,
    year: activeYear || undefined,
    subject: activeSubject,
    q: q || undefined,
    page,
    pageSize: 12,
  });

  const totalPages = Math.max(Math.ceil(hub.total / hub.pageSize), 1);

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 md:py-14 font-serif">
      {/* Header */}
      <header className="border-b border-stone-200 dark:border-stone-800 pb-8 mb-8 space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#c2410c] dark:text-[#fb923c]">
          युवाक्षर प्रकाशन
        </p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              प्रकाशन
            </h1>
            <p className="mt-2 max-w-2xl text-sm md:text-base text-stone-600 dark:text-stone-400 leading-relaxed">
              पत्रिकाएँ, विशेषांक, शोध प्रतिवेदन, विस्तृत पत्रकारिता प्रस्तुतियाँ, साहित्यिक संग्रह, पुस्तिकाएँ एवं सार्वजनिक दस्तावेज।
            </p>
          </div>
          <Link
            href="/magazine"
            className="text-sm text-[#c2410c] dark:text-[#fb923c] underline underline-offset-4 hover:opacity-80"
          >
            पत्रिका संग्रह देखें
          </Link>
        </div>
      </header>

      {/* Featured (only when real featured items exist and no search filter active) */}
      {activeType === "all" && !q && !activeYear && hub.featured.length > 0 && (
        <section className="mb-12" aria-label="प्रमुख प्रकाशन">
          <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-5">
            प्रमुख प्रकाशन
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {hub.featured.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="group block border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950/60 overflow-hidden hover:border-stone-400 dark:hover:border-stone-600 transition-colors"
              >
                <div className="aspect-[3/4] bg-stone-100 dark:bg-stone-900 overflow-hidden">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center p-6 text-center text-stone-500 dark:text-stone-400">
                      <span className="text-lg font-bold leading-snug">{item.title}</span>
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <p className="text-[11px] font-medium text-[#c2410c] dark:text-[#fb923c]">
                    {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                  </p>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2">
                    {item.title}
                  </h3>
                  {item.publishedAt && (
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {formatHindiDate(item.publishedAt)}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Filters */}
      <form
        method="GET"
        action="/publications"
        className="mb-8 flex flex-wrap items-center gap-3 border-b border-stone-200 dark:border-stone-800 pb-6"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="शीर्षक, विषय या लेखक खोजें..."
          className="flex-1 min-w-[200px] max-w-sm border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100"
        />
        <select
          name="type"
          defaultValue={activeType}
          aria-label="प्रकाशन प्रकार"
          className="border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
        >
          <option value="all">सभी प्रकार</option>
          {PUBLICATION_TYPES.map((t) => (
            <option key={t} value={t}>
              {PUBLICATION_TYPE_LABELS[t].hi}
            </option>
          ))}
        </select>
        {hub.years.length > 0 && (
          <select
            name="year"
            defaultValue={activeYear}
            aria-label="वर्ष"
            className="border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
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
            name="subject"
            defaultValue={activeSubject}
            aria-label="विषय"
            className="border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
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
          className="bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 px-4 py-2 text-sm font-semibold hover:opacity-90"
        >
          खोजें
        </button>
        {(activeType !== "all" || activeYear || activeSubject !== "all" || q) && (
          <Link
            href="/publications"
            className="text-xs text-stone-500 underline hover:text-stone-800 dark:hover:text-stone-200"
          >
            फ़िल्टर हटाएँ
          </Link>
        )}
      </form>

      {/* Listing Grid */}
      {hub.items.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-400">
          <p className="text-base font-medium">चयनित मानदंड के अनुसार कोई प्रकाशित सामग्री उपलब्ध नहीं है।</p>
          <p className="text-sm mt-2">
            सभी उपलब्ध मासिक अंक{" "}
            <Link href="/magazine" className="text-[#c2410c] underline">
              पत्रिका पृष्ठ
            </Link>{" "}
            पर देखे जा सकते हैं।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {hub.items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col border-b border-stone-200 dark:border-stone-800 pb-6"
            >
              <Link href={item.href} className="block aspect-[3/4] bg-stone-100 dark:bg-stone-900 overflow-hidden mb-4">
                {item.coverUrl ? (
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    className="h-full w-full object-cover hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center p-6 text-center text-stone-500 dark:text-stone-400">
                    <span className="text-base font-bold leading-snug">{item.title}</span>
                  </div>
                )}
              </Link>
              <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 mb-1.5">
                <span className="text-[#c2410c] dark:text-[#fb923c] font-semibold">
                  {PUBLICATION_TYPE_LABELS[item.publicationType].hi}
                </span>
                <span>•</span>
                <span>{PUBLICATION_FORMAT_LABELS[item.format].hi}</span>
              </div>
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100 leading-snug">
                <Link href={item.href} className="hover:text-[#c2410c] dark:hover:text-[#fb923c]">
                  {item.title}
                </Link>
              </h2>
              {item.summary && (
                <p className="mt-2 text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                  {item.summary}
                </p>
              )}
              <div className="mt-auto pt-3 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>{item.creditName || "युवाक्षर"}</span>
                {item.publishedAt && <span>{formatHindiDate(item.publishedAt)}</span>}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav aria-label="पृष्ठ नेविगेशन" className="mt-10 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link
              href={`/publications?page=${page - 1}${activeType !== "all" ? `&type=${activeType}` : ""}${activeYear ? `&year=${activeYear}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className="border border-stone-300 dark:border-stone-700 px-4 py-2 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              पिछला पृष्ठ
            </Link>
          )}
          <span className="text-stone-500">
            पृष्ठ {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/publications?page=${page + 1}${activeType !== "all" ? `&type=${activeType}` : ""}${activeYear ? `&year=${activeYear}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className="border border-stone-300 dark:border-stone-700 px-4 py-2 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              अगला पृष्ठ
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
