"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole, requireStepUpMfaIfEnrolled } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  createDefaultAdCenterConfig,
  evaluatePageAds,
  normalizeAdCenterConfig,
  sanitizeAdDestinationUrl,
  sanitizeAdImageUrl,
  validateAdCampaignSchedule,
  type AdCampaign,
  type AdCampaignStatus,
  type AdCenterConfig,
  type AdDeviceTarget,
  type AdEligibilityDiagnostics,
  type AdPrivateAdvertiser,
  type AdSlotAssignment,
  type AdSlotId,
} from "@/lib/ads/adEngine";
import {
  computeBillingTotals,
  detectExclusiveBookingConflict,
  type AdBillingRecord,
  type AdBookingRecord,
  type AdCrmActivity,
  type AdPackage,
  type AdPaymentEntry,
  type AdRateCard,
} from "@/lib/ads/adManagerTypes";

import {
  findCreativeUsage,
  isCreativeCompatibleWithSlot,
  type AdCreativeAsset,
  type CreativeUsageRef,
} from "@/lib/ads/creativeRegistry";

const KEYS = {
  config: "ad_center_config",
  advertisers: "ad_center_private_advertisers",
  rateCards: "ad_manager_rate_cards",
  packages: "ad_manager_packages",
  bookings: "ad_manager_bookings",
  billing: "ad_manager_billing",
  activities: "ad_manager_crm_activities",
  creatives: "ad_manager_creatives",
} as const;

export interface AdDailyMetricRow {
  campaign_id: string;
  slot_id: string;
  metric_date: string;
  impressions: number;
  viewable_impressions: number;
  clicks: number;
}

export interface AdManagerV2State {
  config: AdCenterConfig;
  advertisers: AdPrivateAdvertiser[];
  rateCards: AdRateCard[];
  packages: AdPackage[];
  bookings: AdBookingRecord[];
  billing: AdBillingRecord[];
  activities: AdCrmActivity[];
  creatives: AdCreativeAsset[];
  creativeUsage: Record<string, CreativeUsageRef[]>;
  dailyMetrics: AdDailyMetricRow[];
  diagnostics: Record<"homepage" | "article" | "magazine_listing", AdEligibilityDiagnostics[]>;
}

async function readJsonSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (error || data?.value === undefined || data?.value === null) return fallback;
    return data.value as T;
  } catch {
    return fallback;
  }
}

async function writeJsonSetting<T>(key: string, value: T, description: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key,
      value,
      description,
      group_name: "ads_private",
      is_public: false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/cms/ads");
  return { ok: true };
}

async function requireAdAdmin(): Promise<void> {
  const ok = await hasAnyRole(["founder", "admin"]);
  if (!ok) throw new Error("Unauthorized");
}

