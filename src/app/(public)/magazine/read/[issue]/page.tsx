import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getPublicMagazineEdition } from "@/lib/actions/magazineActions";
import { formatEditionMonthYear } from "@/lib/magazine/types";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";
import MagazinePdfReader from "@/components/magazine/MagazinePdfReader";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ issue: string }>;
}): Promise<Metadata> {
  const { issue } = await params;
  const edition = await getPublicMagazineEdition(issue);

  if (!edition) {
    return {
      title: "पत्रिका अंक उपलब्ध नहीं | युवाक्षर",
      robots: { index: false, follow: false },
    };
  }

  const label = formatEditionMonthYear(
    edition.month,
    edition.year,
    edition.title,
    edition.edition_label
  );
  // Canonical points to the clean edition URL so ?page= or ?mode= params never create duplicate indexed pages
  const canonicalUrl = `${CANONICAL_SITE_URL}/magazine/${encodeURIComponent(edition.slug || edition.id)}`;

  return {
    title: `${label} | युवाक्षर पत्रिका`,
    description: edition.editorial_note?.trim().slice(0, 160) || `युवाक्षर डिजिटल पत्रिका — ${label} निःशुल्क ऑनलाइन पढ़ें।`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `युवाक्षर पत्रिका · ${label}`,
      description: `युवाक्षर का ${label} डिजिटल अंक निःशुल्क पढ़ें।`,
      url: canonicalUrl,
      images: edition.cover_image ? [{ url: edition.cover_image, alt: label }] : undefined,
      type: "article",
    },
  };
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
