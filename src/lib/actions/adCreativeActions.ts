"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";
import { logGovernanceAction } from "./governanceAuditActions";
import {
  createDefaultAdCenterConfig,
  normalizeAdCenterConfig,
  verifyAdCreativeMagicBytes,
  type AdCenterConfig,
} from "@/lib/ads/adEngine";
import {
  extractImageDimensions,
  findCreativeUsage,
  formatDimensionKey,
  type AdCreativeAsset,
  type CreativeDevice,
  type CreativeEditState,
  type CreativeFitMode,
  type CreativeUsageRef,
} from "@/lib/ads/creativeRegistry";
import {
  applySharedCreativeToCampaign,
  buildCompatibleSlotOptions,
  removeSharedCreativeAssignment,
  validateMultiSlotTargets,
  type CompatibleSlotConflict,
  type MultiSlotSelectionKey,
} from "@/lib/ads/multiSlotAssignment";
import type { AdSlotId } from "@/lib/ads/adEngine";
import type { AdBookingRecord } from "@/lib/ads/adManagerTypes";

const BOOKINGS_KEY = "ad_manager_bookings";

const CREATIVES_KEY = "ad_manager_creatives";
const CONFIG_KEY = "ad_center_config";
const PUBLISHED_BUCKET = "yuvakshar-media";
const PRIVATE_ORIGINALS_BUCKET = "publications-private";

const MAX_ORIGINAL_BYTES = 4 * 1024 * 1024; // request bodies are capped at 4.5 MB on Vercel
const MAX_PUBLISHED_BYTES = 3 * 1024 * 1024; // 3 MB

async function requireAdAdmin(): Promise<void> {
  const ok = await hasAnyRole(["founder", "admin"]);
  if (!ok) throw new Error("Unauthorized");
}

async function loadCreativesRaw(): Promise<AdCreativeAsset[]> {
  try {
    const { data, error } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", CREATIVES_KEY)
      .maybeSingle();
    if (error || !Array.isArray(data?.value)) return [];
    return data.value as AdCreativeAsset[];
  } catch {
    return [];
  }
}

async function saveCreativesRaw(list: AdCreativeAsset[]): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: CREATIVES_KEY,
      value: list,
      description: "Yuvakshar Ad Manager persistent Creative Library (metadata)",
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

