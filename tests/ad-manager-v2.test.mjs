import test from "node:test";
import assert from "node:assert/strict";
import {
  AD_SLOT_SPECS,
  ALL_AD_SLOT_IDS,
  EXCLUDED_AD_PAGE_TYPES,
  createDefaultAdCenterConfig,
  evaluatePageAds,
  getCampaignAssignments,
} from "../src/lib/ads/adEngine.ts";
import {
  computeContainLayout,
  computeCompressionSavingsPercent,
  formatFileSize,
} from "../src/lib/ads/creativeOptimizer.ts";
import {
  computeBillingTotals,
  detectExclusiveBookingConflict,
  inrToPaise,
  paiseToInrFormatted,
} from "../src/lib/ads/adManagerTypes.ts";

test("Ad Manager 2.0 defines all AD01-AD11 slots with conditional AD09-AD11 defaulting OFF and mobile disabled", () => {
  assert.deepEqual(ALL_AD_SLOT_IDS, [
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
  ]);

  const defaults = createDefaultAdCenterConfig();
  for (const id of ["AD09", "AD10", "AD11"]) {
    assert.equal(defaults.slots[id].enabled, false, `${id} must default OFF`);
    assert.equal(AD_SLOT_SPECS[id].mobileSupported, false, `${id} must disable mobile`);
    assert.equal(AD_SLOT_SPECS[id].mobileWidth, null);
    assert.equal(AD_SLOT_SPECS[id].mobileHeight, null);
  }
  assert.equal(AD_SLOT_SPECS.AD09.desktopWidth, 300);
  assert.equal(AD_SLOT_SPECS.AD09.desktopHeight, 600);
  assert.equal(AD_SLOT_SPECS.AD10.desktopWidth, 160);
  assert.equal(AD_SLOT_SPECS.AD10.desktopHeight, 600);
  assert.equal(AD_SLOT_SPECS.AD11.desktopWidth, 300);
  assert.equal(AD_SLOT_SPECS.AD11.desktopHeight, 250);
});

test("computeContainLayout preserves aspect ratio with zero cropping and flags extreme mismatches/upscaling", () => {
  // Tall 1000x1000 square placed into 1200x150 leaderboard
  const layout = computeContainLayout(1000, 1000, 1200, 150);
  assert.equal(layout.drawHeight, 150);
  assert.equal(layout.drawWidth, 150);
  assert.equal(layout.offsetX, 525);
  assert.equal(layout.offsetY, 0);
  assert.ok(layout.drawWidth <= layout.canvasWidth);
  assert.ok(layout.drawHeight <= layout.canvasHeight);
  assert.ok(layout.warningsHi.length >= 1, "should warn on large aspect-ratio mismatch");

  // Small image upscaled into 970x150
  const upscaled = computeContainLayout(200, 50, 970, 150);
  assert.ok(upscaled.scale > 1.5);
  assert.ok(upscaled.warningsEn.some((w) => w.includes("upscaling")));
  assert.equal(upscaled.drawWidth, 600);
  assert.equal(upscaled.drawHeight, 150);

  assert.equal(computeCompressionSavingsPercent(1000, 250), 75);
  assert.equal(formatFileSize(1536), "1.5 KB");
});