export async function getAdManagerV2State(): Promise<AdManagerV2State> {
  await requireAdAdmin();

  const [settingsRes, metricsRes] = await Promise.all([
    supabaseAdmin
      .from("site_settings")
      .select("key, value")
      .in("key", Object.values(KEYS)),
    supabaseAdmin
      .from("ad_metric_daily")
      .select("campaign_id, slot_id, metric_date, impressions, viewable_impressions, clicks")
      .order("metric_date", { ascending: true })
      .limit(5000),
  ]);

  const settingsMap = new Map<string, unknown>();
  for (const row of settingsRes.data || []) {
    if (row && typeof row.key === "string") {
      settingsMap.set(row.key, row.value);
    }
  }
  const getSetting = <T,>(key: string, fallback: T): T => {
    const val = settingsMap.get(key);
    return val === undefined || val === null ? fallback : (val as T);
  };

  const rawConfig = getSetting<unknown>(KEYS.config, null);
  const advertisers = getSetting<AdPrivateAdvertiser[]>(KEYS.advertisers, []);
  const rateCards = getSetting<AdRateCard[]>(KEYS.rateCards, []);
  const packages = getSetting<AdPackage[]>(KEYS.packages, []);
  const bookings = getSetting<AdBookingRecord[]>(KEYS.bookings, []);
  const billing = getSetting<AdBillingRecord[]>(KEYS.billing, []);
  const activities = getSetting<AdCrmActivity[]>(KEYS.activities, []);
  const creatives = getSetting<AdCreativeAsset[]>(KEYS.creatives, []);

  const config = rawConfig ? normalizeAdCenterConfig(rawConfig) : createDefaultAdCenterConfig();
  const safeCreatives = Array.isArray(creatives) ? creatives : [];
  const dailyMetrics: AdDailyMetricRow[] = Array.isArray(metricsRes?.data)
    ? metricsRes.data.map((r) => ({
        campaign_id: String(r.campaign_id),
        slot_id: String(r.slot_id),
        metric_date: String(r.metric_date),
        impressions: Number(r.impressions || 0),
        viewable_impressions: Number(r.viewable_impressions || 0),
        clicks: Number(r.clicks || 0),
      }))
    : [];

  // Roll up real atomic daily totals onto campaign objects
  const totals = new Map<string, { imp: number; view: number; clk: number }>();
  for (const r of dailyMetrics) {
    const cur = totals.get(r.campaign_id) || { imp: 0, view: 0, clk: 0 };
    cur.imp += r.impressions;
    cur.view += r.viewable_impressions;
    cur.clk += r.clicks;
    totals.set(r.campaign_id, cur);
  }
  for (const c of config.campaigns) {
    const t = totals.get(c.id);
    if (t) {
      c.impressions = t.imp;
      c.viewableImpressions = t.view;
      c.clicks = t.clk;
    }
  }

  const creativeUsage: Record<string, CreativeUsageRef[]> = {};
  for (const cr of safeCreatives) {
    creativeUsage[cr.id] = findCreativeUsage(cr, config.campaigns);
  }

  return {
    config,
    advertisers: Array.isArray(advertisers) ? advertisers : [],
    rateCards: Array.isArray(rateCards) ? rateCards : [],
    packages: Array.isArray(packages) ? packages : [],
    bookings: Array.isArray(bookings) ? bookings : [],
    billing: Array.isArray(billing) ? billing : [],
    activities: Array.isArray(activities) ? activities : [],
    creatives: safeCreatives,
    creativeUsage,
    dailyMetrics,
    diagnostics: {
      homepage: evaluatePageAds(config, { pageType: "homepage" }).diagnostics,
      article: evaluatePageAds(config, { pageType: "article" }).diagnostics,
      magazine_listing: evaluatePageAds(config, { pageType: "magazine_listing" }).diagnostics,
    },
  };
}

