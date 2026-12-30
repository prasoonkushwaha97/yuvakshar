"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  buildAdReportCsv,
  createDefaultAdCenterConfig,
  evaluateCampaignEligibility,
  evaluatePageAds,
  evaluatePageAdVariants,
  getCampaignAssignments,
  isAllowedAdCreativeMime,
  normalizeAdCenterConfig,
  sanitizeAdDestinationUrl,
  sanitizeAdImageUrl,
  validateAdCampaignSchedule,
  verifyAdCreativeMagicBytes,
  type AdCampaign,
  type AdCampaignStatus,
  type AdCenterConfig,
  type AdDeviceTarget,
  type AdEligibilityDiagnostics,
  type AdPageCaps,
  type AdPageType,
  type AdPrivateAdvertiser,
  type AdSlotId,
  type PublicAdSlotVariant,
  type PublicRenderableAd,
} from "@/lib/ads/adEngine";

const CONFIG_KEY = "ad_center_config";
const PRIVATE_ADVERTISERS_KEY = "ad_center_private_advertisers";

async function loadRawConfig(): Promise<AdCenterConfig> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", CONFIG_KEY)
      .maybeSingle();

    if (error || !data?.value) return createDefaultAdCenterConfig();
    return normalizeAdCenterConfig(data.value);
  } catch {
    return createDefaultAdCenterConfig();
  }
}

async function saveRawConfig(config: AdCenterConfig): Promise<{ ok: boolean; error?: string }> {
  const next: AdCenterConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: CONFIG_KEY,
      value: next,
      description: "Yuvakshar Ad Center runtime configuration (non-private)",
      group_name: "ads",
      is_public: false,
      updated_at: next.updatedAt,
    },
    { onConflict: "key" }
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  revalidatePath("/magazine");
  revalidatePath("/admin/cms/ads");
  return { ok: true };
}

async function loadPrivateAdvertisers(): Promise<AdPrivateAdvertiser[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", PRIVATE_ADVERTISERS_KEY)
      .maybeSingle();
    if (error || !Array.isArray(data?.value)) return [];
    return data.value as AdPrivateAdvertiser[];
  } catch {
    return [];
  }
}

async function savePrivateAdvertisers(list: AdPrivateAdvertiser[]): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: PRIVATE_ADVERTISERS_KEY,
      value: list,
      description: "Private advertiser CRM records (Founder/Admin server-only)",
      group_name: "ads_private",
      is_public: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/**
 * Public read projection for server-rendered pages.
 * NEVER returns advertiser contact info or unpublished/inactive campaigns.
 * Always fails closed to [] on any error.
 */
export async function getPublicEligibleAds(
  pageType: AdPageType,
  opts?: { categorySlug?: string | null; wordCount?: number }
): Promise<PublicRenderableAd[]> {
  try {
    const config = await loadRawConfig();
    if (!config.globalEnabled) return [];
    const result = evaluatePageAds(config, {
      pageType,
      categorySlug: opts?.categorySlug ?? null,
      wordCount: opts?.wordCount ?? 0,
      device: "all",
    });
    return result.ads;
  } catch {
    return [];
  }
}

/**
 * Returns independent desktop/mobile evaluations per slot so device-only targeting,
 * priority fallbacks, and page caps remain exact without busting ISR caches on User-Agent.
 */
export async function getPublicEligibleAdVariants(
  pageType: AdPageType,
  opts?: { categorySlug?: string | null; wordCount?: number }
): Promise<PublicAdSlotVariant[]> {
  try {
    const config = await loadRawConfig();
    if (!config.globalEnabled) return [];
    return evaluatePageAdVariants(config, {
      pageType,
      categorySlug: opts?.categorySlug ?? null,
      wordCount: opts?.wordCount ?? 0,
    });
  } catch {
    return [];
  }
}

