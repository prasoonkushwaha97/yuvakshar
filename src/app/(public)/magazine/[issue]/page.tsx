import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { getPublicMagazineEdition } from "@/lib/actions/magazineActions";
import { formatEditionMonthYear, getEditionReaderUrl } from "@/lib/magazine/types";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";

export const dynamic = "force-dynamic";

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
  const page = sp.page ? parseInt(sp.page, 10) : 1;
  const quote = (sp.q || "").trim().slice(0, 260);
  const canonicalUrl = `${CANONICAL_SITE_URL}/magazine/${encodeURIComponent(edition.slug || edition.id)}`;

  const ogUrl = new URL(`${CANONICAL_SITE_URL}/api/magazine/og`);
  if (quote) {
    ogUrl.searchParams.set("type", "quote");
    ogUrl.searchParams.set("label", label);
    ogUrl.searchParams.set("page", String(Number.isFinite(page) && page >= 1 ? page : 1));
    ogUrl.searchParams.set("q", quote);
  } else {
    ogUrl.searchParams.set("type", "edition");
    ogUrl.searchParams.set("label", label);
  }

  const ogImages =
    quote || !edition.cover_image
      ? [{ url: ogUrl.toString(), width: 1200, height: 630, alt: label }]
      : [{ url: edition.cover_image, alt: label }];

  return {
    title: `${label} | युवाक्षर पत्रिका`,
    description: quote ? `“${quote}” — युवाक्षर पत्रिका (${label})` : `युवाक्षर डिजिटल पत्रिका — ${label}।`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `युवाक्षर पत्रिका · ${label}`,
      description: quote ? `“${quote}”` : `युवाक्षर का ${label} डिजिटल अंक पढ़ें।`,
      url: canonicalUrl,
      images: ogImages,
      type: "article",
    },
  };
}

export default async function MagazineEditionRedirectPage({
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
      <main className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] flex items-center justify-center px-4 pt-20">
        <div className="max-w-md text-center space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-stone-400" strokeWidth={1.5} />
          <h1 className="font-serif font-bold text-xl text-stone-900 dark:text-stone-100">
            यह पत्रिका अंक अभी उपलब्ध नहीं है
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            यह अंक अप्रकाशित किया जा चुका है या इसका लिंक अमान्य है।
          </p>
          <Link
            href="/magazine"
            className="inline-block px-5 py-2.5 rounded-full bg-[#C2410C] text-white text-xs font-semibold"
          >
            पत्रिका पुस्तकालय देखें
          </Link>
        </div>
      </main>
    );
  }

  const parsedPage = sp.page ? parseInt(sp.page, 10) : undefined;
  const target = getEditionReaderUrl(
    edition.slug || edition.id,
    parsedPage && Number.isFinite(parsedPage) && parsedPage > 1 ? parsedPage : undefined
  );
  redirect(target);
}