async function loadConfigRaw(): Promise<AdCenterConfig> {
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

export async function getAdCreativeLibrary(): Promise<{
  creatives: AdCreativeAsset[];
  usageByCreativeId: Record<string, CreativeUsageRef[]>;
}> {
  await requireAdAdmin();
  const [creatives, config] = await Promise.all([loadCreativesRaw(), loadConfigRaw()]);
  const usageByCreativeId: Record<string, CreativeUsageRef[]> = {};
  for (const c of creatives) {
    usageByCreativeId[c.id] = findCreativeUsage(c, config.campaigns);
  }
  return { creatives, usageByCreativeId };
}

/**
 * Stores an untouched original source image inside the PRIVATE bucket so it is
 * never exposed publicly and can be reopened non-destructively in the editor.
 */
export async function uploadAdCreativeOriginal(formData: FormData): Promise<{
  success: boolean;
  sourceStoragePath?: string;
  width?: number;
  height?: number;
  mimeType?: string;
  sizeBytes?: number;
  error?: string;
}> {
  await requireAdAdmin();

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, error: "कृपया एक मान्य चित्र फ़ाइल चुनें।" };
  }
  if (file.size <= 0 || file.size > MAX_ORIGINAL_BYTES) {
    return { success: false, error: "मूल चित्र फ़ाइल 4 MB से छोटी होनी चाहिए।" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const bytes = new Uint8Array(buffer);
  const detectedMime = verifyAdCreativeMagicBytes(bytes);
  if (!detectedMime) {
    return {
      success: false,
      error: "अमान्य फ़ाइल प्रारूप। केवल वास्तविक JPG, JPEG, PNG या WebP चित्र अनुमत हैं।",
    };
  }

  const dims = extractImageDimensions(bytes);
  if (!dims) {
    return {
      success: false,
      error: "चित्र के वास्तविक पिक्सेल आयाम पढ़े नहीं जा सके।",
    };
  }

  const ext = dims.format === "webp" ? "webp" : dims.format === "png" ? "png" : "jpg";
  const storagePath = `ads/originals/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { error } = await supabaseAdmin.storage
    .from(PRIVATE_ORIGINALS_BUCKET)
    .upload(storagePath, buffer, {
      contentType: dims.mimeType,
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    return { success: false, error: `मूल चित्र अपलोड विफल रहा: ${error.message}` };
  }

  return {
    success: true,
    sourceStoragePath: storagePath,
    width: dims.width,
    height: dims.height,
    mimeType: dims.mimeType,
    sizeBytes: buffer.length,
  };
}

/**
 * Generates a short-lived signed URL for Founder/Admin editors to reopen a
 * private original source image inside the Creative Image Editor.
 */
export async function getCreativeSignedSourceUrl(sourceStoragePath: string): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  await requireAdAdmin();
  if (!sourceStoragePath || !sourceStoragePath.startsWith("ads/originals/")) {
    return { success: false, error: "अमान्य मूल फ़ाइल पथ।" };
  }
  const { data, error } = await supabaseAdmin.storage
    .from(PRIVATE_ORIGINALS_BUCKET)
    .createSignedUrl(sourceStoragePath, 600);
  if (error || !data?.signedUrl) {
    return { success: false, error: error?.message || "Signed URL नहीं बन सका।" };
  }
  return { success: true, url: data.signedUrl };
}

/**
 * Validates actual binary magic bytes AND real pixel dimensions server-side before
 * uploading the optimized published creative to `yuvakshar-media/ads/published/...`
 * and persisting metadata in `ad_manager_creatives`.
 */
export async function saveAdCreativeAsset(formData: FormData): Promise<{
  success: boolean;
  creative?: AdCreativeAsset;
  affectedPlacements?: number;
  error?: string;
}> {
  await requireAdAdmin();

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { success: false, error: "कोई क्रिएटिव चित्र प्राप्त नहीं हुआ।" };
  }
  if (file.size <= 0 || file.size > MAX_PUBLISHED_BYTES) {
    return { success: false, error: "प्रकाशित क्रिएटिव 3 MB या उससे छोटा होना चाहिए।" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const bytes = new Uint8Array(buffer);
  const detectedMime = verifyAdCreativeMagicBytes(bytes);
  if (!detectedMime) {
    return {
      success: false,
      error: "फ़ाइल सिग्नेचर सत्यापन विफल: केवल वास्तविक JPG, PNG या WebP चित्र अनुमत हैं।",
    };
  }

  const dims = extractImageDimensions(bytes);
  if (!dims) {
    return {
      success: false,
      error: "अपलोड किए गए चित्र के वास्तविक पिक्सेल आयाम सत्यापित नहीं हो सके।",
    };
  }

  // Optional strict target dimension verification (never trust client metadata alone)
  const expectedWidthRaw = Number(formData.get("expectedWidth") || 0);
  const expectedHeightRaw = Number(formData.get("expectedHeight") || 0);
  if (expectedWidthRaw > 0 && expectedHeightRaw > 0) {
    if (dims.width !== Math.floor(expectedWidthRaw) || dims.height !== Math.floor(expectedHeightRaw)) {
      return {
        success: false,
        error: `आयाम मेल नहीं खाते: अपलोड किया गया चित्र ${dims.width} × ${dims.height} पिक्सेल का है, जबकि आवश्यक आयाम ${Math.floor(expectedWidthRaw)} × ${Math.floor(expectedHeightRaw)} पिक्सेल है।`,
      };
    }
  }

  const creativeId = String(formData.get("id") || "").trim() || "";
  const saveAsCopy = String(formData.get("saveAsCopy") || "false") === "true";
  const name = String(formData.get("name") || "").trim().slice(0, 140) || `Creative ${dims.width}×${dims.height}`;
  const advertiserId = String(formData.get("advertiserId") || "").trim() || null;
  const campaignId = String(formData.get("campaignId") || "").trim() || null;
  const sourceAssetId = String(formData.get("sourceAssetId") || "").trim() || null;
  const sourceStoragePath = String(formData.get("sourceStoragePath") || "").trim() || null;
  const sourceWidth = Number(formData.get("sourceWidth") || 0) || null;
  const sourceHeight = Number(formData.get("sourceHeight") || 0) || null;
  const deviceHintRaw = String(formData.get("deviceHint") || "desktop");
  const deviceHint: CreativeDevice | "both" =
    deviceHintRaw === "mobile" || deviceHintRaw === "both" ? deviceHintRaw : "desktop";
  const fitModeRaw = String(formData.get("fitMode") || "contain");
  const fitMode: CreativeFitMode = fitModeRaw === "cover" ? "cover" : "contain";

  let editState: CreativeEditState | null = null;
  const rawEditState = formData.get("editState");
  if (typeof rawEditState === "string" && rawEditState.trim()) {
    try {
      editState = JSON.parse(rawEditState) as CreativeEditState;
    } catch {
      editState = null;
    }
  }

  const ext = dims.format === "webp" ? "webp" : dims.format === "png" ? "png" : "jpg";
  const safeSize = formatDimensionKey(dims.width, dims.height);
  const storagePath = `ads/published/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeSize}.${ext}`;

  const { error: uploadErr } = await supabaseAdmin.storage
    .from(PUBLISHED_BUCKET)
    .upload(storagePath, buffer, {
      contentType: dims.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadErr) {
    return { success: false, error: `क्रिएटिव अपलोड विफल रहा: ${uploadErr.message}` };
  }

  const { data: pub } = supabaseAdmin.storage.from(PUBLISHED_BUCKET).getPublicUrl(storagePath);
  const publicUrl = pub.publicUrl;

  const [list, config] = await Promise.all([loadCreativesRaw(), loadConfigRaw()]);
  const now = new Date().toISOString();
  const existingIdx = !saveAsCopy && creativeId ? list.findIndex((c) => c.id === creativeId) : -1;
  const existing = existingIdx >= 0 ? list[existingIdx] : null;

  let affectedPlacements = 0;

  const asset: AdCreativeAsset = {
    id: existing?.id || crypto.randomUUID(),
    name,
    advertiserId: advertiserId ?? existing?.advertiserId ?? null,
    campaignId: campaignId ?? existing?.campaignId ?? null,
    width: dims.width,
    height: dims.height,
    sizeKey: safeSize,
    format: dims.format,
    mimeType: dims.mimeType,
    sizeBytes: buffer.length,
    publicUrl,
    storagePath,
    sourceAssetId: sourceAssetId ?? existing?.sourceAssetId ?? null,
    sourceStoragePath: sourceStoragePath ?? existing?.sourceStoragePath ?? null,
    sourceWidth: sourceWidth ?? existing?.sourceWidth ?? dims.width,
    sourceHeight: sourceHeight ?? existing?.sourceHeight ?? dims.height,
    deviceHint,
    fitMode,
    editState,
    status: "active",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (existing) {
    // Reject replacing an existing creative with different dimensions if it is actively used
    const usage = findCreativeUsage(existing, config.campaigns);
    if (
      usage.length > 0 &&
      (existing.width !== dims.width || existing.height !== dims.height)
    ) {
      return {
        success: false,
        error: `यह Creative ${usage.length} प्लेसमेंट में उपयोग में है। इसके आयाम (${existing.width}×${existing.height}) नहीं बदले जा सकते — कृपया अलग कॉपी (Save as Copy) के रूप में सहेजें।`,
      };
    }

    affectedPlacements = usage.length;
    list[existingIdx] = asset;

    // Keep referencing campaigns synchronized to the updated published asset URL
    if (usage.length > 0) {
      let configChanged = false;
      for (const camp of config.campaigns) {
        if (camp.desktopImageUrl === existing.publicUrl) {
          camp.desktopImageUrl = publicUrl;
          configChanged = true;
        }
        if (camp.mobileImageUrl === existing.publicUrl) {
          camp.mobileImageUrl = publicUrl;
          configChanged = true;
        }
        for (const a of camp.assignments || []) {
          if (a.desktopCreativeId === existing.id || a.desktopImageUrl === existing.publicUrl) {
            a.desktopImageUrl = publicUrl;
            a.desktopCreativeId = existing.id;
            configChanged = true;
          }
          if (a.mobileCreativeId === existing.id || a.mobileImageUrl === existing.publicUrl) {
            a.mobileImageUrl = publicUrl;
            a.mobileCreativeId = existing.id;
            configChanged = true;
          }
        }
      }
      if (configChanged) {
        await supabaseAdmin.from("site_settings").upsert(
          {
            key: CONFIG_KEY,
            value: { ...config, updatedAt: now },
            description: "Yuvakshar Ad Center runtime configuration (non-private)",
            group_name: "ads",
            is_public: false,
            updated_at: now,
          },
          { onConflict: "key" }
        );
        revalidatePath("/", "layout");
      }
    }
  } else {
    list.unshift(asset);
  }

  const saved = await saveCreativesRaw(list);
  if (!saved.ok) return { success: false, error: saved.error };

  logGovernanceAction(
    existing ? "AD_CREATIVE_UPDATED" : "AD_CREATIVE_CREATED",
    "ad_creative",
    asset.id,
    { width: asset.width, height: asset.height, format: asset.format, affectedPlacements }
  ).catch(() => {});

  return { success: true, creative: asset, affectedPlacements };
}

export async function archiveAdCreativeAsset(
  id: string,
  archived: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdAdmin();
  const list = await loadCreativesRaw();
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return { success: false, error: "Creative नहीं मिला।" };

  list[idx] = {
    ...list[idx],
    status: archived ? "archived" : "active",
    updatedAt: new Date().toISOString(),
  };

  const saved = await saveCreativesRaw(list);
  if (!saved.ok) return { success: false, error: saved.error };
  logGovernanceAction(archived ? "AD_CREATIVE_ARCHIVED" : "AD_CREATIVE_RESTORED", "ad_creative", id).catch(() => {});
  return { success: true };
}

export async function duplicateAdCreativeAsset(
  id: string
): Promise<{ success: boolean; creative?: AdCreativeAsset; error?: string }> {
  await requireAdAdmin();
  const list = await loadCreativesRaw();
  const src = list.find((c) => c.id === id);
  if (!src) return { success: false, error: "Creative नहीं मिला।" };

  const now = new Date().toISOString();
  const copy: AdCreativeAsset = {
    ...src,
    id: crypto.randomUUID(),
    name: `${src.name} (कॉपी)`.slice(0, 140),
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(copy);
  const saved = await saveCreativesRaw(list);
  if (!saved.ok) return { success: false, error: saved.error };
  return { success: true, creative: copy };
}

export async function deleteAdCreativeAsset(
  id: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdAdmin();
  const [list, config] = await Promise.all([loadCreativesRaw(), loadConfigRaw()]);
  const target = list.find((c) => c.id === id);
  if (!target) return { success: false, error: "Creative नहीं मिला।" };

  const usage = findCreativeUsage(target, config.campaigns);
  const activeUsage = usage.filter((u) => u.campaignStatus !== "archived");
  if (activeUsage.length > 0) {
    const slots = activeUsage.map((u) => `${u.campaignName} (${u.slotId} ${u.device})`).join(", ");
    return {
      success: false,
      error: `यह Creative अभी सक्रिय प्लेसमेंट में उपयोग हो रहा है: ${slots}। पहले उन्हें हटाएँ या बदलें।`,
    };
  }

  const next = list.filter((c) => c.id !== id);
  const saved = await saveCreativesRaw(next);
  if (!saved.ok) return { success: false, error: saved.error };
  logGovernanceAction("AD_CREATIVE_DELETED", "ad_creative", id, { sizeKey: target.sizeKey }).catch(() => {});
  return { success: true };
}

/**
 * Atomically assigns ONE existing creative asset to multiple exact-dimension-compatible
 * advertisement slots inside a single campaign without uploading duplicate files or
 * duplicating the campaign/creative record.
 */
export async function assignCreativeToMultipleSlots(input: {
  creativeId: string;
  campaignId: string;
  targets: MultiSlotSelectionKey[];
  confirmConflicts?: boolean;
}): Promise<{
  success: boolean;
  assignedCount?: number;
  requiresConfirmation?: boolean;
  conflicts?: CompatibleSlotConflict[];
  error?: string;
}> {
  await requireAdAdmin();

  const { data: rows, error: loadErr } = await supabaseAdmin
    .from("site_settings")
    .select("key, value")
    .in("key", [CREATIVES_KEY, CONFIG_KEY, BOOKINGS_KEY]);

  if (loadErr) {
    return { success: false, error: loadErr.message };
  }

  const byKey = new Map<string, unknown>();
  for (const r of rows || []) {
    if (r && typeof r.key === "string") byKey.set(r.key, r.value);
  }

  const creatives = Array.isArray(byKey.get(CREATIVES_KEY))
    ? (byKey.get(CREATIVES_KEY) as AdCreativeAsset[])
    : [];
  const rawConfig = byKey.get(CONFIG_KEY);
  const config = rawConfig ? normalizeAdCenterConfig(rawConfig) : createDefaultAdCenterConfig();
  const bookings = Array.isArray(byKey.get(BOOKINGS_KEY))
    ? (byKey.get(BOOKINGS_KEY) as AdBookingRecord[])
    : [];

  const creative = creatives.find((c) => c.id === input.creativeId);
  if (!creative) {
    return { success: false, error: "चयनित क्रिएटिव नहीं मिला।" };
  }

  const validation = validateMultiSlotTargets(creative, input.targets);
  if (!validation.valid) {
    return { success: false, error: validation.errorHi || validation.errorEn };
  }

  const campIdx = config.campaigns.findIndex((c) => c.id === input.campaignId);
  if (campIdx < 0) {
    return { success: false, error: "चयनित अभियान नहीं मिला।" };
  }
  const campaign = config.campaigns[campIdx];

  // Server-side booking & active-campaign conflict check
  const options = buildCompatibleSlotOptions(creative, {
    config,
    bookings,
    currentCampaignId: campaign.id,
    startAt: campaign.startAt,
    endAt: campaign.endAt,
  });

  const detectedConflicts: CompatibleSlotConflict[] = [];
  for (const target of validation.deduped) {
    const opt = options.find((o) => o.slotId === target.slotId && o.device === target.device);
    if (opt && opt.conflicts.length > 0) {
      detectedConflicts.push(...opt.conflicts);
    }
  }

  if (detectedConflicts.length > 0 && !input.confirmConflicts) {
    return {
      success: false,
      requiresConfirmation: true,
      conflicts: detectedConflicts,
      error: "कुछ चयनित स्लॉट में सक्रिय अभियान या बुकिंग ओवरलैप मौजूद है। कृपया स्पष्ट रूप से पुष्टि करें।",
    };
  }

  const nextCampaign = applySharedCreativeToCampaign(campaign, creative, validation.deduped);
  config.campaigns[campIdx] = nextCampaign;
  const now = new Date().toISOString();

  const { error: saveErr } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: CONFIG_KEY,
      value: { ...config, updatedAt: now },
      description: "Yuvakshar Ad Center runtime configuration (non-private)",
      group_name: "ads",
      is_public: false,
      updated_at: now,
    },
    { onConflict: "key" }
  );

  if (saveErr) {
    return { success: false, error: `असाइनमेंट सहेजा नहीं जा सका — कोई बदलाव लागू नहीं हुआ: ${saveErr.message}` };
  }

  revalidatePath("/", "layout");
  revalidatePath("/magazine");
  revalidatePath("/admin/cms/ads");

  logGovernanceAction("AD_CREATIVE_MULTI_SLOT_ASSIGNED", "ad_creative", creative.id, {
    campaignId: campaign.id,
    slots: validation.deduped.map((t) => `${t.slotId}:${t.device}`),
    confirmConflicts: Boolean(input.confirmConflicts),
  }).catch(() => {});

  return { success: true, assignedCount: validation.deduped.length };
}

/**
 * Removes ONLY one slot/device assignment from a campaign.
 * Never deletes the shared creative or affects any other assigned slots.
 */
export async function removeCreativeSlotAssignment(input: {
  campaignId: string;
  slotId: AdSlotId;
  device: CreativeDevice;
}): Promise<{ success: boolean; error?: string }> {
  await requireAdAdmin();

  const config = await loadConfigRaw();
  const campIdx = config.campaigns.findIndex((c) => c.id === input.campaignId);
  if (campIdx < 0) return { success: false, error: "अभियान नहीं मिला।" };

  const updated = removeSharedCreativeAssignment(config.campaigns[campIdx], input.slotId, input.device);
  config.campaigns[campIdx] = updated;
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin.from("site_settings").upsert(
    {
      key: CONFIG_KEY,
      value: { ...config, updatedAt: now },
      description: "Yuvakshar Ad Center runtime configuration (non-private)",
      group_name: "ads",
      is_public: false,
      updated_at: now,
    },
    { onConflict: "key" }
  );

  if (error) return { success: false, error: error.message };

  revalidatePath("/", "layout");
  revalidatePath("/magazine");
  revalidatePath("/admin/cms/ads");

  logGovernanceAction("AD_SLOT_ASSIGNMENT_REMOVED", "ad_campaign", input.campaignId, {
    slotId: input.slotId,
    device: input.device,
  }).catch(() => {});

  return { success: true };
}