test("Multi-slot assignments support one campaign across multiple slots and anti-repeat default", () => {
  const cfg = createDefaultAdCenterConfig();
  cfg.globalEnabled = true;
  cfg.pageCaps.homepage = 4;
  cfg.slots.AD01.enabled = true;
  cfg.slots.AD02.enabled = true;
  cfg.slots.AD03.enabled = true;
  cfg.slots.AD04.enabled = true;

  const multiCampaign = {
    id: "camp-multi",
    name: "Multi Slot Campaign",
    slotId: "AD01",
    assignments: [
      { id: "a1", slotId: "AD01", enabled: true },
      { id: "a2", slotId: "AD02", enabled: true },
    ],
    allowRepeatOnPage: false,
    status: "active",
    priority: 100,
    desktopImageUrl: "https://cdn.yuvakshar.tech/ad.webp",
    destinationUrl: "https://example.com",
    altText: "Test Ad",
    deviceTarget: "all",
    excludedCategories: [],
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  assert.equal(getCampaignAssignments(multiCampaign).length, 2);

  // Legacy single-slot compatibility
  const legacyCampaign = {
    id: "camp-legacy",
    name: "Legacy Campaign",
    slotId: "AD03",
    status: "active",
    priority: 50,
    desktopImageUrl: "https://cdn.yuvakshar.tech/legacy.webp",
    destinationUrl: "https://example.com/legacy",
    altText: "Legacy Ad",
    deviceTarget: "all",
    excludedCategories: [],
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };
  assert.deepEqual(
    getCampaignAssignments(legacyCampaign).map((a) => a.slotId),
    ["AD03"]
  );

  cfg.campaigns = [multiCampaign, legacyCampaign];
  const result = evaluatePageAds(cfg, {
    pageType: "homepage",
    device: "desktop",
    now: new Date("2026-06-01T00:00:00Z"),
  });

  // AD01 gets camp-multi; AD02 suppresses duplicate because allowRepeatOnPage=false; AD03 gets camp-legacy
  const ad01 = result.ads.find((a) => a.slotId === "AD01");
  const ad02 = result.ads.find((a) => a.slotId === "AD02");
  const ad03 = result.ads.find((a) => a.slotId === "AD03");
  assert.equal(ad01?.campaignId, "camp-multi");
  assert.equal(ad02, undefined);
  assert.equal(ad03?.campaignId, "camp-legacy");
});

test("computeBillingTotals uses exact integer paise for advance, partial, discount, refund, overdue, and void", () => {
  assert.equal(inrToPaise(1499.5), 149950);
  assert.match(paiseToInrFormatted(149950), /1,499\.5/);

  const base = {
    id: "inv-1",
    invoiceNumber: "YUV-2026-001",
    description: "Homepage Banner",
    agreedAmountPaise: 1000000,
    billedAmountPaise: 1000000,
    dueDate: "2026-12-31T00:00:00Z",
    status: "unpaid",
    payments: [],
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  // Partial + discount
  const partial = computeBillingTotals(
    {
      ...base,
      payments: [
        { id: "p1", amountPaise: 300000, type: "advance", method: "upi", paidAt: "2026-12-02T00:00:00Z" },
        { id: "p2", amountPaise: 100000, type: "discount", method: "other", paidAt: "2026-12-02T00:00:00Z" },
      ],
    },
    Date.parse("2026-12-10T00:00:00Z")
  );
  assert.equal(partial.netReceivedPaise, 300000);
  assert.equal(partial.discountPaise, 100000);
  assert.equal(partial.outstandingPaise, 600000);
  assert.equal(partial.computedStatus, "partially_paid");

  // Overdue check
  const overdue = computeBillingTotals(base, Date.parse("2027-01-05T00:00:00Z"));
  assert.equal(overdue.computedStatus, "overdue");

  // Paid in full
  const paid = computeBillingTotals(
    {
      ...base,
      payments: [
        { id: "p1", amountPaise: 1000000, type: "final", method: "bank_transfer", paidAt: "2026-12-15T00:00:00Z" },
      ],
    },
    Date.parse("2026-12-20T00:00:00Z")
  );
  assert.equal(paid.outstandingPaise, 0);
  assert.equal(paid.computedStatus, "paid");

  // Full refund
  const refunded = computeBillingTotals(
    {
      ...base,
      payments: [
        { id: "p1", amountPaise: 500000, type: "advance", method: "upi", paidAt: "2026-12-10T00:00:00Z" },
        { id: "p2", amountPaise: 500000, type: "refund", method: "upi", paidAt: "2026-12-12T00:00:00Z" },
      ],
    },
    Date.parse("2026-12-20T00:00:00Z")
  );
  assert.equal(refunded.computedStatus, "refunded");

  // Void
  const voided = computeBillingTotals({ ...base, status: "void" }, Date.parse("2026-12-20T00:00:00Z"));
  assert.equal(voided.computedStatus, "void");
  assert.equal(voided.outstandingPaise, 0);
});

test("detectExclusiveBookingConflict blocks overlapping exclusive bookings and permits non-overlapping or non-exclusive", () => {
  const existing = [
    {
      id: "b1",
      title: "Exclusive AD01",
      slotId: "AD01",
      device: "desktop",
      startAt: "2026-12-01T00:00:00Z",
      endAt: "2026-12-10T00:00:00Z",
      isExclusive: true,
      status: "confirmed",
      createdAt: "2026-11-25T00:00:00Z",
    },
  ];

  // Overlapping with device=all conflicts
  assert.ok(
    detectExclusiveBookingConflict(existing, {
      slotId: "AD01",
      device: "all",
      startAt: "2026-12-05T00:00:00Z",
      endAt: "2026-12-15T00:00:00Z",
      isExclusive: false,
    })
  );

  // Mobile-only does not overlap desktop exclusive
  assert.equal(
    detectExclusiveBookingConflict(existing, {
      slotId: "AD01",
      device: "mobile",
      startAt: "2026-12-05T00:00:00Z",
      endAt: "2026-12-15T00:00:00Z",
      isExclusive: true,
    }),
    null
  );

  // Adjacent non-overlapping dates allowed
  assert.equal(
    detectExclusiveBookingConflict(existing, {
      slotId: "AD01",
      device: "desktop",
      startAt: "2026-12-10T00:00:00Z",
      endAt: "2026-12-20T00:00:00Z",
      isExclusive: true,
    }),
    null
  );
});

test("Permanently ad-free zones remain protected in EXCLUDED_AD_PAGE_TYPES", () => {
  for (const zone of [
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
  ]) {
    assert.ok(EXCLUDED_AD_PAGE_TYPES.has(zone), `${zone} must be permanently ad-free`);
  }
});
