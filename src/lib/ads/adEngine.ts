// Pure, deterministic first-party advertising engine for Yuvakshar Ad Center.
// Intentionally free of Next.js / server / alias imports so unit tests can import it directly.

export type AdSlotId =
  | "AD01"
  | "AD02"
  | "AD03"
  | "AD04"
  | "AD05"
  | "AD06"
  | "AD07"
  | "AD08";

export type AdPageType =
  | "homepage"
  | "article"
  | "magazine_listing"
  | "magazine_reader"
  | "chaupal"
  | "auth"
  | "admin"
  | "error"
  | "preview";

export type AdDeviceTarget = "all" | "desktop" | "mobile";
export type AdCampaignStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "completed"
  | "archived";

export interface AdSlotConfig {
  id: AdSlotId;
  pageType: "homepage" | "article" | "magazine_listing";
  labelHi: string;
  labelEn: string;
  enabled: boolean;
  priority: number;
  recommendedDesktop: string;
  recommendedMobile: string;
}

export interface AdCampaign {
  id: string;
  advertiserId?: string | null;
  name: string;
  slotId: AdSlotId;
  status: AdCampaignStatus;
  priority: number;
  desktopImageUrl: string;
  mobileImageUrl?: string | null;
  altText: string;
  destinationUrl: string;
  label?: string;
  deviceTarget: AdDeviceTarget;
  excludedCategories: string[];
  startAt?: string | null;
  endAt?: string | null;
  impressions: number;
  viewableImpressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdPrivateAdvertiser {
  id: string;
  name: string;
  company?: string;
  contactEmail?: string;
  contactPhone?: string;
  notes?: string;
  status: "active" | "paused" | "archived";
  createdAt: string;
}

export interface AdPageCaps {
  homepage: number;
  article: number;
  articleLong: number;
  magazineListing: number;
}

export interface AdCenterConfig {
  globalEnabled: boolean;
  slots: Record<AdSlotId, AdSlotConfig>;
  pageCaps: AdPageCaps;
  campaigns: AdCampaign[];
  updatedAt: string;
}

export interface PublicRenderableAd {
  campaignId: string;
  slotId: AdSlotId;
  desktopImageUrl: string;
  mobileImageUrl: string | null;
  altText: string;
  destinationUrl: string;
  label: string;
  priority: number;
}

export interface AdEligibilityDiagnostics {
  slotId: AdSlotId;
  eligible: boolean;
  selectedCampaignId: string | null;
  suppressedReason: string | null;
}

export const EXCLUDED_AD_PAGE_TYPES: ReadonlySet<AdPageType> = new Set([
  "magazine_reader",
  "chaupal",
  "auth",
  "admin",
  "error",
  "preview",
]);

export const ALLOWED_AD_IMAGE_MIMES: ReadonlySet<string> = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
]);

export const DEFAULT_AD_LABEL = "विज्ञापन";

