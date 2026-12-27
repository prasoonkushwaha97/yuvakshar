import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getPublicMagazineEdition } from "@/lib/actions/magazineActions";
import { formatEditionMonthYear } from "@/lib/magazine/types";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";
import MagazinePdfReader from "@/components/magazine/MagazinePdfReader";

export const dynamic = "force-dynamic";

import { buildSocialMetadata } from "@/lib/seo/socialMetadata";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ issue: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}): Promise<Metadata> {
  const { issue } = await params;
  const sp = await searchParams;
  const edition = await getPublicMagazineEdition(issue);

  if (!edition) {
    return buildSocialMetadata({
      title: "पत्रिका अंक उपलब्ध नहीं",
      description: "यह पत्रिका अंक उपलब्ध नहीं है।",
      canonicalPath: `/magazine/${encodeURIComponent(issue)}`,
      noIndex: true,
    });
  }

  const label = formatEditionMonthYear(
    edition.month,
    edition.year,
    edition.title,
    edition.edition_label
  );
  const parsedPage = sp.page ? parseInt(sp.page, 10) : 1;
  const hasPage = Number.isFinite(parsedPage) && parsedPage > 1;
  const title = hasPage
    ? `${label} · पृष्ठ ${parsedPage} — युवाक्षर पत्रिका`
    : `${label} — युवाक्षर पत्रिका`;
  const description =
    edition.editorial_note?.trim() ||
    `युवाक्षर डिजिटल पत्रिका — ${label}${hasPage ? ` (पृष्ठ ${parsedPage})` : ""} निःशुल्क ऑनलाइन पढ़ें।`;

  // Canonical points to the clean edition URL so ?page= or ?mode= params never create duplicate indexed pages
  return buildSocialMetadata({
    title,
    description,
    canonicalPath: `/magazine/${encodeURIComponent(edition.slug || edition.id)}`,
    imageUrl: edition.cover_image || `${CANONICAL_SITE_URL}/api/magazine/og?type=edition&label=${encodeURIComponent(label)}`,
    imageAlt: `युवाक्षर पत्रिका ${label}`,
    imageWidth: edition.cover_image ? 900 : 1200,
    imageHeight: edition.cover_image ? 1200 : 630,
    type: "article",
    publishedTime: edition.published_at || undefined,
  });
}

export default async function MagazineReaderRoute({
  params,
  searchParams,
}: {
  params: Promise<{ issue: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const { issue } = await params;
  const sp = await searchParams;
  const edition = await getPublicMagazineEdition(issue);

  if (!edition) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-stone-400" strokeWidth={1.5} />
          <h1 className="font-serif font-bold text-xl text-stone-900 dark:text-stone-100">
            यह पत्रिका अंक उपलब्ध नहीं है
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            यह अंक अप्रकाशित किया गया हो सकता है या लिंक सही नहीं है।
          </p>
          <Link
            href="/magazine"
            className="inline-block px-5 py-2.5 rounded-full bg-[#C2410C] text-white text-xs font-semibold"
          >
            पत्रिका पुस्तकालय पर लौटें
          </Link>
        </div>
      </main>
    );
  }

  const label = formatEditionMonthYear(
    edition.month,
    edition.year,
    edition.title,
    edition.edition_label
  );

  if (!edition.pdf_public_url) {
    return (
      <main className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] flex items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-stone-400" strokeWidth={1.5} />
          <h1 className="font-serif font-bold text-xl text-stone-900 dark:text-stone-100">
            {label}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            इस अंक की डिजिटल PDF फ़ाइल अभी अपलोड नहीं हुई है। कृपया कुछ समय बाद पुनः जाँचें।
          </p>
          <Link
            href="/magazine"
            className="inline-block px-5 py-2.5 rounded-full bg-[#C2410C] text-white text-xs font-semibold"
          >
            पत्रिका पुस्तकालय पर लौटें
          </Link>
        </div>
      </main>
    );
  }

  const parsedPage = sp.page ? parseInt(sp.page, 10) : null;

  return (
    <MagazinePdfReader
      issueId={edition.id}
      slug={edition.slug}
      title={edition.title}
      month={edition.month}
      year={edition.year}
      editionLabel={edition.edition_label}
      pdfUrl={edition.pdf_public_url}
      pdfRevision={edition.pdf_revision || "v1"}
      coverImage={edition.cover_image}
      editorialNote={edition.editorial_note}
      initialPageParam={parsedPage && Number.isFinite(parsedPage) ? parsedPage : null}
      initialQuoteParam={sp.q || null}
      backHref="/magazine"
    />
  );
}
