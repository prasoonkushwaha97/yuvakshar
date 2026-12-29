import React from "react";
import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";
import { getPublicPublicationsHub } from "@/lib/actions/publicationActions";
import PublicationsLibraryClient from "@/components/publications/PublicationsLibraryClient";
import {
  PUBLICATION_TYPE_LABELS,
  normalizePublicationCategoryParam,
  normalizePublicationSortParam,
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
      "युवाक्षर प्रकाशन — पत्रिकाएँ, विशेषांक, शोध प्रकाशन, प्रतिवेदन, पुस्तकें, साहित्यिक संग्रह एवं सार्वजनिक दस्तावेज़।",
    canonicalPath:
      activeCategory === "all"
        ? "/publications"
        : `/publications?category=${encodeURIComponent(activeCategory)}`,
    imageAlt: categoryLabel ? `युवाक्षर प्रकाशन — ${categoryLabel}` : "युवाक्षर प्रकाशन",
    type: "website",
  });
}

export default async function PublicationsHubPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    type?: string;
    subject?: string;
    year?: string;
    q?: string;
    sort?: string;
    selected?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const activeCategory = normalizePublicationCategoryParam(sp.category || sp.type);
  const activeYear = sp.year && /^\d{4}$/.test(sp.year) ? sp.year : "";
  const activeSubject = sp.subject || "all";
  const activeSort = normalizePublicationSortParam(sp.sort);
  const q = (sp.q || "").trim();
  const selectedSlug = (sp.selected || "").trim();
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const hub = await getPublicPublicationsHub({
    type: activeCategory,
    year: activeYear || undefined,
    subject: activeSubject,
    q: q || undefined,
    sort: activeSort,
    page,
    pageSize: 12,
  });

  const hasSourceError = hub.sourceErrors.magazines || hub.sourceErrors.publications;

  return (
    <PublicationsLibraryClient
      items={hub.items}
      total={hub.total}
      totalAllPublished={hub.totalAllPublished}
      categoryCounts={hub.categoryCounts}
      years={hub.years}
      subjects={hub.subjects}
      activeCategory={activeCategory}
      activeYear={activeYear}
      activeSubject={activeSubject}
      activeSort={activeSort}
      query={q}
      selectedSlug={selectedSlug}
      page={hub.page}
      pageSize={hub.pageSize}
      hasSourceError={hasSourceError}
    />
  );
}