export function createDefaultSlots(): Record<AdSlotId, AdSlotConfig> {
  return {
    AD01: {
      id: "AD01",
      pageType: "homepage",
      labelHi: "होमपेज शीर्ष (हीरो के नीचे)",
      labelEn: "Homepage Top (Below Hero)",
      enabled: false,
      priority: 100,
      recommendedDesktop: "970×90 / 1200×150",
      recommendedMobile: "320×100",
    },
    AD02: {
      id: "AD02",
      pageType: "homepage",
      labelHi: "होमपेज मध्य अनुभाग",
      labelEn: "Homepage Mid-Section",
      enabled: false,
      priority: 80,
      recommendedDesktop: "970×90 / 728×90",
      recommendedMobile: "320×100",
    },
    AD03: {
      id: "AD03",
      pageType: "homepage",
      labelHi: "होमपेज साइडबार",
      labelEn: "Homepage Sidebar",
      enabled: false,
      priority: 60,
      recommendedDesktop: "300×250",
      recommendedMobile: "320×100",
    },
    AD04: {
      id: "AD04",
      pageType: "homepage",
      labelHi: "होमपेज निचला अनुभाग",
      labelEn: "Homepage Lower Band",
      enabled: false,
      priority: 40,
      recommendedDesktop: "970×90 / 728×90",
      recommendedMobile: "320×100",
    },
    AD05: {
      id: "AD05",
      pageType: "article",
      labelHi: "लेख के भीतर (पैराग्राफ के बाद)",
      labelEn: "In-Article (After Paragraph)",
      enabled: false,
      priority: 90,
      recommendedDesktop: "728×90 / 970×150",
      recommendedMobile: "320×100",
    },
    AD06: {
      id: "AD06",
      pageType: "article",
      labelHi: "लेख समाप्ति (संबंधित लेखों से पहले)",
      labelEn: "End of Article",
      enabled: false,
      priority: 70,
      recommendedDesktop: "728×90 / 970×150",
      recommendedMobile: "320×100",
    },
    AD07: {
      id: "AD07",
      pageType: "magazine_listing",
      labelHi: "पत्रिका सूची शीर्ष",
      labelEn: "Magazine Library Top",
      enabled: false,
      priority: 85,
      recommendedDesktop: "970×90 / 728×90",
      recommendedMobile: "320×100",
    },
    AD08: {
      id: "AD08",
      pageType: "magazine_listing",
      labelHi: "पत्रिका सूची निचला अनुभाग",
      labelEn: "Magazine Library Lower Band",
      enabled: false,
      priority: 50,
      recommendedDesktop: "970×90 / 728×90",
      recommendedMobile: "320×100",
    },
  };
}

export function createDefaultAdCenterConfig(): AdCenterConfig {
  return {
    globalEnabled: false,
    slots: createDefaultSlots(),
    pageCaps: {
      homepage: 2,
      article: 1,
      articleLong: 2,
      magazineListing: 1,
    },
    campaigns: [],
    updatedAt: new Date(0).toISOString(),
  };
}

export function sanitizeAdDestinationUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeAdImageUrl(raw: string | null | undefined): string | null {
  return sanitizeAdDestinationUrl(raw);
}

export function isAllowedAdCreativeMime(mime: string | null | undefined): boolean {
  if (!mime || typeof mime !== "string") return false;
  return ALLOWED_AD_IMAGE_MIMES.has(mime.trim().toLowerCase());
}

export function neutralizeCsvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function normalizeAdCenterConfig(raw: unknown): AdCenterConfig {
  const base = createDefaultAdCenterConfig();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Partial<AdCenterConfig>;

  const slots = createDefaultSlots();
  if (obj.slots && typeof obj.slots === "object") {
    for (const id of Object.keys(slots) as AdSlotId[]) {
      const incoming = obj.slots[id];
      if (incoming && typeof incoming === "object") {
        slots[id] = {
          ...slots[id],
          enabled: Boolean(incoming.enabled),
          priority: Number.isFinite(Number(incoming.priority)) ? Number(incoming.priority) : slots[id].priority,
        };
      }
    }
  }

  const pageCaps: AdPageCaps = {
    homepage:
      Number.isFinite(Number(obj.pageCaps?.homepage)) && Number(obj.pageCaps?.homepage) >= 0
        ? Math.min(4, Math.floor(Number(obj.pageCaps?.homepage)))
        : base.pageCaps.homepage,
    article:
      Number.isFinite(Number(obj.pageCaps?.article)) && Number(obj.pageCaps?.article) >= 0
        ? Math.min(3, Math.floor(Number(obj.pageCaps?.article)))
        : base.pageCaps.article,
    articleLong:
      Number.isFinite(Number(obj.pageCaps?.articleLong)) && Number(obj.pageCaps?.articleLong) >= 0
        ? Math.min(3, Math.floor(Number(obj.pageCaps?.articleLong)))
        : base.pageCaps.articleLong,
    magazineListing:
      Number.isFinite(Number(obj.pageCaps?.magazineListing)) && Number(obj.pageCaps?.magazineListing) >= 0
        ? Math.min(2, Math.floor(Number(obj.pageCaps?.magazineListing)))
        : base.pageCaps.magazineListing,
  };

  const campaigns = Array.isArray(obj.campaigns)
    ? obj.campaigns.filter((c): c is AdCampaign => Boolean(c && typeof c === "object" && c.id && c.slotId in slots))
    : [];

  return {
    globalEnabled: Boolean(obj.globalEnabled),
    slots,
    pageCaps,
    campaigns,
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : base.updatedAt,
  };
}

