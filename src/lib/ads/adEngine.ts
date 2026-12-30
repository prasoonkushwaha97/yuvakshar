// Pure, deterministic first-party advertising engine for Yuvakshar Ad Manager 2.0.
// Intentionally free of Next.js / server / alias imports so unit tests can import it directly.

export type AdSlotId =
  | "AD01"
  | "AD02"
  | "AD03"
  | "AD04"
  | "AD05"
  | "AD06"
  | "AD07"
  | "AD08"
  | "AD09"
  | "AD10"
  | "AD11";

export const ALL_AD_SLOT_IDS: readonly AdSlotId[] = [
  "AD01",
  "AD02",
  "AD03",
  "AD04",
  "AD05",
  "AD06",
  "AD07",
  "AD08",
  "AD09",
  "AD10",
  "AD11",
] as const;

export type AdPageType =
  | "homepage"
  | "article"
  | "magazine_listing"
  | "magazine_reader"
  | "chaupal"
  | "auth"
  | "admin"
  | "error"
  | "preview"
  | "settings"
  | "profile"
  | "workspace"
  | "institutional";

export type AdDeviceTarget = "all" | "desktop" | "mobile";
export type AdOrientation = "horizontal" | "vertical" | "rectangle";

export type AdCampaignStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "expired"
  | "completed"
  | "archived";

export interface AdSlotSpec {
  id: AdSlotId;
  pageType: "homepage" | "article" | "magazine_listing";
  orientation: AdOrientation;
  desktopWidth: number;
  desktopHeight: number;
  mobileWidth: number | null;
  mobileHeight: number | null;
  mobileSupported: boolean;
  alternateDesktopPresets: string[];
  minViewportWidthPx: number;
  locationHi: string;
  locationEn: string;
  conditionalNoteHi?: string;
  conditionalNoteEn?: string;
}

