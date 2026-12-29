import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import {
  PUBLICATION_TYPE_LABELS,
  type PublicationType,
} from "@/lib/publications/publicationsCore";
import { getMagazineUrl } from "@/utils/routes";

export interface HomepagePublicationItem {
  id: string;
  source?: "magazine" | "publication";
  slug?: string | null;
  title?: string | null;
  publication_type?: string | null;
  cover_image?: string | null;
  coverImage?: string | null;
  cover_url?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  href?: string | null;
}

function resolveCategoryLabelHi(rawType?: string | null): string {
  const key = (rawType || "magazine").toLowerCase() as PublicationType;
  return PUBLICATION_TYPE_LABELS[key]?.hi || "प्रकाशन";
}

function formatPublicationDateHi(raw?: string | null): string | null {
  if (!raw) return null;
  const ts = Date.parse(raw);
  if (Number.isNaN(ts)) return null;
  try {
    return new Date(ts).toLocaleDateString("hi-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function resolveHref(pub: HomepagePublicationItem): string {
  if (pub.href) return pub.href;
  if (pub.source === "publication" && pub.slug) {
    return `/publications/${encodeURIComponent(pub.slug)}`;
  }
  return getMagazineUrl({ slug: pub.slug || undefined, id: pub.id });
}

export default function HomepagePublicationsSection({
  publications,
}: {
  publications: HomepagePublicationItem[];
}) {
  const items = (publications || []).filter((p) => Boolean(p && p.title)).slice(0, 6);
  if (items.length === 0) return null;

  const gridClass =
    items.length === 1
      ? "grid grid-cols-1 max-w-3xl"
      : items.length === 2
        ? "grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5"
        : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-5";

  return (
    <section
      aria-labelledby="homepage-publications-heading"
      className="w-full py-8 lg:py-10 bg-[#FAF8F3] dark:bg-[#151619] border-t border-stone-200/70 dark:border-[#303238]"
    >
      <div className="max-w-[1400px] mx-auto px-4 md:px-8">
        {/* Compact Section Header */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2
            id="homepage-publications-heading"
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 dark:text-[#F5F5F5] leading-tight"
          >
            प्रकाशन
          </h2>
          <Link
            href="/publications"
            className="inline-flex items-center gap-1 min-h-[44px] text-xs font-sans font-bold text-stone-700 dark:text-[#D4D4D8] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors shrink-0"
          >
            <span>सभी प्रकाशन देखें</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Adaptive Horizontal Editorial Cards */}
        <div className={gridClass}>
          {items.map((pub) => {
            const coverSrc = pub.cover_image || pub.coverImage || pub.cover_url || null;
            const categoryHi = resolveCategoryLabelHi(pub.publication_type);
            const dateHi = formatPublicationDateHi(pub.published_at || pub.created_at);
            const href = resolveHref(pub);
            const isSingle = items.length === 1;

            return (
              <Link
                key={pub.id}
                href={href}
                className="group flex items-stretch gap-4 rounded-2xl border border-stone-200/80 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-3.5 sm:p-4 hover:border-[#F97316]/40 dark:hover:border-[#F97316]/40 transition-colors"
              >
                {/* Cover preserving original aspect ratio */}
                <div
                  className={`relative shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#151619] border border-stone-200/60 dark:border-[#303238] ${
                    isSingle
                      ? "w-[116px] sm:w-[140px] aspect-[3/4]"
                      : "w-[88px] sm:w-[104px] aspect-[3/4]"
                  }`}
                >
                  {coverSrc ? (
                    <Image
                      src={coverSrc}
                      alt={pub.title || "युवाक्षर प्रकाशन"}
                      fill
                      unoptimized
                      loading="lazy"
                      className="object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                      sizes={isSingle ? "(max-width: 640px) 116px, 140px" : "(max-width: 640px) 88px, 104px"}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-500 dark:text-[#A1A1AA] font-serif text-xs px-2 text-center">
                      युवाक्षर
                    </div>
                  )}
                </div>

                {/* Publication Metadata */}
                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-sans">
                      <span className="font-bold text-[#C2410C] dark:text-[#FB923C]">
                        {categoryHi}
                      </span>
                      {dateHi && (
                        <span className="text-stone-600 dark:text-[#A1A1AA] tabular-nums">
                          {dateHi}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`font-serif font-bold text-stone-900 dark:text-[#F5F5F5] leading-snug line-clamp-2 group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors ${
                        isSingle ? "text-lg sm:text-xl" : "text-[15px] sm:text-base"
                      }`}
                    >
                      {pub.title}
                    </h3>
                  </div>

                  <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-sans font-semibold text-stone-700 dark:text-[#D4D4D8] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors">
                    <span>पढ़ें</span>
                    <ChevronRight
                      className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
