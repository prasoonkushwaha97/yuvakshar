import type { Metadata } from "next";
import { CANONICAL_SITE_URL } from "../security/safe.ts";

export const DEFAULT_SOCIAL_IMAGE_PATH = "/og-default.png";
export const DEFAULT_SOCIAL_IMAGE_URL = `${CANONICAL_SITE_URL}${DEFAULT_SOCIAL_IMAGE_PATH}`;
export const DEFAULT_SOCIAL_IMAGE_WIDTH = 1200;
export const DEFAULT_SOCIAL_IMAGE_HEIGHT = 630;
export const SITE_NAME_HI = "युवाक्षर";

export function normalizeAbsoluteImageUrl(rawUrl: string | null | undefined): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return DEFAULT_SOCIAL_IMAGE_URL;

  // Reject unsafe schemes
  if (/^(javascript|data|vbscript|blob):/i.test(trimmed)) {
    return DEFAULT_SOCIAL_IMAGE_URL;
  }

  // Convert relative root path to absolute HTTPS canonical URL
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return `${CANONICAL_SITE_URL}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      // Never expose private Supabase storage paths in public OG metadata
      if (parsed.pathname.includes("/storage/v1/object/authenticated/") || parsed.pathname.includes("/storage/v1/object/sign/")) {
        return DEFAULT_SOCIAL_IMAGE_URL;
      }
      if (parsed.protocol === "http:" && parsed.hostname.endsWith("yuvakshar.tech")) {
        parsed.protocol = "https:";
      }
      return parsed.toString();
    }
  } catch {
    return DEFAULT_SOCIAL_IMAGE_URL;
  }

  return DEFAULT_SOCIAL_IMAGE_URL;
}

export function cleanMetaText(raw: string | null | undefined, fallback: string, maxLen = 180): string {
  const cleaned = (raw || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_`~>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export interface SocialMetadataInput {
  title: string;
  description: string;
  canonicalPath: string;
  imageUrl?: string | null;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  keywords?: string;
  noIndex?: boolean;
}

/**
 * Single centralized builder for consistent Open Graph, Twitter Card, and Canonical metadata
 * across all public Yuvakshar routes.
 */
export function buildSocialMetadata(input: SocialMetadataInput): Metadata {
  const canonicalUrl = input.canonicalPath.startsWith("http")
    ? input.canonicalPath
    : `${CANONICAL_SITE_URL}${input.canonicalPath.startsWith("/") ? "" : "/"}${input.canonicalPath}`;

  const safeTitle = cleanMetaText(input.title, SITE_NAME_HI, 110);
  const safeDescription = cleanMetaText(
    input.description,
    "युवाक्षर पर पढ़ें लेख, समाचार, विश्लेषण, संस्कृति, समाज और समसामयिक विषयों पर प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
    190
  );

  const resolvedImage = normalizeAbsoluteImageUrl(input.imageUrl);
  const isDefaultImage = resolvedImage === DEFAULT_SOCIAL_IMAGE_URL;
  const width = isDefaultImage ? DEFAULT_SOCIAL_IMAGE_WIDTH : input.imageWidth || DEFAULT_SOCIAL_IMAGE_WIDTH;
  const height = isDefaultImage ? DEFAULT_SOCIAL_IMAGE_HEIGHT : input.imageHeight || DEFAULT_SOCIAL_IMAGE_HEIGHT;
  const alt = cleanMetaText(input.imageAlt || safeTitle, SITE_NAME_HI, 120);

  const ogType = input.type || "website";

  const openGraphBase = {
    title: safeTitle,
    description: safeDescription,
    url: canonicalUrl,
    siteName: SITE_NAME_HI,
    locale: "hi_IN",
    images: [
      {
        url: resolvedImage,
        width,
        height,
        alt,
      },
    ],
  };

  const openGraph: Metadata["openGraph"] =
    ogType === "article"
      ? {
          ...openGraphBase,
          type: "article",
          publishedTime: input.publishedTime,
          modifiedTime: input.modifiedTime || input.publishedTime,
          authors: input.authors?.length ? input.authors : undefined,
        }
      : ogType === "profile"
      ? {
          ...openGraphBase,
          type: "profile",
        }
      : {
          ...openGraphBase,
          type: "website",
        };

  return {
    title: safeTitle,
    description: safeDescription.slice(0, 160),
    keywords: input.keywords || undefined,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: input.noIndex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph,
    twitter: {
      card: "summary_large_image",
      title: safeTitle,
      description: safeDescription,
      images: [resolvedImage],
    },
  };
}
