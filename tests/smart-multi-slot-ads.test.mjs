import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createDefaultAdCenterConfig } from "../src/lib/ads/adEngine.ts";
import {
  applySharedCreativeToCampaign,
  buildCompatibleSlotOptions,
  calculateMultiSlotPricing,
  estimateRateCardPaise,
  removeSharedCreativeAssignment,
  validateMultiSlotTargets,
} from "../src/lib/ads/multiSlotAssignment.ts";

const desktopBanner = {
  id: "cr-970x90",
  width: 970,
  height: 90,
  publicUrl: "https://example.supabase.co/storage/v1/object/public/yuvakshar-media/ads/published/banner-970x90.webp",
  status: "active",
};

const mobileBanner = {
  id: "cr-320x100",
  width: 320,
  height: 100,
  publicUrl: "https://example.supabase.co/storage/v1/object/public/yuvakshar-media/ads/published/mobile-320x100.webp",
  status: "active",
};

test("970x90 desktop creative auto-detects AD02, AD03, AD04, AD07, AD08 strictly from AD_SLOT_SPECS", () => {
  const config = createDefaultAdCenterConfig();
  const options = buildCompatibleSlotOptions(desktopBanner, {
    config,
    deviceFilter: "desktop",
  });
  const ids = options.map((o) => o.slotId);
  assert.deepEqual(ids, ["AD02", "AD03", "AD04", "AD07", "AD08"]);
  assert.ok(options.every((o) => o.device === "desktop"));
  assert.ok(options.every((o) => o.width === 970 && o.height === 90));
});

test("320x100 mobile creative auto-detects AD01–AD08 mobile only and excludes desktop-only AD09–AD11", () => {
  const config = createDefaultAdCenterConfig();
  const options = buildCompatibleSlotOptions(mobileBanner, {
    config,
    deviceFilter: "mobile",
  });
  const ids = options.map((o) => o.slotId);
  assert.deepEqual(ids, ["AD01", "AD02", "AD03", "AD04", "AD05", "AD06", "AD07", "AD08"]);
  assert.ok(options.every((o) => o.device === "mobile"));
});

test("validateMultiSlotTargets rejects incompatible sizes, cross-device assignment, archived assets, and deduplicates", () => {
  const valid = validateMultiSlotTargets(desktopBanner, [
    { slotId: "AD02", device: "desktop" },
    { slotId: "AD02", device: "desktop" },
    { slotId: "AD03", device: "desktop" },
  ]);
  assert.equal(valid.valid, true);
  assert.equal(valid.deduped.length, 2);

  // Desktop 970x90 rejected on AD01 (1200x150)
  const wrongSize = validateMultiSlotTargets(desktopBanner, [{ slotId: "AD01", device: "desktop" }]);
  assert.equal(wrongSize.valid, false);

  // Desktop 970x90 rejected on mobile AD02 (320x100)
  const wrongDevice = validateMultiSlotTargets(desktopBanner, [{ slotId: "AD02", device: "mobile" }]);
  assert.equal(wrongDevice.valid, false);

  // Mobile 320x100 rejected on AD09 (desktop-only)
  const mobileOnAD09 = validateMultiSlotTargets(mobileBanner, [{ slotId: "AD09", device: "mobile" }]);
  assert.equal(mobileOnAD09.valid, false);

  // Archived creative rejected
  const archived = validateMultiSlotTargets(
    { ...desktopBanner, status: "archived" },
    [{ slotId: "AD02", device: "desktop" }]
  );
  assert.equal(archived.valid, false);

  // Empty rejected
  assert.equal(validateMultiSlotTargets(desktopBanner, []).valid, false);
});

