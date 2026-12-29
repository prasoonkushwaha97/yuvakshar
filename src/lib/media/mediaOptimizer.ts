// Pure, centralized Universal Media Optimization profiles, budgets, and dry-run audit helpers.
// Free of Next.js/server imports so unit tests and CLI scripts can import directly.

export type MediaProfileId =
  | "avatar"
  | "article_thumbnail"
  | "article_cover"
  | "hero"
  | "publication_cover"
  | "chaupal_image"
  | "profile_cover"
  | "partner_logo";

export interface MediaOptimizationProfile {
  id: MediaProfileId;
  labelHi: string;
  labelEn: string;
  widths: number[];
  targetMinBytes: number;
  targetMaxBytes: number;
  preferredFormat: "webp" | "avif" | "preserve";
  quality: number;
  allowUpscale: false;
}

export const MEDIA_PROFILES: Record<MediaProfileId, MediaOptimizationProfile> = {
  avatar: {
    id: "avatar",
    labelHi: "प्रोफ़ाइल चित्र",
    labelEn: "Avatar",
    widths: [64, 128, 256],
    targetMinBytes: 5 * 1024,
    targetMaxBytes: 20 * 1024,
    preferredFormat: "webp",
    quality: 82,
    allowUpscale: false,
  },
  article_thumbnail: {
    id: "article_thumbnail",
    labelHi: "लेख थंबनेल",
    labelEn: "Article Thumbnail",
    widths: [320, 480, 640],
    targetMinBytes: 15 * 1024,
    targetMaxBytes: 40 * 1024,
    preferredFormat: "webp",
    quality: 80,
    allowUpscale: false,
  },
  article_cover: {
    id: "article_cover",
    labelHi: "लेख कवर",
    labelEn: "Article Cover",
    widths: [480, 640, 960, 1280],
    targetMinBytes: 40 * 1024,
    targetMaxBytes: 100 * 1024,
    preferredFormat: "webp",
    quality: 82,
    allowUpscale: false,
  },
  hero: {
    id: "hero",
    labelHi: "हीरो बैनर",
    labelEn: "Hero Image",
    widths: [640, 960, 1280],
    targetMinBytes: 100 * 1024,
    targetMaxBytes: 200 * 1024,
    preferredFormat: "webp",
    quality: 84,
    allowUpscale: false,
  },
  publication_cover: {
    id: "publication_cover",
    labelHi: "प्रकाशन आवरण",
    labelEn: "Publication Cover",
    widths: [320, 480, 640, 960],
    targetMinBytes: 30 * 1024,
    targetMaxBytes: 100 * 1024,
    preferredFormat: "webp",
    quality: 84,
    allowUpscale: false,
  },
  chaupal_image: {
    id: "chaupal_image",
    labelHi: "चौपाल छवि",
    labelEn: "Chaupal Image",
    widths: [480, 640, 960],
    targetMinBytes: 50 * 1024,
    targetMaxBytes: 150 * 1024,
    preferredFormat: "webp",
    quality: 80,
    allowUpscale: false,
  },
  profile_cover: {
    id: "profile_cover",
    labelHi: "प्रोफ़ाइल कवर बैनर",
    labelEn: "Profile Cover Banner",
    widths: [640, 960, 1280, 1500],
    targetMinBytes: 50 * 1024,
    targetMaxBytes: 180 * 1024,
    preferredFormat: "webp",
    quality: 82,
    allowUpscale: false,
  },
  partner_logo: {
    id: "partner_logo",
    labelHi: "सहयोगी लोगो",
    labelEn: "Partner Logo",
    widths: [160, 264, 512],
    targetMinBytes: 5 * 1024,
    targetMaxBytes: 50 * 1024,
    preferredFormat: "preserve",
    quality: 90,
    allowUpscale: false,
  },
};

export function selectSafeVariantWidths(
  profileId: MediaProfileId,
  sourceWidth: number
): number[] {
  const profile = MEDIA_PROFILES[profileId];
  const sw = Math.floor(Number(sourceWidth) || 0);
  if (sw <= 0) return [...profile.widths];
  // Never upscale small source images
  const filtered = profile.widths.filter((w) => w <= sw);
  return filtered.length > 0 ? filtered : [sw];
}

export function shouldBypassRasterConversion(mimeType: string): boolean {
  const lower = (mimeType || "").toLowerCase();
  return lower === "image/svg+xml" || lower === "image/gif";
}

export function classifyAssetBudget(
  bytes: number,
  profileId: MediaProfileId
): "within_budget" | "oversized" | "tiny" {
  const profile = MEDIA_PROFILES[profileId];
  const safe = Math.max(0, Number(bytes) || 0);
  if (safe > profile.targetMaxBytes) return "oversized";
  if (safe < profile.targetMinBytes) return "tiny";
  return "within_budget";
}

export interface StorageBucketAuditSummary {
  bucketId: string;
  objectCount: number;
  totalBytes: number;
  maxBytes: number;
  over200Kb: number;
}

export function computeOptimizationTotals(buckets: StorageBucketAuditSummary[]): {
  totalObjects: number;
  totalBytes: number;
  totalOver200Kb: number;
  oversizedRatioPercent: number;
} {
  let totalObjects = 0;
  let totalBytes = 0;
  let totalOver200Kb = 0;
  for (const b of buckets) {
    totalObjects += Number(b.objectCount || 0);
    totalBytes += Number(b.totalBytes || 0);
    totalOver200Kb += Number(b.over200Kb || 0);
  }
  return {
    totalObjects,
    totalBytes,
    totalOver200Kb,
    oversizedRatioPercent:
      totalObjects > 0 ? Math.round((totalOver200Kb / totalObjects) * 100) : 0,
  };
}
