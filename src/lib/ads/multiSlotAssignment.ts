// Pure, deterministic Smart Multi-Slot Assignment, Conflict Detection,
// and Exact-Paise Pricing Engine for Yuvakshar Ad Manager 2.0.
// Intentionally free of Next.js/server imports so unit tests can import directly.

import {
  AD_SLOT_SPECS,
  getCampaignAssignments,
  type AdCampaign,
  type AdCenterConfig,
  type AdSlotId,
} from "./adEngine.ts";
import {
  detectExclusiveBookingConflict,
  type AdBookingRecord,
  type AdPackage,
  type AdRateCard,
} from "./adManagerTypes.ts";
import {
  formatDimensionLabel,
  getCompatibleSlotsForDimensions,
  isCreativeCompatibleWithSlot,
  type AdCreativeAsset,
  type CreativeDevice,
} from "./creativeRegistry.ts";

export interface CompatibleSlotConflict {
  kind: "exclusive_booking" | "active_campaign";
  id: string;
  title: string;
  startAt?: string | null;
  endAt?: string | null;
  slotId: AdSlotId;
  device: CreativeDevice;
}

export type SlotAssignmentStatus =
  | "available"
  | "assigned_same_campaign"
  | "active_other_campaign"
  | "booked_overlap";

export interface CompatibleSlotOption {
  slotId: AdSlotId;
  device: CreativeDevice;
  pageType: "homepage" | "article" | "magazine_listing";
  locationHi: string;
  locationEn: string;
  width: number;
  height: number;
  requiredLabel: string;
  slotEnabled: boolean;
  status: SlotAssignmentStatus;
  conflicts: CompatibleSlotConflict[];
  rateCard: AdRateCard | null;
  estimatedRatePaise: number;
}

export interface MultiSlotSelectionKey {
  slotId: AdSlotId;
  device: CreativeDevice;
}

export function selectionKey(slotId: AdSlotId, device: CreativeDevice): string {
  return `${slotId}:${device}`;
}

/**
 * Estimates placement price in exact integer paise based on active rate card
 * and campaign booking duration. Never produces floating-point drift.
 */
export function estimateRateCardPaise(rateCard: AdRateCard | null, durationDays: number): number {
  if (!rateCard || !rateCard.active) return 0;
  const safeDays = Math.max(1, Math.floor(Number(durationDays) || 30));
  const unitAmt = Math.max(0, Math.round(Number(rateCard.amountPaise) || 0));

  switch (rateCard.unit) {
    case "complimentary":
    case "house":
      return 0;
    case "fixed":
      return unitAmt;
    case "daily":
      return unitAmt * safeDays;
    case "weekly":
      return Math.round((unitAmt * safeDays) / 7);
    case "monthly":
    default:
      return Math.round((unitAmt * safeDays) / 30);
  }
}

export function findBestRateCard(
  rateCards: AdRateCard[],
  slotId: AdSlotId,
  device: CreativeDevice
): AdRateCard | null {
  const active = (rateCards || []).filter((r) => r && r.active && r.slotId === slotId);
  const exactDevice = active.find((r) => r.device === device);
  if (exactDevice) return exactDevice;
  const allDevice = active.find((r) => r.device === "all");
  return allDevice || null;
}

/**
 * Computes all compatible slots for a creative strictly from AD_SLOT_SPECS,
 * enriched with booking conflicts, active campaign overlaps, and active rate cards.
 */
