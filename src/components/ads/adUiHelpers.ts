import {
  AD_SLOT_SPECS,
  ALL_AD_SLOT_IDS,
  getCampaignAssignments,
  type AdCampaign,
  type AdCenterConfig,
  type AdSlotId,
} from "@/lib/ads/adEngine";
import {
  CREATIVE_SIZE_REGISTRY,
  type AdCreativeAsset,
  type CreativeDevice,
} from "@/lib/ads/creativeRegistry";

export type AdPageGroup = "homepage" | "article" | "magazine_listing";

export const PAGE_LABELS_HI: Record<AdPageGroup, string> = {
  homepage: "होमपेज",
  article: "लेख पृष्ठ",
  magazine_listing: "प्रकाशन सूची",
};

export function simplifyAspectRatio(width: number, height: number): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(w, h);
  return `${w / d}:${h / d}`;
}

export function extractHostname(url: string | null | undefined): string {
  if (!url) return "";
  try {
    if (url.startsWith("/")) return url;
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatRelativeDateHi(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("hi-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export interface CampaignSummaryCounts {
  creativeCount: number;
  slotCount: number;
  thumbnailUrl: string | null;
}

export function summarizeCampaign(
  campaign: AdCampaign,
  creativeById: Map<string, AdCreativeAsset>
): CampaignSummaryCounts {
  const assignments = getCampaignAssignments(campaign);
  const creativeKeys = new Set<string>();
  const slotIds = new Set<AdSlotId>();

  for (const a of assignments) {
    slotIds.add(a.slotId);
    if (a.desktopCreativeId) creativeKeys.add(`id:${a.desktopCreativeId}`);
    else if (a.desktopImageUrl) creativeKeys.add(`url:${a.desktopImageUrl}`);
    if (a.mobileCreativeId) creativeKeys.add(`id:${a.mobileCreativeId}`);
    else if (a.mobileImageUrl) creativeKeys.add(`url:${a.mobileImageUrl}`);
  }

  if (creativeKeys.size === 0) {
    if (campaign.desktopImageUrl) creativeKeys.add(`url:${campaign.desktopImageUrl}`);
    if (campaign.mobileImageUrl) creativeKeys.add(`url:${campaign.mobileImageUrl}`);
  }

  let thumbnailUrl = campaign.desktopImageUrl || campaign.mobileImageUrl || null;
  for (const a of assignments) {
    if (a.desktopCreativeId && creativeById.has(a.desktopCreativeId)) {
      thumbnailUrl = creativeById.get(a.desktopCreativeId)!.publicUrl;
      break;
    }
    if (a.desktopImageUrl) {
      thumbnailUrl = a.desktopImageUrl;
      break;
    }
  }

  return {
    creativeCount: creativeKeys.size,
    slotCount: slotIds.size,
    thumbnailUrl,
  };
}

export interface EffectiveDeliveryInfo {
  delivering: boolean;
  labelHi: string;
  tone: "emerald" | "amber" | "zinc";
  reasonHi: string;
}

/**
 * Evaluates a human-readable effective delivery status for a campaign
 * based on the exact delivery hierarchy:
 * Global -> Device -> Slot -> Campaign -> Assignment.
 */
export function getCampaignDeliveryStatus(
  campaign: AdCampaign,
  config: AdCenterConfig
): EffectiveDeliveryInfo {
  if (campaign.status === "draft") {
    return {
      delivering: false,
      labelHi: "ड्राफ़्ट",
      tone: "zinc",
      reasonHi: "अभी ड्राफ़्ट स्थिति में है।",
    };
  }
  if (campaign.status === "paused" || campaign.status === "archived" || campaign.status === "expired" || campaign.status === "completed") {
    return {
      delivering: false,
      labelHi: "निष्क्रिय",
      tone: "zinc",
      reasonHi: "यह विज्ञापन अभी बंद है।",
    };
  }
  if (!config.globalEnabled) {
    return {
      delivering: false,
      labelHi: "रुका हुआ",
      tone: "amber",
      reasonHi: "ग्लोबल विज्ञापन स्विच बंद है (सेटिंग्स देखें)।",
    };
  }
  if (config.desktopEnabled === false && config.mobileEnabled === false) {
    return {
      delivering: false,
      labelHi: "रुका हुआ",
      tone: "amber",
      reasonHi: "डेस्कटॉप और मोबाइल दोनों विज्ञापन बंद हैं।",
    };
  }

  const assignments = getCampaignAssignments(campaign);
  const enabledAssignments = assignments.filter((a) => a.enabled);
  if (enabledAssignments.length === 0) {
    return {
      delivering: false,
      labelHi: "कोई स्लॉट नहीं",
      tone: "amber",
      reasonHi: "कोई सक्रिय स्लॉट असाइनमेंट नहीं है।",
    };
  }

  const liveAssignments = enabledAssignments.filter((a) => Boolean(config.slots[a.slotId]?.enabled));
  if (liveAssignments.length === 0) {
    return {
      delivering: false,
      labelHi: "स्लॉट बंद",
      tone: "amber",
      reasonHi: "जुड़े हुए सभी विज्ञापन स्लॉट अभी बंद हैं।",
    };
  }

  return {
    delivering: true,
    labelHi: "लाइव",
    tone: "emerald",
    reasonHi: `${liveAssignments.length} सक्रिय स्लॉट पर प्रदर्शित होने योग्य।`,
  };
}

export interface SlotOccupancy {
  campaignId: string;
  campaignName: string;
  status: AdCampaign["status"];
  device: CreativeDevice;
  imageUrl: string | null;
  assignmentEnabled: boolean;
}

export function getSlotOccupants(
  config: AdCenterConfig,
  slotId: AdSlotId,
  excludeCampaignId?: string | null
): SlotOccupancy[] {
  const out: SlotOccupancy[] = [];
  for (const camp of config.campaigns) {
    if (excludeCampaignId && camp.id === excludeCampaignId) continue;
    const assignments = getCampaignAssignments(camp);
    for (const a of assignments) {
      if (a.slotId !== slotId) continue;
      if (a.desktopImageUrl || a.desktopCreativeId) {
        out.push({
          campaignId: camp.id,
          campaignName: camp.name,
          status: camp.status,
          device: "desktop",
          imageUrl: a.desktopImageUrl || camp.desktopImageUrl || null,
          assignmentEnabled: Boolean(a.enabled),
        });
      }
      if (AD_SLOT_SPECS[slotId].mobileSupported && (a.mobileImageUrl || a.mobileCreativeId)) {
        out.push({
          campaignId: camp.id,
          campaignName: camp.name,
          status: camp.status,
          device: "mobile",
          imageUrl: a.mobileImageUrl || camp.mobileImageUrl || null,
          assignmentEnabled: Boolean(a.enabled),
        });
      }
    }
  }
  return out;
}

export function getAllSupportedDimensionLabels(): string[] {
  return CREATIVE_SIZE_REGISTRY.map((p) => `${p.width}×${p.height}`);
}

export function getSlotLabelHi(slotId: AdSlotId): string {
  return AD_SLOT_SPECS[slotId]?.locationHi || slotId;
}

export function getSlotIdsByPage(pageType?: AdPageGroup): AdSlotId[] {
  if (!pageType) return [...ALL_AD_SLOT_IDS];
  return ALL_AD_SLOT_IDS.filter((id) => AD_SLOT_SPECS[id].pageType === pageType);
}