export const AD_SLOT_SPECS: Record<AdSlotId, AdSlotSpec> = {
  AD01: {
    id: "AD01",
    pageType: "homepage",
    orientation: "horizontal",
    desktopWidth: 1200,
    desktopHeight: 150,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["970×90", "970×150", "728×90"],
    minViewportWidthPx: 320,
    locationHi: "होमपेज — हीरो अनुभाग के ठीक नीचे",
    locationEn: "Homepage — Below hero section",
  },
  AD02: {
    id: "AD02",
    pageType: "homepage",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90", "970×150"],
    minViewportWidthPx: 320,
    locationHi: "होमपेज — मध्य अनुभाग (फ़ीड से पहले)",
    locationEn: "Homepage — Middle section (before feed)",
  },
  AD03: {
    id: "AD03",
    pageType: "homepage",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90"],
    minViewportWidthPx: 320,
    locationHi: "होमपेज — संपादकीय चयन व समाचार फ़ीड के बीच",
    locationEn: "Homepage — Editorial / news feed band",
  },
  AD04: {
    id: "AD04",
    pageType: "homepage",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90", "1200×150"],
    minViewportWidthPx: 320,
    locationHi: "होमपेज — फ़ुटर से ठीक पहले",
    locationEn: "Homepage — Immediately before footer",
  },
  AD05: {
    id: "AD05",
    pageType: "article",
    orientation: "horizontal",
    desktopWidth: 728,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["970×90"],
    minViewportWidthPx: 320,
    locationHi: "लंबा लेख — सुरक्षित पैराग्राफ के बीच",
    locationEn: "Long article — Between safe paragraphs",
  },
  AD06: {
    id: "AD06",
    pageType: "article",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 150,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90", "970×90"],
    minViewportWidthPx: 320,
    locationHi: "लेख समाप्ति — संबंधित लेखों से पहले",
    locationEn: "End of article — Before related articles",
  },
  AD07: {
    id: "AD07",
    pageType: "magazine_listing",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90"],
    minViewportWidthPx: 320,
    locationHi: "प्रकाशन पुस्तकालय — शीर्ष अनुभाग",
    locationEn: "Publications library — Top",
  },
  AD08: {
    id: "AD08",
    pageType: "magazine_listing",
    orientation: "horizontal",
    desktopWidth: 970,
    desktopHeight: 90,
    mobileWidth: 320,
    mobileHeight: 100,
    mobileSupported: true,
    alternateDesktopPresets: ["728×90"],
    minViewportWidthPx: 320,
    locationHi: "प्रकाशन पुस्तकालय — निचला अनुभाग",
    locationEn: "Publications library — Bottom",
  },
  AD09: {
    id: "AD09",
    pageType: "article",
    orientation: "vertical",
    desktopWidth: 300,
    desktopHeight: 600,
    mobileWidth: null,
    mobileHeight: null,
    mobileSupported: false,
    alternateDesktopPresets: ["160×600", "300×250"],
    minViewportWidthPx: 1440,
    locationHi: "लेख पृष्ठ — दायाँ वर्टिकल रेल (केवल चौड़ी डेस्कटॉप स्क्रीन)",
    locationEn: "Article page — Right vertical rail (wide desktop only)",
    conditionalNoteHi: "केवल ≥1440px चौड़ाई पर उपलब्ध ताकि लेख की पठन-चौड़ाई प्रभावित न हो।",
    conditionalNoteEn: "Available only at ≥1440px so article reading width is never reduced.",
  },
  AD10: {
    id: "AD10",
    pageType: "article",
    orientation: "vertical",
    desktopWidth: 160,
    desktopHeight: 600,
    mobileWidth: null,
    mobileHeight: null,
    mobileSupported: false,
    alternateDesktopPresets: ["120×600"],
    minViewportWidthPx: 1536,
    locationHi: "लेख पृष्ठ — बायाँ वर्टिकल रेल (केवल अल्ट्रा-वाइड स्क्रीन)",
    locationEn: "Article page — Left vertical rail (ultra-wide desktop only)",
    conditionalNoteHi: "केवल ≥1536px चौड़ाई पर उपलब्ध; मोबाइल पर स्थायी रूप से बंद।",
    conditionalNoteEn: "Available only at ≥1536px; disabled on mobile.",
  },
  AD11: {
    id: "AD11",
    pageType: "homepage",
    orientation: "rectangle",
    desktopWidth: 300,
    desktopHeight: 250,
    mobileWidth: null,
    mobileHeight: null,
    mobileSupported: false,
    alternateDesktopPresets: ["336×280"],
    minViewportWidthPx: 1024,
    locationHi: "होमपेज — निचला साइडबार / समर्पित कार्ड क्षेत्र",
    locationEn: "Homepage — Lower sidebar card (desktop only)",
    conditionalNoteHi: "केवल ≥1024px डेस्कटॉप पर उपलब्ध; मोबाइल पर बंद।",
    conditionalNoteEn: "Available only at ≥1024px desktop; disabled on mobile.",
  },
};

export interface AdSlotConfig {
  id: AdSlotId;
  pageType: "homepage" | "article" | "magazine_listing";
  labelHi: string;
  labelEn: string;
  enabled: boolean;
  priority: number;
  recommendedDesktop: string;
  recommendedMobile: string;
  orientation: AdOrientation;
  mobileSupported: boolean;
  isExclusive?: boolean;
}

export interface AdSlotAssignment {
  slotId: AdSlotId;
  enabled: boolean;
  deviceTarget: AdDeviceTarget;
  desktopImageUrl?: string | null;
  mobileImageUrl?: string | null;
  desktopCreativeId?: string | null;
  mobileCreativeId?: string | null;
  desktopEnabled?: boolean;
  mobileEnabled?: boolean;
  priority?: number;
  preset?: string;
}