export function buildCompatibleSlotOptions(
  creative: Pick<AdCreativeAsset, "id" | "width" | "height">,
  ctx: {
    config: AdCenterConfig;
    bookings?: AdBookingRecord[];
    rateCards?: AdRateCard[];
    currentCampaignId?: string | null;
    startAt?: string | null;
    endAt?: string | null;
    deviceFilter?: CreativeDevice;
    durationDays?: number;
  }
): CompatibleSlotOption[] {
  const rawSlots = getCompatibleSlotsForDimensions(
    creative.width,
    creative.height,
    ctx.deviceFilter
  );
  const durationDays = Math.max(1, Math.floor(Number(ctx.durationDays) || 30));
  const startMs = ctx.startAt ? Date.parse(ctx.startAt) : NaN;
  const endMs = ctx.endAt ? Date.parse(ctx.endAt) : NaN;
  const hasValidRange = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs;

  return rawSlots.map(({ slotId, device }) => {
    const spec = AD_SLOT_SPECS[slotId];
    const slotCfg = ctx.config.slots[slotId];
    const width = device === "mobile" && spec.mobileWidth ? spec.mobileWidth : spec.desktopWidth;
    const height = device === "mobile" && spec.mobileHeight ? spec.mobileHeight : spec.desktopHeight;
    const conflicts: CompatibleSlotConflict[] = [];
    let status: SlotAssignmentStatus = "available";

    // Check existing bookings for overlapping exclusive dates
    if (ctx.bookings && ctx.bookings.length > 0 && ctx.startAt && ctx.endAt && hasValidRange) {
      const bookingConflict = detectExclusiveBookingConflict(ctx.bookings, {
        slotId,
        device,
        startAt: ctx.startAt,
        endAt: ctx.endAt,
        isExclusive: false,
      });
      if (bookingConflict) {
        status = "booked_overlap";
        conflicts.push({
          kind: "exclusive_booking",
          id: bookingConflict.id,
          title: bookingConflict.title,
          startAt: bookingConflict.startAt,
          endAt: bookingConflict.endAt,
          slotId,
          device,
        });
      }
    }

    // Check existing campaigns assigned to this slot & device
    for (const camp of ctx.config.campaigns || []) {
      if (camp.status === "archived" || camp.status === "completed" || camp.status === "expired") {
        continue;
      }
      const assignments = getCampaignAssignments(camp);
      const match = assignments.find(
        (a) =>
          a.slotId === slotId &&
          a.enabled &&
          (a.deviceTarget === "all" || a.deviceTarget === device)
      );
      if (!match) continue;

      if (ctx.currentCampaignId && camp.id === ctx.currentCampaignId) {
        if (status === "available") status = "assigned_same_campaign";
        continue;
      }

      // Check date overlap if both have dates; otherwise flag active/scheduled overlap
      const cStart = camp.startAt ? Date.parse(camp.startAt) : NaN;
      const cEnd = camp.endAt ? Date.parse(camp.endAt) : NaN;
      const overlaps =
        !hasValidRange ||
        (!Number.isFinite(cStart) && !Number.isFinite(cEnd)) ||
        ((!Number.isFinite(cStart) || cStart < endMs) && (!Number.isFinite(cEnd) || cEnd > startMs));

      if (overlaps && (camp.status === "active" || camp.status === "scheduled")) {
        if (status !== "booked_overlap") status = "active_other_campaign";
        conflicts.push({
          kind: "active_campaign",
          id: camp.id,
          title: camp.name,
          startAt: camp.startAt,
          endAt: camp.endAt,
          slotId,
          device,
        });
      }
    }

    const rateCard = findBestRateCard(ctx.rateCards || [], slotId, device);
    const estimatedRatePaise = estimateRateCardPaise(rateCard, durationDays);

    return {
      slotId,
      device,
      pageType: spec.pageType,
      locationHi: spec.locationHi,
      locationEn: spec.locationEn,
      width,
      height,
      requiredLabel: formatDimensionLabel(width, height),
      slotEnabled: Boolean(slotCfg?.enabled),
      status,
      conflicts,
      rateCard,
      estimatedRatePaise,
    };
  });
}

export interface MultiSlotPricingSummary {
  items: Array<{
    slotId: AdSlotId;
    device: CreativeDevice;
    unit: string;
    ratePaise: number;
    hasRateCard: boolean;
  }>;
  subtotalPaise: number;
  discountPaise: number;
  totalPaise: number;
  durationDays: number;
  matchedPackage: AdPackage | null;
}

export function calculateMultiSlotPricing(params: {
  selected: MultiSlotSelectionKey[];
  rateCards: AdRateCard[];
  packages?: AdPackage[];
  durationDays: number;
  discountPaise?: number;
}): MultiSlotPricingSummary {
  const durationDays = Math.max(1, Math.floor(Number(params.durationDays) || 30));
  const items = params.selected.map(({ slotId, device }) => {
    const rc = findBestRateCard(params.rateCards || [], slotId, device);
    return {
      slotId,
      device,
      unit: rc?.unit || "monthly",
      ratePaise: estimateRateCardPaise(rc, durationDays),
      hasRateCard: Boolean(rc),
    };
  });

  const subtotalPaise = items.reduce((sum, it) => sum + it.ratePaise, 0);
  const selectedSlotIds = Array.from(new Set(params.selected.map((s) => s.slotId)));

  // Suggest best active package covering ALL selected slots (when > 1 slot selected)
  let matchedPackage: AdPackage | null = null;
  if (selectedSlotIds.length > 1 && Array.isArray(params.packages)) {
    const eligible = params.packages.filter(
      (p) =>
        p &&
        p.active &&
        selectedSlotIds.every((id) => Array.isArray(p.slotIds) && p.slotIds.includes(id))
    );
    if (eligible.length > 0) {
      eligible.sort((a, b) => a.pricePaise - b.pricePaise);
      matchedPackage = eligible[0];
    }
  }

  const rawDiscount = Math.max(0, Math.round(Number(params.discountPaise) || 0));
  const discountPaise = Math.min(subtotalPaise, rawDiscount);
  const totalPaise = Math.max(0, subtotalPaise - discountPaise);

  return {
    items,
    subtotalPaise,
    discountPaise,
    totalPaise,
    durationDays,
    matchedPackage,
  };
}

/**
 * Pure server-side validator verifying every requested slot/device matches the
 * creative's EXACT pixel dimensions and separating desktop vs mobile strictly.
 */
