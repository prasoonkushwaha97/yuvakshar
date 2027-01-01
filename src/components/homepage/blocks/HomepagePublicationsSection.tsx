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
  subtitle?: string | null;
  summary?: string | null;
  editorial_note?: string | null;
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

function resolveDescription(pub: HomepagePublicationItem): string | null {
  const raw = pub.summary || pub.editorial_note || pub.subtitle || "";
  const clean = typeof raw === "string" ? raw.trim() : "";
  return clean.length > 0 ? clean : null;
}

export default function HomepagePublicationsSection({
  publications,
  title,
  subtitle,
}: {
  publications: HomepagePublicationItem[];
  title?: string;
  subtitle?: string;
}) {
  const items = (publications || []).filter((p) => Boolean(p && p.title)).slice(0, 6);
  if (items.length === 0) return null;

  const gridClass =
    items.length === 1
      ? "grid grid-cols-1 max-w-2xl"
      : items.length === 2
        ? "grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:gap-4"
        : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 lg:gap-4";

  return (
    <section
      aria-labelledby="homepage-publications-heading"
      className="w-full py-6 lg:py-8 bg-[#FAF8F3] dark:bg-[#151619] border-t border-stone-200/70 dark:border-[#303238]"
    >
      <div className="max-w-[1400px] mx-auto px-4 md:px-8">
        {/* Compact Section Header */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2
            id="homepage-publications-heading"
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 dark:text-[#F5F5F5] leading-tight"
          >
            {title || "प्रकाशन"}
          </h2>
          <Link
            href="/publications"
            className="inline-flex items-center gap-1 min-h-[44px] text-xs font-sans font-bold text-stone-700 dark:text-[#D4D4D8] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors shrink-0"
          >
            <span>सभी प्रकाशन देखें</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {subtitle && (
          <p className="-mt-2 mb-4 text-sm font-serif text-stone-600 dark:text-[#A1A1AA]">{subtitle}</p>
        )}

        {/* Adaptive Compact Horizontal Editorial Cards */}
        <div className={gridClass}>
          {items.map((pub) => {
            const coverSrc = pub.cover_image || pub.coverImage || pub.cover_url || null;
            const categoryHi = resolveCategoryLabelHi(pub.publication_type);
            const dateHi = formatPublicationDateHi(pub.published_at || pub.created_at);
            const description = resolveDescription(pub);
            const href = resolveHref(pub);
            const isSingle = items.length === 1;

            return (
              <Link
                key={pub.id}
                href={href}
                className="group flex items-start gap-3.5 rounded-xl border border-stone-200/80 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-3 sm:p-3.5 hover:border-[#F97316]/50 dark:hover:border-[#F97316]/50 transition-colors"
              >
                {/* Cover preserving original aspect ratio without cropping or distortion */}
                <div
                  className={`relative shrink-0 overflow-hidden rounded-lg bg-stone-100 dark:bg-[#151619] border border-stone-200/60 dark:border-[#303238] ${
                    isSingle
                      ? "w-[96px] sm:w-[116px] aspect-[3/4]"
                      : "w-[76px] sm:w-[88px] aspect-[3/4]"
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
                      sizes={isSingle ? "(max-width: 640px) 96px, 116px" : "(max-width: 640px) 76px, 88px"}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-500 dark:text-[#A1A1AA] font-serif text-[11px] px-1.5 text-center">
                      युवाक्षर
                    </div>
                  )}
                </div>

                {/* Balanced Publication Metadata */}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-sans">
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

                  {description && (
                    <p className="text-xs font-serif text-stone-600 dark:text-[#A1A1AA] leading-relaxed line-clamp-2">
                      {description}
                    </p>
                  )}

                  <span className="pt-1 inline-flex items-center gap-1 text-xs font-sans font-semibold text-stone-700 dark:text-[#D4D4D8] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors">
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