export async function saveMultiSlotAdCampaign(input: {
  id?: string;
  advertiserId?: string | null;
  name: string;
  slotId: AdSlotId;
  assignments: AdSlotAssignment[];
  status: AdCampaignStatus;
  priority: number;
  desktopImageUrl: string;
  mobileImageUrl?: string | null;
  altText: string;
  destinationUrl: string;
  label?: string;
  deviceTarget: AdDeviceTarget;
  excludedCategories?: string[];
  targetCategories?: string[];
  allowRepeatOnPage?: boolean;
  adType?: AdCampaign["adType"];
  commercialRef?: string;
  internalNotes?: string;
  startAt?: string | null;
  endAt?: string | null;
}): Promise<{ success: boolean; error?: string; campaign?: AdCampaign }> {
  await requireAdAdmin();

  const dest = sanitizeAdDestinationUrl(input.destinationUrl);
  if (!dest) return { success: false, error: "अमान्य या असुरक्षित गंतव्य URL।" };
  const deskImg = sanitizeAdImageUrl(input.desktopImageUrl);
  if (!deskImg) return { success: false, error: "अमान्य डेस्कटॉप क्रिएटिव URL।" };
  const mobImg = input.mobileImageUrl ? sanitizeAdImageUrl(input.mobileImageUrl) : null;
  const sched = validateAdCampaignSchedule({ status: input.status, startAt: input.startAt, endAt: input.endAt });
  if (!sched.ok) return { success: false, error: sched.error };

  const [raw, rawCreatives] = await Promise.all([
    readJsonSetting<unknown>(KEYS.config, null),
    readJsonSetting<AdCreativeAsset[]>(KEYS.creatives, []),
  ]);
  const config = raw ? normalizeAdCenterConfig(raw) : createDefaultAdCenterConfig();
  const creativeMap = new Map<string, AdCreativeAsset>(
    (Array.isArray(rawCreatives) ? rawCreatives : []).map((cr) => [cr.id, cr])
  );

  const now = new Date().toISOString();
  const idx = input.id ? config.campaigns.findIndex((c) => c.id === input.id) : -1;
  const existing = idx >= 0 ? config.campaigns[idx] : null;

  const cleanAssignments: AdSlotAssignment[] = [];
  for (const a of input.assignments || []) {
    if (!a || !(a.slotId in config.slots)) continue;
    const slot = config.slots[a.slotId];

    let desktopUrl = a.desktopImageUrl ? sanitizeAdImageUrl(a.desktopImageUrl) : deskImg;
    let mobileUrl = a.mobileImageUrl ? sanitizeAdImageUrl(a.mobileImageUrl) : mobImg;
    const desktopCreativeId = a.desktopCreativeId || null;
    const mobileCreativeId = a.mobileCreativeId || null;

    if (desktopCreativeId) {
      const cr = creativeMap.get(desktopCreativeId);
      if (!cr) return { success: false, error: `डेस्कटॉप क्रिएटिव नहीं मिला (${a.slotId})।` };
      if (cr.status === "archived") return { success: false, error: `संग्रहित (Archived) क्रिएटिव असाइन नहीं किया जा सकता (${a.slotId})।` };
      const compat = isCreativeCompatibleWithSlot(cr, a.slotId, "desktop");
      if (!compat.compatible) return { success: false, error: compat.reasonHi || compat.reasonEn };
      desktopUrl = cr.publicUrl;
    }

    if (mobileCreativeId) {
      if (!slot.mobileSupported) {
        return { success: false, error: `${a.slotId} स्लॉट मोबाइल विज्ञापनों का समर्थन नहीं करता।` };
      }
      const cr = creativeMap.get(mobileCreativeId);
      if (!cr) return { success: false, error: `मोबाइल क्रिएटिव नहीं मिला (${a.slotId})।` };
      if (cr.status === "archived") return { success: false, error: `संग्रहित (Archived) क्रिएटिव असाइन नहीं किया जा सकता (${a.slotId})।` };
      const compat = isCreativeCompatibleWithSlot(cr, a.slotId, "mobile");
      if (!compat.compatible) return { success: false, error: compat.reasonHi || compat.reasonEn };
      mobileUrl = cr.publicUrl;
    }

    cleanAssignments.push({
      slotId: a.slotId,
      enabled: Boolean(a.enabled),
      deviceTarget: a.deviceTarget || input.deviceTarget,
      desktopImageUrl: desktopUrl || deskImg,
      mobileImageUrl: slot.mobileSupported ? mobileUrl : null,
      desktopCreativeId,
      mobileCreativeId: slot.mobileSupported ? mobileCreativeId : null,
      desktopEnabled: typeof a.desktopEnabled === "boolean" ? a.desktopEnabled : true,
      mobileEnabled: slot.mobileSupported
        ? typeof a.mobileEnabled === "boolean"
          ? a.mobileEnabled
          : Boolean(mobileUrl)
        : false,
      priority: Number.isFinite(Number(a.priority)) ? Number(a.priority) : input.priority,
      preset: a.preset,
    });
  }

  if (cleanAssignments.length === 0) {
    cleanAssignments.push({
      slotId: input.slotId,
      enabled: true,
      deviceTarget: input.deviceTarget,
      desktopImageUrl: deskImg,
      mobileImageUrl: mobImg,
      priority: input.priority,
    });
  }

  const campaign: AdCampaign = {
    id: existing?.id || crypto.randomUUID(),
    advertiserId: input.advertiserId || null,
    name: input.name.trim().slice(0, 140) || "Untitled Campaign",
    slotId: cleanAssignments[0].slotId,
    assignments: cleanAssignments,
    status: input.status,
    priority: Math.max(0, Math.min(1000, Math.floor(Number(input.priority) || 10))),
    desktopImageUrl: deskImg,
    mobileImageUrl: mobImg,
    altText: (input.altText || "विज्ञापन").trim().slice(0, 160),
    destinationUrl: dest,
    label: (input.label || "विज्ञापन").trim().slice(0, 40) || "विज्ञापन",
    deviceTarget: input.deviceTarget,
    excludedCategories: (input.excludedCategories || []).filter(Boolean),
    targetCategories: (input.targetCategories || []).filter(Boolean),
    allowRepeatOnPage: Boolean(input.allowRepeatOnPage),
    adType: input.adType || "display",
    commercialRef: input.commercialRef?.trim().slice(0, 120) || "",
    internalNotes: input.internalNotes?.trim().slice(0, 600) || "",
    startAt: input.startAt || null,
    endAt: input.endAt || null,
    impressions: existing?.impressions || 0,
    viewableImpressions: existing?.viewableImpressions || 0,
    clicks: existing?.clicks || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (idx >= 0) config.campaigns[idx] = campaign;
  else config.campaigns.unshift(campaign);

  config.updatedAt = now;
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: KEYS.config,
      value: config,
      description: "Yuvakshar Ad Manager 2.0 runtime configuration",
      group_name: "ads",
      is_public: false,
      updated_at: now,
    },
    { onConflict: "key" }
  );
  if (error) return { success: false, error: error.message };

  logGovernanceAction(
    existing ? "AD_CAMPAIGN_UPDATED" : "AD_CAMPAIGN_CREATED",
    "ad_campaign",
    campaign.id,
    { slots: cleanAssignments.map((a) => a.slotId), status: campaign.status }
  ).catch(() => {});

  revalidatePath("/", "layout");
  revalidatePath("/magazine");
  revalidatePath("/publications");
  revalidatePath("/admin/cms/ads");
  return { success: true, campaign };
}