export async function getAdCenterAdminState(): Promise<{
  config: AdCenterConfig;
  advertisers: AdPrivateAdvertiser[];
  diagnostics: Record<"homepage" | "article" | "magazine_listing", AdEligibilityDiagnostics[]>;
}> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized");
  }
  const [config, advertisers] = await Promise.all([loadRawConfig(), loadPrivateAdvertisers()]);

  // Read separated atomic daily metrics when migration 062 is present
  try {
    const { data: metricRows } = await supabaseAdmin
      .from("ad_metric_daily")
      .select("campaign_id, impressions, viewable_impressions, clicks");
    if (Array.isArray(metricRows) && metricRows.length > 0) {
      const totals = new Map<string, { imp: number; view: number; clk: number }>();
      for (const r of metricRows) {
        const cid = String(r.campaign_id);
        const cur = totals.get(cid) || { imp: 0, view: 0, clk: 0 };
        cur.imp += Number(r.impressions || 0);
        cur.view += Number(r.viewable_impressions || 0);
        cur.clk += Number(r.clicks || 0);
        totals.set(cid, cur);
      }
      for (const c of config.campaigns) {
        const t = totals.get(c.id);
        if (t) {
          c.impressions = t.imp;
          c.viewableImpressions = t.view;
          c.clicks = t.clk;
        }
      }
    }
  } catch {
    // Migration 062 not yet applied on this environment; keep baseline 0 counts cleanly
  }

  return {
    config,
    advertisers,
    diagnostics: {
      homepage: evaluatePageAds(config, { pageType: "homepage" }).diagnostics,
      article: evaluatePageAds(config, { pageType: "article" }).diagnostics,
      magazine_listing: evaluatePageAds(config, { pageType: "magazine_listing" }).diagnostics,
    },
  };
}

export async function setAdGlobalEnabled(enabled: boolean): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  config.globalEnabled = Boolean(enabled);
  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction(
    enabled ? "AD_GLOBAL_ENABLED" : "AD_GLOBAL_DISABLED",
    "ad_center",
    "global"
  ).catch(() => {});

  return { success: true };
}

export async function updateAdSlot(
  slotId: AdSlotId,
  patch: { enabled?: boolean; priority?: number }
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  const slot = config.slots[slotId];
  if (!slot) return { success: false, error: "Invalid slot ID" };

  if (typeof patch.enabled === "boolean") slot.enabled = patch.enabled;
  if (patch.priority !== undefined && Number.isFinite(Number(patch.priority))) {
    slot.priority = Math.max(0, Math.min(1000, Math.floor(Number(patch.priority))));
  }

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction("AD_SLOT_UPDATED", "ad_slot", slotId, patch).catch(() => {});

  return { success: true };
}

export async function updateAdPageCaps(caps: Partial<AdPageCaps>): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  config.pageCaps = normalizeAdCenterConfig({ ...config, pageCaps: { ...config.pageCaps, ...caps } }).pageCaps;
  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };
  return { success: true };
}

export async function saveAdCampaign(input: {
  id?: string;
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
  excludedCategories?: string[];
  startAt?: string | null;
  endAt?: string | null;
}): Promise<{ success: boolean; error?: string; campaign?: AdCampaign }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const dest = sanitizeAdDestinationUrl(input.destinationUrl);
  if (!dest) return { success: false, error: "Invalid or unsafe destination URL (only http/https or relative paths allowed)" };

  const deskImg = sanitizeAdImageUrl(input.desktopImageUrl);
  if (!deskImg) return { success: false, error: "Invalid desktop creative image URL" };

  const mobImg = input.mobileImageUrl ? sanitizeAdImageUrl(input.mobileImageUrl) : null;
  if (input.mobileImageUrl && !mobImg) return { success: false, error: "Invalid mobile creative image URL" };

  const scheduleCheck = validateAdCampaignSchedule({
    status: input.status,
    startAt: input.startAt,
    endAt: input.endAt,
  });
  if (!scheduleCheck.ok) {
    return { success: false, error: scheduleCheck.error || "Invalid campaign schedule" };
  }

  const config = await loadRawConfig();
  if (!(input.slotId in config.slots)) return { success: false, error: "Invalid slot ID" };

  const now = new Date().toISOString();
  const existingIdx = input.id ? config.campaigns.findIndex((c) => c.id === input.id) : -1;
  const existing = existingIdx >= 0 ? config.campaigns[existingIdx] : null;

  const campaign: AdCampaign = {
    id: existing?.id || crypto.randomUUID(),
    advertiserId: input.advertiserId || null,
    name: input.name.trim().slice(0, 120) || "Untitled Campaign",
    slotId: input.slotId,
    status: input.status,
    priority: Math.max(0, Math.min(1000, Math.floor(Number(input.priority) || 10))),
    desktopImageUrl: deskImg,
    mobileImageUrl: mobImg,
    altText: (input.altText || "विज्ञापन").trim().slice(0, 160),
    destinationUrl: dest,
    label: (input.label || "विज्ञापन").trim().slice(0, 40) || "विज्ञापन",
    deviceTarget: input.deviceTarget,
    excludedCategories: (input.excludedCategories || []).map((c) => c.trim()).filter(Boolean),
    startAt: input.startAt || null,
    endAt: input.endAt || null,
    impressions: existing?.impressions || 0,
    viewableImpressions: existing?.viewableImpressions || 0,
    clicks: existing?.clicks || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    config.campaigns[existingIdx] = campaign;
  } else {
    config.campaigns.unshift(campaign);
  }

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction(
    existing ? "AD_CAMPAIGN_UPDATED" : "AD_CAMPAIGN_CREATED",
    "ad_campaign",
    campaign.id,
    { slotId: campaign.slotId, status: campaign.status }
  ).catch(() => {});

  return { success: true, campaign };
}