test("One shared creative applies cleanly to 5 compatible slots and removing one leaves the other 4 intact", () => {
  const baseCampaign = {
    id: "camp-1",
    name: "Multi-Slot Test",
    slotId: "AD02",
    assignments: [],
    status: "draft",
    priority: 50,
    desktopImageUrl: desktopBanner.publicUrl,
    mobileImageUrl: null,
    altText: "Test",
    destinationUrl: "https://example.com",
    label: "विज्ञापन",
    deviceTarget: "desktop",
    excludedCategories: [],
    startAt: null,
    endAt: null,
    impressions: 0,
    viewableImpressions: 0,
    clicks: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const fiveTargets = ["AD02", "AD03", "AD04", "AD07", "AD08"].map((slotId) => ({
    slotId,
    device: "desktop",
  }));

  const assigned = applySharedCreativeToCampaign(baseCampaign, desktopBanner, fiveTargets);
  assert.equal(assigned.assignments.length, 5);
  assert.ok(assigned.assignments.every((a) => a.desktopCreativeId === desktopBanner.id));
  assert.ok(assigned.assignments.every((a) => a.desktopImageUrl === desktopBanner.publicUrl));

  // Removing AD03 leaves AD02, AD04, AD07, AD08 completely intact
  const afterRemove = removeSharedCreativeAssignment(assigned, "AD03", "desktop");
  assert.equal(afterRemove.assignments.length, 4);
  assert.deepEqual(
    afterRemove.assignments.map((a) => a.slotId),
    ["AD02", "AD04", "AD07", "AD08"]
  );
  assert.ok(afterRemove.assignments.every((a) => a.desktopCreativeId === desktopBanner.id));
});

test("Booking conflicts and active campaign overlaps are detected accurately", () => {
  const config = createDefaultAdCenterConfig();
  config.campaigns.push({
    id: "camp-existing",
    name: "Existing Active Banner",
    slotId: "AD02",
    assignments: [
      {
        slotId: "AD02",
        enabled: true,
        deviceTarget: "desktop",
        desktopImageUrl: desktopBanner.publicUrl,
      },
    ],
    status: "active",
    priority: 100,
    desktopImageUrl: desktopBanner.publicUrl,
    mobileImageUrl: null,
    altText: "Active",
    destinationUrl: "https://example.com",
    label: "विज्ञापन",
    deviceTarget: "desktop",
    excludedCategories: [],
    startAt: "2026-12-01T00:00:00.000Z",
    endAt: "2026-12-31T00:00:00.000Z",
    impressions: 0,
    viewableImpressions: 0,
    clicks: 0,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  });

  const options = buildCompatibleSlotOptions(desktopBanner, {
    config,
    currentCampaignId: "camp-new",
    deviceFilter: "desktop",
    startAt: "2026-12-10T00:00:00.000Z",
    endAt: "2026-12-20T00:00:00.000Z",
  });

  const ad02 = options.find((o) => o.slotId === "AD02");
  const ad04 = options.find((o) => o.slotId === "AD04");
  assert.equal(ad02.status, "active_other_campaign");
  assert.equal(ad02.conflicts.length, 1);
  assert.equal(ad04.status, "available");
  assert.equal(ad04.conflicts.length, 0);
});

test("Pricing calculation uses exact integer paise, matches packages, and clamps discounts", () => {
  const rateCards = [
    { id: "r1", slotId: "AD02", device: "desktop", unit: "monthly", amountPaise: 500000, currency: "INR", version: 1, effectiveFrom: "2026-01-01", active: true, updatedAt: "2026-01-01" },
    { id: "r2", slotId: "AD03", device: "desktop", unit: "monthly", amountPaise: 400000, currency: "INR", version: 1, effectiveFrom: "2026-01-01", active: true, updatedAt: "2026-01-01" },
    { id: "r3", slotId: "AD04", device: "desktop", unit: "complimentary", amountPaise: 0, currency: "INR", version: 1, effectiveFrom: "2026-01-01", active: true, updatedAt: "2026-01-01" },
  ];
  const packages = [
    { id: "p1", name: "Homepage Trio", slotIds: ["AD02", "AD03", "AD04"], durationDays: 30, device: "desktop", pricePaise: 750000, currency: "INR", active: true, createdAt: "2026-01-01" },
  ];

  assert.equal(estimateRateCardPaise(rateCards[0], 30), 500000);
  assert.equal(estimateRateCardPaise(rateCards[2], 30), 0);

  const summary = calculateMultiSlotPricing({
    selected: [
      { slotId: "AD02", device: "desktop" },
      { slotId: "AD03", device: "desktop" },
      { slotId: "AD04", device: "desktop" },
    ],
    rateCards,
    packages,
    durationDays: 30,
    discountPaise: 100000,
  });

  assert.equal(summary.subtotalPaise, 900000);
  assert.equal(summary.discountPaise, 100000);
  assert.equal(summary.totalPaise, 800000);
  assert.equal(summary.matchedPackage?.id, "p1");
});

test("Server actions & UI enforce authorization, conflict confirmation, and exact UX copy", () => {
  const actions = fs.readFileSync(path.resolve("src/lib/actions/adCreativeActions.ts"), "utf8");
  assert.match(actions, /export async function assignCreativeToMultipleSlots/);
  assert.match(actions, /export async function removeCreativeSlotAssignment/);
  assert.match(actions, /requiresConfirmation:\s*true/);
  assert.match(actions, /AD_CREATIVE_MULTI_SLOT_ASSIGNED/);

  const panel = fs.readFileSync(path.resolve("src/components/ads/MultiSlotAssignPanel.tsx"), "utf8");
  assert.match(panel, /Would you like to use this creative in other compatible advertisement slots\?/);
  assert.match(panel, /Select All Compatible Slots/);
  assert.match(panel, /Current Slot Only/);
  assert.match(panel, /Clear Selection/);
  assert.match(panel, /Desktop Slots/);
  assert.match(panel, /Mobile Slots/);
  assert.match(panel, /Pricing Estimate/);
});