export function validateMultiSlotTargets(
  creative: Pick<AdCreativeAsset, "width" | "height" | "status">,
  targets: MultiSlotSelectionKey[]
): {
  valid: boolean;
  errorHi?: string;
  errorEn?: string;
  deduped: MultiSlotSelectionKey[];
} {
  if (creative.status === "archived") {
    return {
      valid: false,
      errorHi: "संग्रहित (Archived) क्रिएटिव असाइन नहीं किया जा सकता।",
      errorEn: "Archived creative cannot be assigned.",
      deduped: [],
    };
  }

  const seen = new Set<string>();
  const deduped: MultiSlotSelectionKey[] = [];

  for (const t of targets || []) {
    if (!t || !(t.slotId in AD_SLOT_SPECS)) {
      return {
        valid: false,
        errorHi: `अमान्य स्लॉट ID: ${String(t?.slotId || "")}`,
        errorEn: `Invalid slot ID: ${String(t?.slotId || "")}`,
        deduped: [],
      };
    }
    if (t.device !== "desktop" && t.device !== "mobile") {
      return {
        valid: false,
        errorHi: "अमान्य डिवाइस प्रकार।",
        errorEn: "Invalid device type.",
        deduped: [],
      };
    }
    const compat = isCreativeCompatibleWithSlot(creative, t.slotId, t.device);
    if (!compat.compatible) {
      return {
        valid: false,
        errorHi: compat.reasonHi,
        errorEn: compat.reasonEn,
        deduped: [],
      };
    }
    const key = selectionKey(t.slotId, t.device);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push({ slotId: t.slotId, device: t.device });
    }
  }

  if (deduped.length === 0) {
    return {
      valid: false,
      errorHi: "कम से कम एक अनुकूल स्लॉट चुनें।",
      errorEn: "Select at least one compatible slot.",
      deduped: [],
    };
  }

  return { valid: true, deduped };
}

/**
 * Helper to apply one shared creative cleanly to multiple slot assignments
 * on a campaign without mutating unrelated slots or device variants.
 */
export function applySharedCreativeToCampaign(
  campaign: AdCampaign,
  creative: Pick<AdCreativeAsset, "id" | "publicUrl">,
  targets: MultiSlotSelectionKey[]
): AdCampaign {
  const existing = getCampaignAssignments(campaign);
  const bySlot = new Map<AdSlotId, (typeof existing)[number]>();
  for (const a of existing) {
    bySlot.set(a.slotId, { ...a });
  }

  for (const t of targets) {
    const spec = AD_SLOT_SPECS[t.slotId];
    const current = bySlot.get(t.slotId) || {
      slotId: t.slotId,
      enabled: true,
      deviceTarget: t.device === "mobile" ? "mobile" : "desktop",
      desktopImageUrl: campaign.desktopImageUrl || null,
      mobileImageUrl: spec.mobileSupported ? campaign.mobileImageUrl || null : null,
      desktopCreativeId: null,
      mobileCreativeId: null,
      desktopEnabled: false,
      mobileEnabled: false,
      priority: campaign.priority,
    };

    if (t.device === "desktop") {
      current.desktopImageUrl = creative.publicUrl;
      current.desktopCreativeId = creative.id;
      current.desktopEnabled = true;
      current.enabled = true;
      current.deviceTarget = current.mobileEnabled ? "all" : "desktop";
    } else if (spec.mobileSupported) {
      current.mobileImageUrl = creative.publicUrl;
      current.mobileCreativeId = creative.id;
      current.mobileEnabled = true;
      current.enabled = true;
      current.deviceTarget = current.desktopEnabled ? "all" : "mobile";
    }

    bySlot.set(t.slotId, current);
  }

  const nextAssignments = Array.from(bySlot.values());
  return {
    ...campaign,
    slotId: nextAssignments[0]?.slotId || campaign.slotId,
    assignments: nextAssignments,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Helper to remove ONLY one slot/device creative assignment from a campaign.
 * Never deletes the shared creative or modifies any other slot.
 */
export function removeSharedCreativeAssignment(
  campaign: AdCampaign,
  slotId: AdSlotId,
  device: CreativeDevice
): AdCampaign {
  const existing = getCampaignAssignments(campaign);
  const nextAssignments: typeof existing = [];

  for (const a of existing) {
    if (a.slotId !== slotId) {
      nextAssignments.push({ ...a });
      continue;
    }
    const copy = { ...a };
    if (device === "desktop") {
      copy.desktopCreativeId = null;
      copy.desktopImageUrl = null;
      copy.desktopEnabled = false;
    } else {
      copy.mobileCreativeId = null;
      copy.mobileImageUrl = null;
      copy.mobileEnabled = false;
    }

    const hasDesktop = Boolean(copy.desktopEnabled && copy.desktopImageUrl);
    const hasMobile = Boolean(copy.mobileEnabled && copy.mobileImageUrl);
    if (!hasDesktop && !hasMobile) {
      // Remove empty slot assignment completely from this campaign
      continue;
    }
    copy.deviceTarget = hasDesktop && hasMobile ? "all" : hasDesktop ? "desktop" : "mobile";
    nextAssignments.push(copy);
  }

  return {
    ...campaign,
    slotId: nextAssignments[0]?.slotId || campaign.slotId,
    assignments: nextAssignments,
    updatedAt: new Date().toISOString(),
  };
}