export function getPageCap(config: AdCenterConfig, pageType: AdPageType, wordCount = 0): number {
  if (EXCLUDED_AD_PAGE_TYPES.has(pageType)) return 0;
  if (pageType === "homepage") return config.pageCaps.homepage;
  if (pageType === "article") {
    return wordCount >= 650 ? config.pageCaps.articleLong : config.pageCaps.article;
  }
  if (pageType === "magazine_listing") return config.pageCaps.magazineListing;
  return 0;
}

export interface EvaluateAdsOptions {
  pageType: AdPageType;
  now?: Date;
  device?: "desktop" | "mobile" | "all";
  categorySlug?: string | null;
  wordCount?: number;
}

export function evaluateCampaignEligibility(
  campaign: AdCampaign,
  slot: AdSlotConfig,
  opts: EvaluateAdsOptions,
  nowMs: number
): { eligible: boolean; reason: string | null } {
  if (!slot.enabled) {
    return { eligible: false, reason: "slot_disabled" };
  }
  if (campaign.status !== "active" && campaign.status !== "scheduled") {
    return { eligible: false, reason: `status_${campaign.status}` };
  }
  if (campaign.startAt) {
    const startMs = Date.parse(campaign.startAt);
    if (!Number.isNaN(startMs) && startMs > nowMs) {
      return { eligible: false, reason: "not_started" };
    }
  }
  if (campaign.endAt) {
    const endMs = Date.parse(campaign.endAt);
    if (!Number.isNaN(endMs) && endMs <= nowMs) {
      return { eligible: false, reason: "expired" };
    }
  }
  if (campaign.status === "scheduled" && !campaign.startAt) {
    return { eligible: false, reason: "scheduled_missing_start" };
  }
  const dest = sanitizeAdDestinationUrl(campaign.destinationUrl);
  if (!dest) {
    return { eligible: false, reason: "unsafe_destination_url" };
  }
  const img = sanitizeAdImageUrl(campaign.desktopImageUrl);
  if (!img) {
    return { eligible: false, reason: "invalid_creative_url" };
  }
  if (opts.device && opts.device !== "all" && campaign.deviceTarget !== "all" && campaign.deviceTarget !== opts.device) {
    return { eligible: false, reason: "device_mismatch" };
  }
  if (opts.categorySlug && Array.isArray(campaign.excludedCategories)) {
    const normCat = opts.categorySlug.trim().toLowerCase();
    if (normCat && campaign.excludedCategories.some((c) => c.trim().toLowerCase() === normCat)) {
      return { eligible: false, reason: "category_excluded" };
    }
  }
  return { eligible: true, reason: null };
}