export async function saveRateCardAction(input: Omit<AdRateCard, "id" | "version" | "updatedAt"> & { id?: string }) {
  await requireAdAdmin();
  const list = await readJsonSetting<AdRateCard[]>(KEYS.rateCards, []);
  const now = new Date().toISOString();
  const idx = input.id ? list.findIndex((r) => r.id === input.id) : -1;
  const record: AdRateCard = {
    id: idx >= 0 ? list[idx].id : crypto.randomUUID(),
    slotId: input.slotId,
    device: input.device,
    unit: input.unit,
    amountPaise: Math.max(0, Math.round(Number(input.amountPaise || 0))),
    currency: "INR",
    version: idx >= 0 ? list[idx].version + 1 : 1,
    effectiveFrom: input.effectiveFrom || now,
    active: input.active,
    notes: input.notes?.trim().slice(0, 300) || "",
    updatedAt: now,
  };
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  const res = await writeJsonSetting(KEYS.rateCards, list, "Ad Manager 2.0 rate cards (server-only)");
  if (!res.ok) return { success: false, error: res.error };
  logGovernanceAction("AD_RATE_CARD_SAVED", "ad_rate_card", record.id, { slotId: record.slotId, version: record.version }).catch(() => {});
  return { success: true, rateCard: record };
}

export async function saveAdPackageAction(input: Omit<AdPackage, "id" | "createdAt"> & { id?: string }) {
  await requireAdAdmin();
  const list = await readJsonSetting<AdPackage[]>(KEYS.packages, []);
  const idx = input.id ? list.findIndex((p) => p.id === input.id) : -1;
  const record: AdPackage = {
    id: idx >= 0 ? list[idx].id : crypto.randomUUID(),
    name: input.name.trim().slice(0, 120),
    slotIds: input.slotIds,
    durationDays: Math.max(1, Math.floor(Number(input.durationDays) || 30)),
    device: input.device,
    pricePaise: Math.max(0, Math.round(Number(input.pricePaise || 0))),
    currency: "INR",
    description: input.description?.trim().slice(0, 400) || "",
    active: input.active,
    createdAt: idx >= 0 ? list[idx].createdAt : new Date().toISOString(),
  };
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  const res = await writeJsonSetting(KEYS.packages, list, "Ad Manager 2.0 packages (server-only)");
  return res.ok ? { success: true, pkg: record } : { success: false, error: res.error };
}

export async function saveBookingAction(input: Omit<AdBookingRecord, "id" | "createdAt"> & { id?: string }) {
  await requireAdAdmin();
  const list = await readJsonSetting<AdBookingRecord[]>(KEYS.bookings, []);
  const conflict = detectExclusiveBookingConflict(list, input);
  if (conflict) {
    return {
      success: false,
      error: `एक्सक्लूसिव बुकिंग टकराव: "${conflict.title}" पहले से ${conflict.slotId} पर आरक्षित है।`,
    };
  }
  const idx = input.id ? list.findIndex((b) => b.id === input.id) : -1;
  const record: AdBookingRecord = {
    id: idx >= 0 ? list[idx].id : crypto.randomUUID(),
    campaignId: input.campaignId || null,
    advertiserId: input.advertiserId || null,
    title: input.title.trim().slice(0, 140),
    slotId: input.slotId,
    device: input.device,
    startAt: input.startAt,
    endAt: input.endAt,
    isExclusive: Boolean(input.isExclusive),
    status: input.status,
    proposalStatus: input.proposalStatus || "accepted",
    agreedPricePaise: input.agreedPricePaise ? Math.max(0, Math.round(input.agreedPricePaise)) : 0,
    notes: input.notes?.trim().slice(0, 400) || "",
    createdAt: idx >= 0 ? list[idx].createdAt : new Date().toISOString(),
  };
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  const res = await writeJsonSetting(KEYS.bookings, list, "Ad Manager 2.0 bookings (server-only)");
  if (!res.ok) return { success: false, error: res.error };
  logGovernanceAction("AD_BOOKING_SAVED", "ad_booking", record.id, { slotId: record.slotId, isExclusive: record.isExclusive }).catch(() => {});
  return { success: true, booking: record };
}

