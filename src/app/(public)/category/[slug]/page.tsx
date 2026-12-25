import React from "react";
import type { Metadata } from "next";
import { getCachedCategoryArticles } from "@/lib/queries/publicContent";
import CategoryDetailClient from "@/components/category/CategoryDetailClient";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";

export const revalidate = 60;

const CATEGORY_SLUG_MAP: Record<string, string> = {
  news: "समाचार",
  samachar: "समाचार",
  special: "विशेष लेख",
  "vishesh-lekh": "विशेष लेख",
  opinion: "विचार",
  vichar: "विचार",
  literature: "साहित्य",
  sahitya: "साहित्य",
  interviews: "साक्षात्कार",
  sakshatkar: "साक्षात्कार",
  education: "शिक्षा",
  shiksha: "शिक्षा",
  environment: "पर्यावरण",
  paryavaran: "पर्यावरण",
  history: "इतिहास",
  itihas: "इतिहास",
  magazine: "पत्रिका",
  patrika: "पत्रिका",
};

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

async function resolveCategoryData(rawSlug: string) {
  let decoded = "";
  try {
    decoded = decodeURIComponent(rawSlug || "").trim().normalize("NFC");
  } catch {
    decoded = (rawSlug || "").trim().normalize("NFC");
  }

  let data = await getCachedCategoryArticles(decoded, 60);
  const aliasName = CATEGORY_SLUG_MAP[decoded.toLowerCase()];

  if (!data.category && aliasName) {
    const aliasData = await getCachedCategoryArticles(aliasName, 60);
    if (aliasData.category) {
      data = aliasData;
    }
  }

  const categoryName = data.category?.name || aliasName || decoded || "श्रेणी";
  const isKnown = Boolean(data.category || aliasName);

  return {
    slug: data.category?.slug || decoded,
    categoryName,
    categoryDescription: data.category?.description || undefined,
    articles: data.articles,
    isKnown,
  };
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolved = await resolveCategoryData(slug);
  const canonicalUrl = `${CANONICAL_SITE_URL}/category/${encodeURIComponent(resolved.slug)}`;
  const description =
    resolved.categoryDescription ||
    `युवाक्षर पर ${resolved.categoryName} से जुड़े नवीनतम प्रकाशित लेख, विश्लेषण और विचार पढ़ें।`;

  return {
    title: `${resolved.categoryName} | युवाक्षर`,
    description: description.slice(0, 160),
    alternates: {
      canonical: canonicalUrl,
    },
    robots: resolved.isKnown ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: `${resolved.categoryName} | युवाक्षर`,
      description: description.slice(0, 200),
      url: canonicalUrl,
      siteName: "युवाक्षर",
      locale: "hi_IN",
      type: "website",
    },
  };
}

export default async function CategoryDetailPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const resolved = await resolveCategoryData(slug);
  const canonicalUrl = `${CANONICAL_SITE_URL}/category/${encodeURIComponent(resolved.slug)}`;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "मुख्य पृष्ठ",
        item: CANONICAL_SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: resolved.categoryName,
        item: canonicalUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <CategoryDetailClient
        slug={resolved.slug}
        categoryName={resolved.categoryName}
        categoryDescription={resolved.categoryDescription}
        initialArticles={resolved.articles}
      />
    </>
  );
}