export interface AdCampaign {
  id: string;
  advertiserId?: string | null;
  name: string;
  /** Primary/legacy slot ID preserved for backward compatibility with single-slot campaigns. */
  slotId: AdSlotId;
  /** Multi-slot assignments (Ad Manager 2.0). If absent, synthesized from primary slotId. */
  assignments?: AdSlotAssignment[];
  status: AdCampaignStatus;
  priority: number;
  desktopImageUrl: string;
  mobileImageUrl?: string | null;
  altText: string;
  destinationUrl: string;
  label?: string;
  deviceTarget: AdDeviceTarget;
  excludedCategories: string[];
  targetCategories?: string[];
  allowRepeatOnPage?: boolean;
  rotationWeight?: number;
  adType?: "display" | "house" | "sponsor" | "complimentary" | "portfolio";
  commercialRef?: string;
  internalNotes?: string;
  isExclusive?: boolean;
  startAt?: string | null;
  endAt?: string | null;
  impressions: number;
  viewableImpressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
}

export type AdvertiserLeadStage =
  | "lead"
  | "contacted"
  | "proposal_sent"
  | "negotiation"
  | "confirmed"
  | "active_campaign"
  | "completed"
  | "renewal"
  | "closed"
  | "lost";

export interface AdPrivateAdvertiser {
  id: string;
  name: string;
  company?: string;
  category?: string;
  contactPerson?: string;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  address?: string;
  leadSource?: string;
  ownerAdmin?: string;
  campaignInterests?: string;
  followUpDate?: string | null;
  leadStage?: AdvertiserLeadStage;
  isHouse?: boolean;
  notes?: string;
  status: "active" | "paused" | "archived";
  createdAt: string;
  updatedAt?: string;
}

export interface AdPageCaps {
  homepage: number;
  article: number;
  articleLong: number;
  magazineListing: number;
}

export interface AdCenterConfig {
  globalEnabled: boolean;
  desktopEnabled?: boolean;
  mobileEnabled?: boolean;
  allowRepeatCampaignsDefault?: boolean;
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
  deviceTarget: AdDeviceTarget;
  orientation: AdOrientation;
  desktopWidth: number;
  desktopHeight: number;
  mobileWidth: number | null;
  mobileHeight: number | null;
}

export interface PublicAdSlotVariant {
  slotId: AdSlotId;
  desktop: PublicRenderableAd | null;
  mobile: PublicRenderableAd | null;
}

export interface AdEligibilityDiagnostics {
  slotId: AdSlotId;
  eligible: boolean;
  selectedCampaignId: string | null;
  suppressedReason: string | null;
  candidateCount: number;
}