export async function deleteAdCampaign(id: string): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  config.campaigns = config.campaigns.filter((c) => c.id !== id);
  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };
  return { success: true };
}

export async function savePrivateAdvertiser(input: {
  id?: string;
  name: string;
  company?: string;
  contactEmail?: string;
  contactPhone?: string;
  notes?: string;
  status?: "active" | "paused" | "archived";
}): Promise<{ success: boolean; error?: string; advertiser?: AdPrivateAdvertiser }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const list = await loadPrivateAdvertisers();
  const idx = input.id ? list.findIndex((a) => a.id === input.id) : -1;
  const adv: AdPrivateAdvertiser = {
    id: idx >= 0 ? list[idx].id : crypto.randomUUID(),
    name: input.name.trim().slice(0, 120),
    company: input.company?.trim().slice(0, 120) || "",
    contactEmail: input.contactEmail?.trim().slice(0, 160) || "",
    contactPhone: input.contactPhone?.trim().slice(0, 40) || "",
    notes: input.notes?.trim().slice(0, 500) || "",
    status: input.status || "active",
    createdAt: idx >= 0 ? list[idx].createdAt : new Date().toISOString(),
  };

  if (idx >= 0) list[idx] = adv;
  else list.unshift(adv);

  const res = await savePrivateAdvertisers(list);
  if (!res.ok) return { success: false, error: res.error };
  return { success: true, advertiser: adv };
}