export function evaluatePageAds(
  config: AdCenterConfig,
  opts: EvaluateAdsOptions
): {
  ads: PublicRenderableAd[];
  diagnostics: AdEligibilityDiagnostics[];
} {
  if (EXCLUDED_AD_PAGE_TYPES.has(opts.pageType)) {
    return { ads: [], diagnostics: [] };
  }

  const pageSlots = (Object.values(config.slots) as AdSlotConfig[])
    .filter((s) => s.pageType === opts.pageType)
    .sort((a, b) => b.priority - a.priority);

  if (!config.globalEnabled) {
    return {
      ads: [],
      diagnostics: pageSlots.map((s) => ({
        slotId: s.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "global_ads_disabled",
      })),
    };
  }

  const cap = getPageCap(config, opts.pageType, opts.wordCount || 0);
  if (cap <= 0) {
    return {
      ads: [],
      diagnostics: pageSlots.map((s) => ({
        slotId: s.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "page_cap_zero",
      })),
    };
  }

  const nowMs = (opts.now || new Date()).getTime();
  const ads: PublicRenderableAd[] = [];
  const diagnostics: AdEligibilityDiagnostics[] = [];

  for (const slot of pageSlots) {
    if (!slot.enabled) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "slot_disabled",
      });
      continue;
    }

    if (ads.length >= cap) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "page_cap_reached",
      });
      continue;
    }

    const candidates = config.campaigns
      .filter((c) => c.slotId === slot.id)
      .sort((a, b) => b.priority - a.priority);

    if (candidates.length === 0) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "no_campaigns",
      });
      continue;
    }

    let picked: AdCampaign | null = null;
    let lastReason: string | null = "no_eligible_campaign";

    for (const c of candidates) {
      const check = evaluateCampaignEligibility(c, slot, opts, nowMs);
      if (check.eligible) {
        picked = c;
        break;
      }
      lastReason = check.reason;
    }

    if (!picked) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: lastReason,
      });
      continue;
    }

    const desktopImageUrl = sanitizeAdImageUrl(picked.desktopImageUrl)!;
    const mobileImageUrl = picked.mobileImageUrl ? sanitizeAdImageUrl(picked.mobileImageUrl) : null;
    const destinationUrl = sanitizeAdDestinationUrl(picked.destinationUrl)!;

    ads.push({
      campaignId: picked.id,
      slotId: slot.id,
      desktopImageUrl,
      mobileImageUrl,
      altText: (picked.altText || DEFAULT_AD_LABEL).trim() || DEFAULT_AD_LABEL,
      destinationUrl,
      label: (picked.label || DEFAULT_AD_LABEL).trim() || DEFAULT_AD_LABEL,
      priority: picked.priority,
    });
    diagnostics.push({
      slotId: slot.id,
      eligible: true,
      selectedCampaignId: picked.id,
      suppressedReason: null,
    });
  }

  return { ads, diagnostics };
}

/**
 * Selects a safe paragraph index for in-article ad insertion.
 * Never inserts immediately after the headline/lead (index 0) or inside headings,
 * blockquotes, lists, tables, or code blocks. Returns -1 when unsafe.
 */
export function findSafeInArticleParagraphIndex(paragraphs: string[], minParagraphs = 4): number {
  if (!Array.isArray(paragraphs) || paragraphs.length < minParagraphs) return -1;
  const target = Math.max(2, Math.floor(paragraphs.length / 2));
  const forbidden = /^\s*(<h[1-6]|<blockquote|<ul|<ol|<table|<pre|<code|#{1,6}\s|>)/i;

  for (let offset = 0; offset < paragraphs.length; offset++) {
    const idx = target + offset;
    if (idx >= 2 && idx < paragraphs.length - 1 && !forbidden.test(paragraphs[idx] || "")) {
      return idx;
    }
  }
  return -1;
}

export function buildAdReportCsv(campaigns: AdCampaign[]): string {
  const header = [
    "Campaign ID",
    "Name",
    "Slot",
    "Status",
    "Impressions",
    "Viewable Impressions",
    "Clicks",
    "CTR (%)",
    "Start At",
    "End At",
  ]
    .map(neutralizeCsvCell)
    .join(",");

  const rows = campaigns.map((c) => {
    const ctr = c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(2) : "0.00";
    return [
      c.id,
      c.name,
      c.slotId,
      c.status,
      c.impressions,
      c.viewableImpressions,
      c.clicks,
      ctr,
      c.startAt || "",
      c.endAt || "",
    ]
      .map(neutralizeCsvCell)
      .join(",");
  });

  return [header, ...rows].join("\n");
}