export const EXCLUDED_AD_PAGE_TYPES: ReadonlySet<AdPageType> = new Set([
  "magazine_reader",
  "chaupal",
  "auth",
  "admin",
  "error",
  "preview",
  "settings",
  "profile",
  "workspace",
  "institutional",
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
      recommendedDesktop: "1200×150",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD02: {
      id: "AD02",
      pageType: "homepage",
      labelHi: "होमपेज मध्य अनुभाग",
      labelEn: "Homepage Mid-Section",
      enabled: false,
      priority: 80,
      recommendedDesktop: "970×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD03: {
      id: "AD03",
      pageType: "homepage",
      labelHi: "होमपेज इन-फ़ीड (संपादकीय चयन के बाद)",
      labelEn: "Homepage In-Feed (Between Picks & Latest)",
      enabled: false,
      priority: 60,
      recommendedDesktop: "970×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD04: {
      id: "AD04",
      pageType: "homepage",
      labelHi: "होमपेज निचला अनुभाग (फ़ुटर से ठीक पहले)",
      labelEn: "Homepage Lower Band (Before Footer)",
      enabled: false,
      priority: 40,
      recommendedDesktop: "970×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD05: {
      id: "AD05",
      pageType: "article",
      labelHi: "लेख के भीतर (पैराग्राफ के बाद)",
      labelEn: "In-Article (After Paragraph)",
      enabled: false,
      priority: 90,
      recommendedDesktop: "728×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD06: {
      id: "AD06",
      pageType: "article",
      labelHi: "लेख समाप्ति (संबंधित लेखों से पहले)",
      labelEn: "End of Article",
      enabled: false,
      priority: 70,
      recommendedDesktop: "970×150",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD07: {
      id: "AD07",
      pageType: "magazine_listing",
      labelHi: "प्रकाशन पुस्तकालय शीर्ष",
      labelEn: "Publications Library Top",
      enabled: false,
      priority: 85,
      recommendedDesktop: "970×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD08: {
      id: "AD08",
      pageType: "magazine_listing",
      labelHi: "प्रकाशन पुस्तकालय निचला अनुभाग",
      labelEn: "Publications Library Bottom",
      enabled: false,
      priority: 50,
      recommendedDesktop: "970×90",
      recommendedMobile: "320×100",
      orientation: "horizontal",
      mobileSupported: true,
    },
    AD09: {
      id: "AD09",
      pageType: "article",
      labelHi: "लेख दायाँ वर्टिकल रेल (300×600)",
      labelEn: "Article Right Vertical Rail (300×600)",
      enabled: false,
      priority: 30,
      recommendedDesktop: "300×600",
      recommendedMobile: "Disabled",
      orientation: "vertical",
      mobileSupported: false,
    },
    AD10: {
      id: "AD10",
      pageType: "article",
      labelHi: "लेख बायाँ वर्टिकल रेल (160×600)",
      labelEn: "Article Left Vertical Rail (160×600)",
      enabled: false,
      priority: 20,
      recommendedDesktop: "160×600",
      recommendedMobile: "Disabled",
      orientation: "vertical",
      mobileSupported: false,
    },
    AD11: {
      id: "AD11",
      pageType: "homepage",
      labelHi: "होमपेज निचला साइडबार (300×250)",
      labelEn: "Homepage Lower Sidebar (300×250)",
      enabled: false,
      priority: 25,
      recommendedDesktop: "300×250",
      recommendedMobile: "Disabled",
      orientation: "rectangle",
      mobileSupported: false,
    },
  };
}

export function createDefaultAdCenterConfig(): AdCenterConfig {
  return {
    globalEnabled: false,
    desktopEnabled: true,
    mobileEnabled: true,
    allowRepeatCampaignsDefault: false,
    slots: createDefaultSlots(),
    pageCaps: {
      homepage: 3,
      article: 2,
      articleLong: 3,
      magazineListing: 2,
    },
    campaigns: [],
    updatedAt: new Date(0).toISOString(),
  };
}

/**
 * Returns the normalized list of slot assignments for a campaign,
 * preserving full backward compatibility with legacy single-slot campaigns.
 */
export function getCampaignAssignments(campaign: AdCampaign): AdSlotAssignment[] {
  if (Array.isArray(campaign.assignments) && campaign.assignments.length > 0) {
    return campaign.assignments.filter((a) => a && a.slotId in AD_SLOT_SPECS);
  }
  return [
    {
      slotId: campaign.slotId,
      enabled: true,
      deviceTarget: campaign.deviceTarget || "all",
      desktopImageUrl: campaign.desktopImageUrl,
      mobileImageUrl: campaign.mobileImageUrl || null,
      priority: campaign.priority,
    },
  ];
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
    for (const id of ALL_AD_SLOT_IDS) {
      const incoming = obj.slots[id];
      if (incoming && typeof incoming === "object") {
        slots[id] = {
          ...slots[id],
          enabled: Boolean(incoming.enabled),
          priority: Number.isFinite(Number(incoming.priority)) ? Number(incoming.priority) : slots[id].priority,
          isExclusive: Boolean(incoming.isExclusive),
        };
      }
    }
  }

  const pageCaps: AdPageCaps = {
    homepage:
      Number.isFinite(Number(obj.pageCaps?.homepage)) && Number(obj.pageCaps?.homepage) >= 0
        ? Math.min(6, Math.floor(Number(obj.pageCaps?.homepage)))
        : base.pageCaps.homepage,
    article:
      Number.isFinite(Number(obj.pageCaps?.article)) && Number(obj.pageCaps?.article) >= 0
        ? Math.min(4, Math.floor(Number(obj.pageCaps?.article)))
        : base.pageCaps.article,
    articleLong:
      Number.isFinite(Number(obj.pageCaps?.articleLong)) && Number(obj.pageCaps?.articleLong) >= 0
        ? Math.min(5, Math.floor(Number(obj.pageCaps?.articleLong)))
        : base.pageCaps.articleLong,
    magazineListing:
      Number.isFinite(Number(obj.pageCaps?.magazineListing)) && Number(obj.pageCaps?.magazineListing) >= 0
        ? Math.min(3, Math.floor(Number(obj.pageCaps?.magazineListing)))
        : base.pageCaps.magazineListing,
  };

  const campaigns = Array.isArray(obj.campaigns)
    ? obj.campaigns.filter((c): c is AdCampaign => Boolean(c && typeof c === "object" && c.id && c.slotId in slots))
    : [];

  return {
    globalEnabled: Boolean(obj.globalEnabled),
    desktopEnabled: obj.desktopEnabled === undefined ? true : Boolean(obj.desktopEnabled),
    mobileEnabled: obj.mobileEnabled === undefined ? true : Boolean(obj.mobileEnabled),
    allowRepeatCampaignsDefault: Boolean(obj.allowRepeatCampaignsDefault),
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
  /** Deterministic seed for fair rotation among equal-priority campaigns. */
  rotationBucket?: number;
}

export function evaluateCampaignEligibility(
  campaign: AdCampaign,
  slot: AdSlotConfig,
  opts: EvaluateAdsOptions,
  nowMs: number,
  assignment?: AdSlotAssignment
): { eligible: boolean; reason: string | null } {
  if (!slot.enabled) {
    return { eligible: false, reason: "slot_disabled" };
  }
  if (assignment && !assignment.enabled) {
    return { eligible: false, reason: "assignment_disabled" };
  }
  if (opts.device === "mobile" && !slot.mobileSupported) {
    return { eligible: false, reason: "mobile_unsupported_slot" };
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
  const rawImg = assignment?.desktopImageUrl || campaign.desktopImageUrl;
  const img = sanitizeAdImageUrl(rawImg);
  if (!img) {
    return { eligible: false, reason: "invalid_creative_url" };
  }
  const effectiveDevice = assignment?.deviceTarget || campaign.deviceTarget;
  if (opts.device && opts.device !== "all" && effectiveDevice !== "all" && effectiveDevice !== opts.device) {
    return { eligible: false, reason: "device_mismatch" };
  }
  if (opts.categorySlug && Array.isArray(campaign.excludedCategories)) {
    const normCat = opts.categorySlug.trim().toLowerCase();
    if (normCat && campaign.excludedCategories.some((c) => c.trim().toLowerCase() === normCat)) {
      return { eligible: false, reason: "category_excluded" };
    }
  }
  if (opts.categorySlug && Array.isArray(campaign.targetCategories) && campaign.targetCategories.length > 0) {
    const normCat = opts.categorySlug.trim().toLowerCase();
    if (!campaign.targetCategories.some((c) => c.trim().toLowerCase() === normCat)) {
      return { eligible: false, reason: "category_not_targeted" };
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
        candidateCount: 0,
      })),
    };
  }

  if (opts.device === "desktop" && config.desktopEnabled === false) {
    return {
      ads: [],
      diagnostics: pageSlots.map((s) => ({
        slotId: s.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "desktop_ads_disabled",
        candidateCount: 0,
      })),
    };
  }

  if (opts.device === "mobile" && config.mobileEnabled === false) {
    return {
      ads: [],
      diagnostics: pageSlots.map((s) => ({
        slotId: s.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "mobile_ads_disabled",
        candidateCount: 0,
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
        candidateCount: 0,
      })),
    };
  }

  const nowMs = (opts.now || new Date()).getTime();
  const bucket = opts.rotationBucket ?? Math.floor(nowMs / 60_000);
  const usedCampaignIds = new Set<string>();
  const ads: PublicRenderableAd[] = [];
  const diagnostics: AdEligibilityDiagnostics[] = [];

  for (const slot of pageSlots) {
    const spec = AD_SLOT_SPECS[slot.id];

    // Collect all campaign-assignment pairs targeting this slot (multi-slot + legacy single-slot)
    const candidatePairs: Array<{ campaign: AdCampaign; assignment: AdSlotAssignment; effectivePriority: number }> = [];
    for (const campaign of config.campaigns) {
      const assignments = getCampaignAssignments(campaign);
      const matching = assignments.find((a) => a.slotId === slot.id);
      if (!matching) continue;
      candidatePairs.push({
        campaign,
        assignment: matching,
        effectivePriority: Number.isFinite(Number(matching.priority)) ? Number(matching.priority) : campaign.priority,
      });
    }

    if (!slot.enabled) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "slot_disabled",
        candidateCount: candidatePairs.length,
      });
      continue;
    }

    if (opts.device === "mobile" && !slot.mobileSupported) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "mobile_unsupported_slot",
        candidateCount: candidatePairs.length,
      });
      continue;
    }

    if (ads.length >= cap) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "page_cap_reached",
        candidateCount: candidatePairs.length,
      });
      continue;
    }

    if (candidatePairs.length === 0) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: "no_campaigns",
        candidateCount: 0,
      });
      continue;
    }

    // Group eligible candidates, respecting anti-repeat rules
    const eligiblePairs: typeof candidatePairs = [];
    let lastReason: string | null = "no_eligible_campaign";

    for (const pair of candidatePairs) {
      const allowRepeat = Boolean(pair.campaign.allowRepeatOnPage ?? config.allowRepeatCampaignsDefault);
      if (!allowRepeat && usedCampaignIds.has(pair.campaign.id)) {
        lastReason = "duplicate_campaign_on_page";
        continue;
      }
      const check = evaluateCampaignEligibility(pair.campaign, slot, opts, nowMs, pair.assignment);
      if (check.eligible) {
        eligiblePairs.push(pair);
      } else {
        lastReason = check.reason;
      }
    }

    if (eligiblePairs.length === 0) {
      diagnostics.push({
        slotId: slot.id,
        eligible: false,
        selectedCampaignId: null,
        suppressedReason: lastReason,
        candidateCount: candidatePairs.length,
      });
      continue;
    }

    // Sort by effective priority descending, then fair deterministic rotation among ties
    eligiblePairs.sort((a, b) => b.effectivePriority - a.effectivePriority);
    const topPriority = eligiblePairs[0].effectivePriority;
    const topTier = eligiblePairs.filter((p) => p.effectivePriority === topPriority);
    const pickedPair = topTier[Math.abs(bucket) % topTier.length];
    const picked = pickedPair.campaign;
    const assign = pickedPair.assignment;

    const desktopImageUrl = sanitizeAdImageUrl(assign.desktopImageUrl || picked.desktopImageUrl)!;
    const rawMobile = assign.mobileImageUrl ?? picked.mobileImageUrl;
    const mobileImageUrl = rawMobile ? sanitizeAdImageUrl(rawMobile) : null;
    const destinationUrl = sanitizeAdDestinationUrl(picked.destinationUrl)!;

    usedCampaignIds.add(picked.id);
    ads.push({
      campaignId: picked.id,
      slotId: slot.id,
      desktopImageUrl,
      mobileImageUrl,
      altText: (picked.altText || DEFAULT_AD_LABEL).trim() || DEFAULT_AD_LABEL,
      destinationUrl,
      label: (picked.label || DEFAULT_AD_LABEL).trim() || DEFAULT_AD_LABEL,
      priority: pickedPair.effectivePriority,
      deviceTarget: assign.deviceTarget || picked.deviceTarget,
      orientation: spec.orientation,
      desktopWidth: spec.desktopWidth,
      desktopHeight: spec.desktopHeight,
      mobileWidth: spec.mobileWidth,
      mobileHeight: spec.mobileHeight,
    });
    diagnostics.push({
      slotId: slot.id,
      eligible: true,
      selectedCampaignId: picked.id,
      suppressedReason: null,
      candidateCount: candidatePairs.length,
    });
  }

  return { ads, diagnostics };
}