export async function uploadAdCreative(formData: FormData): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const file = formData.get("file");
  if (!(file instanceof File)) return { success: false, error: "No file provided" };
  if (!isAllowedAdCreativeMime(file.type)) {
    return { success: false, error: "Only WebP, JPEG, or PNG images are allowed for ad creatives." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { success: false, error: "Ad creative must be 2 MB or smaller." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = verifyAdCreativeMagicBytes(new Uint8Array(buffer));
  if (!detectedMime) {
    return {
      success: false,
      error: "File signature check failed: upload a genuine WebP, JPEG, or PNG image.",
    };
  }

  const ext = detectedMime === "image/webp" ? "webp" : detectedMime === "image/png" ? "png" : "jpg";
  const path = `ads/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { error } = await supabaseAdmin.storage
    .from("yuvakshar-media")
    .upload(path, buffer, {
      contentType: detectedMime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) return { success: false, error: error.message };

  const { data: pub } = supabaseAdmin.storage.from("yuvakshar-media").getPublicUrl(path);
  return { success: true, url: pub.publicUrl };
}

export async function exportAdReportCsvAction(): Promise<{ success: boolean; csv?: string; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const state = await getAdCenterAdminState();
  return { success: true, csv: buildAdReportCsv(state.config.campaigns) };
}

export async function updateAdDeviceControls(patch: {
  desktopEnabled?: boolean;
  mobileEnabled?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  if (typeof patch.desktopEnabled === "boolean") config.desktopEnabled = patch.desktopEnabled;
  if (typeof patch.mobileEnabled === "boolean") config.mobileEnabled = patch.mobileEnabled;

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction("AD_DEVICE_CONTROLS_UPDATED", "ad_center", "global", patch).catch(() => {});
  return { success: true };
}

export async function toggleAdCampaignStatus(
  campaignId: string,
  status: AdCampaignStatus
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  if (!campaignId || typeof campaignId !== "string") {
    return { success: false, error: "अमान्य विज्ञापन आईडी।" };
  }
  const allowed: AdCampaignStatus[] = ["active", "paused", "draft", "archived"];
  if (!allowed.includes(status)) {
    return { success: false, error: "अमान्य विज्ञापन स्थिति।" };
  }

  const config = await loadRawConfig();
  const idx = config.campaigns.findIndex((c) => c.id === campaignId);
  if (idx < 0) return { success: false, error: "विज्ञापन नहीं मिला।" };

  config.campaigns[idx] = {
    ...config.campaigns[idx],
    status,
    updatedAt: new Date().toISOString(),
  };

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction("AD_CAMPAIGN_STATUS_UPDATED", "ad_campaign", campaignId, { status }).catch(() => {});
  return { success: true };
}

export async function toggleAdAssignmentEnabled(
  campaignId: string,
  slotId: AdSlotId,
  enabled: boolean
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  const idx = config.campaigns.findIndex((c) => c.id === campaignId);
  if (idx < 0) return { success: false, error: "विज्ञापन नहीं मिला।" };

  const campaign = config.campaigns[idx];
  const assignments = getCampaignAssignments(campaign);
  const aIdx = assignments.findIndex((a) => a.slotId === slotId);
  if (aIdx < 0) return { success: false, error: "यह स्लॉट असाइनमेंट नहीं मिला।" };

  assignments[aIdx] = { ...assignments[aIdx], enabled: Boolean(enabled) };
  config.campaigns[idx] = {
    ...campaign,
    assignments,
    updatedAt: new Date().toISOString(),
  };

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction("AD_ASSIGNMENT_TOGGLED", "ad_campaign", campaignId, { slotId, enabled }).catch(() => {});
  return { success: true };
}

export async function removeAdAssignment(
  campaignId: string,
  slotId: AdSlotId
): Promise<{ success: boolean; error?: string }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) return { success: false, error: "Unauthorized" };

  const config = await loadRawConfig();
  const idx = config.campaigns.findIndex((c) => c.id === campaignId);
  if (idx < 0) return { success: false, error: "विज्ञापन नहीं मिला।" };

  const campaign = config.campaigns[idx];
  const assignments = getCampaignAssignments(campaign).filter((a) => a.slotId !== slotId);
  config.campaigns[idx] = {
    ...campaign,
    slotId: assignments[0]?.slotId || campaign.slotId,
    assignments,
    updatedAt: new Date().toISOString(),
  };

  const res = await saveRawConfig(config);
  if (!res.ok) return { success: false, error: res.error };

  logGovernanceAction("AD_ASSIGNMENT_REMOVED", "ad_campaign", campaignId, { slotId }).catch(() => {});
  return { success: true };
}

/**
 * Concurrency-safe, deduplicated, eligibility-checked first-party ad event recording.
 * NEVER writes to `site_settings` (`ad_center_config`) and NEVER triggers cache revalidation.
 */
export async function recordAdEventServer(
  campaignId: string,
  slotId: AdSlotId,
  eventType: "impression" | "viewable" | "click",
  dedupKey?: string,
  device?: "desktop" | "mobile"
): Promise<boolean> {
  if (!campaignId || typeof campaignId !== "string") return false;
  try {
    const config = await loadRawConfig();
    if (!config.globalEnabled) return false;
    const slot = config.slots[slotId];
    if (!slot || !slot.enabled) return false;
    const campaign = config.campaigns.find((item) =>
      item.id === campaignId && getCampaignAssignments(item).some((a) => a.slotId === slotId)
    );
    if (!campaign) return false;

    const eligibility = evaluateCampaignEligibility(
      campaign,
      slot,
      { pageType: slot.pageType, device: device || "all" },
      Date.now()
    );
    if (!eligibility.eligible) return false;

    const { data, error } = await supabaseAdmin.rpc("record_ad_event_atomic", {
      p_campaign_id: campaignId,
      p_slot_id: slotId,
      p_event_type: eventType,
      p_dedup_key: dedupKey ? dedupKey.slice(0, 160) : null,
      p_dedup_ttl_seconds: eventType === "click" ? 30 : 300,
    });
    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}