export async function saveBillingRecordAction(input: {
  id?: string;
  advertiserId?: string | null;
  campaignId?: string | null;
  invoiceNumber: string;
  description: string;
  agreedAmountPaise: number;
  billedAmountPaise: number;
  dueDate?: string | null;
  status?: AdBillingRecord["status"];
}) {
  await requireAdAdmin();
  const list = await readJsonSetting<AdBillingRecord[]>(KEYS.billing, []);
  const now = new Date().toISOString();
  const idx = input.id ? list.findIndex((b) => b.id === input.id) : -1;
  const existing = idx >= 0 ? list[idx] : null;
  const base: AdBillingRecord = {
    id: existing?.id || crypto.randomUUID(),
    advertiserId: input.advertiserId || null,
    campaignId: input.campaignId || null,
    invoiceNumber: input.invoiceNumber.trim().slice(0, 60) || `INV-${Date.now().toString().slice(-6)}`,
    description: input.description.trim().slice(0, 240),
    agreedAmountPaise: Math.max(0, Math.round(Number(input.agreedAmountPaise || 0))),
    billedAmountPaise: Math.max(0, Math.round(Number(input.billedAmountPaise || 0))),
    dueDate: input.dueDate || null,
    status: input.status || existing?.status || "unpaid",
    payments: existing?.payments || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  base.status = computeBillingTotals(base).computedStatus;
  if (idx >= 0) list[idx] = base;
  else list.unshift(base);
  const res = await writeJsonSetting(KEYS.billing, list, "Ad Manager 2.0 billing records (server-only)");
  if (!res.ok) return { success: false, error: res.error };
  logGovernanceAction("AD_BILLING_SAVED", "ad_billing", base.id, { invoiceNumber: base.invoiceNumber }).catch(() => {});
  return { success: true, billing: base };
}

export async function addPaymentEntryAction(billingId: string, entry: Omit<AdPaymentEntry, "id">) {
  await requireAdAdmin();
  const mfa = await requireStepUpMfaIfEnrolled();
  if (!mfa.ok) return { success: false, error: mfa.errorHi || "MFA verification required." };

  const list = await readJsonSetting<AdBillingRecord[]>(KEYS.billing, []);
  const idx = list.findIndex((b) => b.id === billingId);
  if (idx < 0) return { success: false, error: "इनवॉइस रिकॉर्ड नहीं मिला।" };

  const payment: AdPaymentEntry = {
    id: crypto.randomUUID(),
    amountPaise: Math.max(0, Math.round(Number(entry.amountPaise || 0))),
    type: entry.type,
    method: entry.method,
    reference: entry.reference?.trim().slice(0, 100) || "",
    paidAt: entry.paidAt || new Date().toISOString(),
    notes: entry.notes?.trim().slice(0, 300) || "",
  };
  list[idx].payments.push(payment);
  list[idx].status = computeBillingTotals(list[idx]).computedStatus;
  list[idx].updatedAt = new Date().toISOString();

  const res = await writeJsonSetting(KEYS.billing, list, "Ad Manager 2.0 billing records (server-only)");
  if (!res.ok) return { success: false, error: res.error };
  logGovernanceAction("AD_PAYMENT_RECORDED", "ad_billing", billingId, { type: payment.type, amountPaise: payment.amountPaise }).catch(() => {});
  return { success: true, billing: list[idx] };
}

export async function addCrmActivityAction(input: Omit<AdCrmActivity, "id" | "createdAt">) {
  await requireAdAdmin();
  const list = await readJsonSetting<AdCrmActivity[]>(KEYS.activities, []);
  const act: AdCrmActivity = {
    id: crypto.randomUUID(),
    advertiserId: input.advertiserId,
    type: input.type,
    summary: input.summary.trim().slice(0, 500),
    createdAt: new Date().toISOString(),
    actorName: input.actorName?.slice(0, 80) || "Admin",
  };
  list.unshift(act);
  const res = await writeJsonSetting(KEYS.activities, list.slice(0, 500), "Ad Manager 2.0 CRM activity log (server-only)");
  return res.ok ? { success: true, activity: act } : { success: false, error: res.error };
}