export function evaluatePageAdVariants(
  config: AdCenterConfig,
  opts: Omit<EvaluateAdsOptions, "device">
): PublicAdSlotVariant[] {
  if (EXCLUDED_AD_PAGE_TYPES.has(opts.pageType) || !config.globalEnabled) {
    return [];
  }
  const desktopRes = evaluatePageAds(config, { ...opts, device: "desktop" });
  const mobileRes = evaluatePageAds(config, { ...opts, device: "mobile" });

  const desktopBySlot = new Map(desktopRes.ads.map((a) => [a.slotId, a]));
  const mobileBySlot = new Map(mobileRes.ads.map((a) => [a.slotId, a]));
  const slotIds = new Set<AdSlotId>([
    ...Array.from(desktopBySlot.keys()),
    ...Array.from(mobileBySlot.keys()),
  ]);

  return Array.from(slotIds).map((slotId) => ({
    slotId,
    desktop: desktopBySlot.get(slotId) || null,
    mobile: mobileBySlot.get(slotId) || null,
  }));
}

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

export function verifyAdCreativeMagicBytes(bytes: Uint8Array): "image/webp" | "image/jpeg" | "image/png" | null {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function validateAdCampaignSchedule(input: {
  status: AdCampaignStatus;
  startAt?: string | null;
  endAt?: string | null;
}): { ok: boolean; error?: string } {
  const startRaw = input.startAt ? input.startAt.trim() : "";
  const endRaw = input.endAt ? input.endAt.trim() : "";
  const startMs = startRaw ? Date.parse(startRaw) : NaN;
  const endMs = endRaw ? Date.parse(endRaw) : NaN;

  if (startRaw && Number.isNaN(startMs)) {
    return { ok: false, error: "Invalid startAt ISO date/time." };
  }
  if (endRaw && Number.isNaN(endMs)) {
    return { ok: false, error: "Invalid endAt ISO date/time." };
  }
  if (input.status === "scheduled" && !startRaw) {
    return { ok: false, error: "Scheduled campaigns require a valid startAt date/time." };
  }
  if (startRaw && endRaw && endMs <= startMs) {
    return { ok: false, error: "endAt must be strictly after startAt." };
  }
  return { ok: true };
}

export function splitArticleMarkdownForInlineAd(
  content: string,
  minParagraphs = 4
): [string, string] | null {
  if (!content || typeof content !== "string") return null;
  const normalized = content.replace(/\r\n/g, "\n").trim();
  if (!normalized) return null;
  const blocks = normalized.split(/\n{2,}/);
  const idx = findSafeInArticleParagraphIndex(blocks, minParagraphs);
  if (idx < 0) return null;
  const before = blocks.slice(0, idx + 1).join("\n\n");
  const after = blocks.slice(idx + 1).join("\n\n");
  if (!before.trim() || !after.trim()) return null;
  return [before, after];
}

export function buildAdReportCsv(campaigns: AdCampaign[]): string {
  const header = [
    "Campaign ID",
    "Name",
    "Primary Slot",
    "Assigned Slots",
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
    const assigned = getCampaignAssignments(c).map((a) => a.slotId).join("|");
    return [
      c.id,
      c.name,
      c.slotId,
      assigned,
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
